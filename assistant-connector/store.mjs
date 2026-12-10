import { createHash, randomBytes } from "node:crypto";
import { draftField, routineIdSchema, RoutineAccessError, routinePlan, updateDraft } from "./routines.mjs";

export const secret = () => randomBytes(32).toString("base64url");
export const hash = text => createHash("sha256").update(text).digest("base64url");
export const secretPattern = /^[a-zA-Z0-9_-]{43}$/;
export const grantSeconds = 3600;
export const routineConsentVersion = 1;
const active = data => data?.expiresAt?.toMillis() > Date.now();
const expires = seconds => new Date(Date.now() + seconds * 1000);
const activeProfile = snapshot => snapshot.exists && !snapshot.get("profilePhotoDeletionStartedAt");
const linkingEnabled = permission => permission.get("enabled") === true
  && permission.get("routineConsentVersion") === routineConsentVersion;

export class InvalidFlow extends Error {}
export class InactiveGrant extends Error {}

export function createStore(db, { requirePilotOpen = false } = {}) {
  const user = uid => db.collection("users").doc(uid);
  const permit = uid => user(uid).collection("assistantPilot").doc("access");
  const connection = uid => user(uid).collection("assistantConnections").doc("current");
  const routine = (uid, id) => user(uid).collection("routines").doc(id);
  const lookup = key => db.collection("assistantTokenIndex").doc(key);
  const code = key => db.collection("assistantLinkCodes").doc(key);
  const control = db.doc("assistantPilot/control");
  const pilotOpen = async (tx, uid) => {
    if (!requirePilotOpen) return true;
    const state = (await tx.get(control)).data();
    return state?.enabled === true && (state.testUid === undefined || state.testUid === uid);
  };

  async function approve({ selection, query, authorizationCode, browserExpires }) {
    await db.runTransaction(async tx => {
      const { uid, routineId } = selection;
      const ref = code(hash(authorizationCode));
      const [permission, profile, link, existing] = await tx.getAll(
        permit(uid), user(uid), connection(uid), ref,
      );
      if (!linkingEnabled(permission) || !activeProfile(profile) || existing.exists || !await pilotOpen(tx, uid)) throw new InvalidFlow();
      if (routineId !== null) {
        const snapshot = await tx.get(routine(uid, routineId));
        try {
          routinePlan(snapshot.data(), profile.get("effortScale"));
        } catch {
          throw new InvalidFlow("This routine isn't ready to share. Select another routine.");
        }
      }
      tx.create(ref, {
        ...selection, ...query, generation: link.get("generation") ?? 0, expiresAt: expires(60), browserExpires,
      });
    });
  }

  async function listRoutines(uid) {
    return db.runTransaction(async tx => {
      const [permission, profile] = await tx.getAll(permit(uid), user(uid));
      if (!linkingEnabled(permission) || !activeProfile(profile) || !await pilotOpen(tx, uid)) throw new InvalidFlow("Enable assistant linking in Lastrep before sharing a routine.");
      const result = await tx.get(user(uid).collection("routines").orderBy("updatedAt", "desc").limit(50));
      return result.docs.filter(item => routineIdSchema.safeParse(item.id).success).map(item => ({
        id: item.id, name: String(item.get("name") || "Routine").slice(0, 100),
      }));
    });
  }

  async function exchange({ authorizationCode, challenge, clientId, redirect, resource }) {
    const accessToken = secret();
    const tokenKey = hash(accessToken);
    await db.runTransaction(async tx => {
      const ref = code(hash(authorizationCode));
      const grant = (await tx.get(ref)).data();
      if (!active(grant) || grant.challenge !== challenge || grant.clientId !== clientId ||
          grant.redirect !== redirect || grant.resource !== resource) throw new InvalidFlow();
      const { uid, routineId } = grant;
      const [permission, profile, previous] = await tx.getAll(permit(uid), user(uid), connection(uid));
      const generation = previous.get("generation") ?? 0;
      if (!linkingEnabled(permission) || !activeProfile(profile) || grant.generation !== generation || !await pilotOpen(tx, uid)) throw new InvalidFlow();
      if (routineId !== null && !(await tx.get(routine(uid, routineId))).exists) throw new InvalidFlow();
      const expiresAt = expires(grantSeconds);
      const priorKey = previous.get("tokenKey");
      if (priorKey) tx.delete(lookup(priorKey));
      tx.set(ref, { uid, expiresAt: grant.browserExpires, used: true });
      tx.set(connection(uid), { tokenKey, routineId, generation: generation + 1, expiresAt });
      tx.create(lookup(tokenKey), { uid, clientId, expiresAt });
    });
    return accessToken;
  }

  async function withGrant(tokenKey, uid, action) {
    return db.runTransaction(async tx => {
      const [link, permission, profile] = await tx.getAll(connection(uid), permit(uid), user(uid));
      if (!active(link.data()) || link.get("tokenKey") !== tokenKey ||
          !linkingEnabled(permission) || !activeProfile(profile) || !await pilotOpen(tx, uid)) throw new InactiveGrant();
      return action(tx, profile, link.get("routineId"));
    });
  }

  function forGrant(tokenKey, uid) {
    const loadSource = async (tx, profile, routineId) => {
      if (routineId === null) throw new RoutineAccessError("This connection starts a new routine. Use create_routine_draft first.");
      const snapshot = await tx.get(routine(uid, routineId));
      if (!snapshot.exists) throw new RoutineAccessError("The selected routine is unavailable.");
      try {
        const { seconds, nanoseconds } = snapshot.updateTime;
        return { plan: routinePlan(snapshot.data(), profile.get("effortScale")), version: `${seconds}.${nanoseconds}` };
      } catch {
        throw new RoutineAccessError("The selected routine can't be shared in its current form.");
      }
    };
    const writeDraft = (input, creating) => withGrant(tokenKey, uid, async (tx, profile, routineId) => {
      if (creating && routineId !== null) {
        throw new RoutineAccessError("Choose Start a new routine draft when linking to create a routine from scratch.");
      }
      const source = creating || input.draftId ? undefined : await loadSource(tx, profile, routineId);
      let update;
      try {
        update = updateDraft(input, profile.get(draftField), source, tokenKey, profile.get("weightUnit") === "lbs" ? "lbs" : "kg");
      } catch (error) {
        throw new RoutineAccessError(error.message);
      }
      if (update.write) tx.update(profile.ref, { [draftField]: update.draft });
      return update.draft;
    });
    return {
      readRoutine: () => withGrant(tokenKey, uid, loadSource),
      readDraft: id => withGrant(tokenKey, uid, (_tx, profile) => {
        const draft = profile.get(draftField);
        if (draft?.draftId !== id || draft.connectionId !== tokenKey) throw new RoutineAccessError("This draft is unavailable.");
        return draft;
      }),
      createDraft: input => writeDraft(input, true),
      reviseDraft: input => writeDraft(input, false),
    };
  }

  async function findGrant(accessToken) {
    const tokenKey = hash(accessToken);
    const entry = (await lookup(tokenKey).get()).data();
    if (!active(entry)) throw new InactiveGrant();
    await withGrant(tokenKey, entry.uid, () => {});
    return { uid: entry.uid, access: forGrant(tokenKey, entry.uid) };
  }

  async function disconnect(uid, tokenKey) {
    await db.runTransaction(async tx => {
      const ref = connection(uid);
      const [link, profile] = await tx.getAll(ref, user(uid));
      if (!activeProfile(profile)) return;
      const currentKey = link.get("tokenKey");
      if (tokenKey && tokenKey !== currentKey) return;
      tx.set(ref, { generation: (link.get("generation") ?? 0) + 1 });
      if (currentKey) tx.delete(lookup(currentKey));
    });
  }

  async function revoke(accessToken, clientId) {
    const tokenKey = hash(accessToken);
    const entry = (await lookup(tokenKey).get()).data();
    if (entry && (!clientId || entry.clientId === clientId)) await disconnect(entry.uid, tokenKey);
  }

  async function connectionStatus(uid) {
    return db.runTransaction(async tx => {
      const [link, profile, permission] = await tx.getAll(connection(uid), user(uid), permit(uid));
      const available = activeProfile(profile) && permission.get("enabled") === true && await pilotOpen(tx, uid);
      const enabled = available && linkingEnabled(permission);
      const connected = enabled && active(link.data());
      return {
        available, linkingEnabled: enabled, connected,
        ...(connected ? { mode: typeof link.get("routineId") === "string" ? "saved" : "new" } : {}),
        ...(enabled && !connected && link.get("expiresAt") ? { expired: true } : {}),
      };
    });
  }

  async function enableLinking(uid, version) {
    if (version !== routineConsentVersion) throw new InvalidFlow();
    await db.runTransaction(async tx => {
      const [profile, permission] = await tx.getAll(user(uid), permit(uid));
      if (!activeProfile(profile) || permission.get("enabled") !== true || !await pilotOpen(tx, uid)) throw new InvalidFlow();
      if (!linkingEnabled(permission)) tx.update(permission.ref, { routineConsentVersion, routineConsentAt: new Date() });
    });
    return connectionStatus(uid);
  }

  return { approve, listRoutines, exchange, findGrant, disconnect, revoke, connectionStatus, enableLinking };
}
