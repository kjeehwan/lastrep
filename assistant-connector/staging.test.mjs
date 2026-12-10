import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import test from "node:test";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { assistantClients, createHandler } from "./http.mjs";
import { draftField, routinePlan, scope, updateDraft } from "./routines.mjs";
import { createStore, hash, secret } from "./store.mjs";

const projectId = "demo-lastrep-assistant-review";
const emulator = process.env.FIRESTORE_EMULATOR_HOST === "127.0.0.1:18081"
  && process.env.FIREBASE_AUTH_EMULATOR_HOST === "127.0.0.1:19100";
if (process.env.ASSISTANT_REQUIRE_EMULATORS === "1" && !emulator) {
  throw new Error("The assistant integration suite requires local Firebase Auth and Firestore emulators.");
}
const { claude, chatgpt } = assistantClients;
const selected = { name: "Upper A", exercises: [
  { name: "Dumbbell Row", mode: "resistance", unit: "lbs", restSec: 120, notes: "Private fixture note",
    targets: { minReps: null, maxReps: null, targetRpe: 7 },
    groupTargets: { top: { minReps: 4, maxReps: 6, targetRpe: 9 } },
    sets: [{ reps: "8", defaultWeightKg: 25, setType: "top", targetRpe: 8 }] },
  { name: "Dumbbell Row", mode: "resistance", unit: "kg", restSec: 75,
    sets: [{ reps: "15", defaultWeightKg: 15, setType: "normal" }] },
] };

test("the connector projects only training fields from a saved routine", () => {
  const plan = routinePlan(selected, "rir");
  assert.equal(plan.effortScale, "rir");
  assert.equal(plan.exercises[0].instructions, "");
  assert.deepEqual(plan.exercises[0].sets[0], {
    weightKg: 25, reps: "8", setType: "top", targetRpe: 8, durationSec: null, distanceKm: null,
  });
});

test("drafts default to one display weight unit and honor explicit mixed or uniform preferences", () => {
  const newPlan = routinePlan(selected, "rir");
  const input = { requestId: "draft-units", expectedRevision: 0, newPlan };
  const open = (args, profileUnit = "lbs") => updateDraft(args, undefined, undefined, "connection", profileUnit).draft;
  const units = draft => draft.plan.exercises.map(exercise => exercise.unit);
  const consistent = open(input);
  assert.deepEqual(units(consistent), ["lbs", "lbs"]);
  assert.deepEqual(consistent.plan.exercises.map(exercise => exercise.sets[0].weightKg), [25, 15]);
  assert.deepEqual(units(open({ ...input, weightUnit: "kg" })), ["kg", "kg"]);
  assert.deepEqual(units(open({ ...input, mixedWeightUnits: true })), ["lbs", "kg"]);
  assert.equal(updateDraft(input, consistent, undefined, "connection", "kg").draft, consistent);
  assert.deepEqual(newPlan.exercises.map(exercise => exercise.unit), ["lbs", "kg"]);

  const replace = {
    requestId: "replace", draftId: consistent.draftId, expectedRevision: 1,
    changes: [{ type: "replace_exercise", exerciseId: "exercise-2", exercise: newPlan.exercises[1] }],
  };
  assert.deepEqual(units(updateDraft(replace, consistent, undefined, "connection").draft), ["lbs", "lbs"]);
  assert.deepEqual(units(updateDraft({ ...replace, mixedWeightUnits: true }, consistent, undefined, "connection").draft), ["lbs", "kg"]);
});

test("OAuth consent, routine scope, persistence, disconnect, and account deletion", { skip: !emulator, timeout: 30_000 }, async t => {
  const app = initializeApp({ projectId }, "assistant-staging-integration");
  const auth = getAuth(app);
  const db = getFirestore(app);
  const flowSecret = secret();
  let server;
  t.after(async () => {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    await db.terminate();
    await deleteApp(app);
  });

  async function start(port) {
    server = createServer((req, res) => server.handle(req, res));
    server.listen(port, "127.0.0.1");
    await once(server, "listening");
    const origin = `http://127.0.0.1:${server.address().port}`;
    server.handle = createHandler({ origin, firebaseApiKey: "local-emulator-key", flowSecret, store: createStore(db), auth });
    return origin;
  }
  const origin = await start(0);
  const logo = await fetch(origin + "/consent-assets/wordmark.svg");
  assert.equal(logo.headers.get("content-type"), "image/svg+xml");
  assert.match(await logo.text(), /^<svg /);
  const bodyFont = await fetch(origin + "/consent-assets/source-sans-3.ttf");
  assert.equal(bodyFont.headers.get("content-type"), "font/ttf");
  assert.ok((await bodyFont.arrayBuffer()).byteLength > 0);
  const resource = origin + "/mcp";
  const post = (path, body, headers = {}) => fetch(origin + path, {
    method: "POST", body: body instanceof URLSearchParams ? body : JSON.stringify(body),
    headers: { Connection: "close", ...(!(body instanceof URLSearchParams) && { "Content-Type": "application/json" }), ...headers },
  });

  async function seed(name, enabled, withRoutines = true) {
    const email = `fixture-${secret().slice(0, 16).toLowerCase()}@example.test`;
    const password = secret();
    const { uid } = await auth.createUser({ email, password, emailVerified: true });
    const user = db.collection("users").doc(uid);
    await user.set({ effortScale: "rir" });
    await user.collection("assistantPilot").doc("access").set({ enabled });
    if (withRoutines) {
      await user.collection("routines").doc("selected").set({ ...selected, name, updatedAt: new Date() });
      await user.collection("routines").doc("other").set({ ...selected, name: name + " alternative", updatedAt: new Date() });
    }
    const authResult = await fetch("http://127.0.0.1:19100/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    assert.equal(authResult.status, 200);
    return { user, authorization: "Bearer " + (await authResult.json()).idToken };
  }
  const [owner, second, unapproved] = await Promise.all([
    seed("Upper A", true), seed("Second owner", true), seed("Initially uninvited", false, false),
  ]);

  async function prepare({ authorization }, routineId = "selected", action = "approve", client = claude, pilot = false) {
    const verifier = secret();
    const redirect_uri = client.redirect;
    const client_id = client.id;
    const query = new URLSearchParams({ client_id, redirect_uri, resource, response_type: "code",
      state: "csrf", scope, code_challenge_method: "S256", code_challenge: hash(verifier) });
    assert.equal((await fetch(origin + "/authorize?" + new URLSearchParams({
      ...Object.fromEntries(query), redirect_uri: client.redirect + "/other",
    }))).status, 400);
    const login = await fetch(origin + "/authorize?" + query);
    if (pilot && client === chatgpt) return login.status;
    assert.equal(login.status, 200);
    assert.match(login.headers.get("content-security-policy"), /style-src 'self'/);
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const page = await login.text();
    assert.ok(page.includes(`<h1>Connect ${client.name} to Lastrep${pilot ? "" : " staging"}</h1>`));
    assert.ok(page.includes(`For up to one hour, ${client.name} can read the selected routine`));
    assert.ok(page.includes('name="access" value="new"'));
    assert.ok(page.includes('name="access" value="saved"'));
    const flow = page.match(/data-flow="([^"]+)"/)[1];
    const approval = { flow, routineId };
    assert.equal((await post("/link/" + action, approval, { origin, authorization })).status, 400);
    assert.equal((await post("/link/" + action, approval, { cookie, authorization })).status, 403);
    const result = await post("/link/" + action, approval, { cookie, authorization, origin });
    if (!result.ok) return result.status;
    const callback = new URL((await result.json()).redirect);
    assert.equal(callback.origin + callback.pathname, client.redirect);
    assert.equal(callback.searchParams.get("state"), "csrf");
    assert.equal(callback.searchParams.get("iss"), origin);
    if (action === "cancel") {
      assert.equal(callback.searchParams.get("error"), "access_denied");
      assert.equal(callback.searchParams.has("code"), false);
      return;
    }
    return { client_id, redirect_uri, resource, grant_type: "authorization_code",
      code_verifier: verifier, code: callback.searchParams.get("code") };
  }
  const exchange = fields => post("/token", new URLSearchParams(fields));
  async function token(fields) {
    const response = await exchange(fields);
    assert.equal(response.status, 200);
    return (await response.json()).access_token;
  }
  const call = (access, name, args = {}) => post("/mcp",
    { jsonrpc: "2.0", method: "tools/call", id: 1, params: { name, arguments: args } },
    { Authorization: `Bearer ${access}`, Accept: "application/json, text/event-stream", "MCP-Protocol-Version": "2025-11-25" });
  const result = async (access, name, args) => {
    const response = await call(access, name, args);
    assert.equal(response.status, 200);
    const message = (await response.json()).result;
    assert.ok(!message.isError, JSON.stringify(message));
    return JSON.parse(message.content[0].text);
  };
  const rejected = async (access, name, args) => {
    const response = await call(access, name, args);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).result.isError, true);
  };

  const anonymous = await fetch(resource);
  assert.equal(anonymous.status, 401);
  assert.match(anonymous.headers.get("www-authenticate"), /oauth-protected-resource/);
  const actor = account => ({ authorization: account.authorization });
  const status = account => fetch(origin + "/link/status", { headers: actor(account) }).then(response => response.json());
  const enable = (account, version = 1) => post("/link/enable", { version }, actor(account));
  assert.deepEqual(await status(owner), { available: true, linkingEnabled: false, connected: false });
  assert.equal(await prepare(owner), 400);
  assert.equal((await enable(unapproved)).status, 400);
  assert.equal((await enable(owner, 0)).status, 400);
  assert.equal((await fetch(origin + "/link/routines", { headers: { authorization: unapproved.authorization } })).status, 400);
  assert.equal((await fetch(origin + "/link/routines", { headers: actor(owner) })).status, 400);
  assert.deepEqual(await (await enable(owner)).json(), { available: true, linkingEnabled: true, connected: false });
  assert.equal((await enable(second)).status, 200);
  const list = await fetch(origin + "/link/routines", { headers: { authorization: owner.authorization } }).then(response => response.json());
  assert.deepEqual(new Set(list.routines.map(r => r.name)), new Set(["Upper A", "Upper A alternative"]));
  assert.equal(await prepare(unapproved), 400);
  assert.equal(await prepare(owner, "foreign-id"), 400);
  await prepare(owner, "selected", "cancel", chatgpt);
  const firstExchange = await prepare(owner);
  assert.equal((await exchange({ ...firstExchange, code_verifier: secret() })).status, 400);
  assert.equal((await exchange({ ...firstExchange, resource: origin })).status, 400);
  assert.equal((await exchange({ ...firstExchange, client_id: chatgpt.id, redirect_uri: chatgpt.redirect })).status, 400);
  const first = await token(firstExchange);
  assert.deepEqual(await status(owner), { available: true, linkingEnabled: true, connected: true, mode: "saved" });
  assert.equal((await exchange(firstExchange)).status, 400);
  const otherToken = await token(await prepare(second, "other", "approve", chatgpt));
  assert.equal((await result(first, "get_routine")).plan.title, "Upper A");
  assert.equal((await result(otherToken, "get_routine")).plan.title, "Second owner alternative");
  await rejected(first, "get_routine", { routineId: "other" });
  const create = { requestId: "draft-1", expectedRevision: 0,
    changes: [{ type: "remove_exercise", exerciseId: "exercise-1" }] };
  const draft = await result(first, "revise_routine_draft", create);
  assert.equal(draft.revision, 1);
  assert.equal(draft.plan.exercises[0].unit, "kg");
  assert.deepEqual(await result(first, "revise_routine_draft", create), draft);
  await rejected(otherToken, "get_routine_draft", { draftId: draft.draftId });
  const edit = { draftId: draft.draftId, requestId: "draft-2", expectedRevision: 1,
    changes: [{ type: "set_rest", exerciseId: "exercise-2", seconds: 90 }] };
  await rejected(otherToken, "revise_routine_draft", edit);

  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  assert.equal(await start(port), origin);
  assert.equal((await result(first, "get_routine_draft", { draftId: draft.draftId })).revision, 1);
  const revised = await result(first, "revise_routine_draft", edit);
  assert.equal(revised.revision, 2);
  assert.equal(revised.plan.exercises[0].restSec, 90);
  assert.equal((await owner.user.get()).get(draftField).revision, 2);
  assert.equal((await owner.user.collection("routines").doc("selected").get()).get("exercises")[0].restSec, 120);

  const documentUrl = "http://127.0.0.1:18081/v1/projects/" + projectId + "/databases/(default)/documents/" + owner.user.path;
  const patchDraft = (field, value) => fetch(documentUrl + "?updateMask.fieldPaths=" + draftField + "." + field, {
    method: "PATCH", headers: { authorization: owner.authorization, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { [draftField]: { mapValue: { fields: { [field]: value } } } } }),
  });
  assert.equal((await patchDraft("revision", { integerValue: "99" })).status, 403);
  assert.equal((await fetch(documentUrl, { headers: { authorization: second.authorization } })).status, 403);
  assert.equal((await fetch(documentUrl + "/assistantConnections/current", { headers: { authorization: owner.authorization } })).status, 403);
  assert.equal((await patchDraft("status", { stringValue: "saved" })).status, 200);
  assert.equal((await result(first, "get_routine_draft", { draftId: draft.draftId })).status, "saved");

  const editable = await result(first, "get_routine");
  const cable = { name: "Cable Row", mode: "resistance", unit: "kg", sets: [{ reps: "12" }] };
  const broadEdit = { requestId: "broad-edit", expectedRevision: 0, changes: [
    { type: "rename_routine", title: "Short upper day" },
    { type: "replace_exercise", exerciseId: "exercise-2", exercise: { ...cable, sets: [{ reps: "12–15" }] } },
    { type: "set_sets", exerciseId: "exercise-1", sets: [
      { reps: "6 to 8", weightKg: 30, targetRpe: 8, setType: "top" },
      { reps: "10-12", targetRpe: 8.5, setType: "backoff" },
    ] },
    { type: "add_exercise", exercise: { ...cable, name: "Face Pull", sets: [{ reps: "15-20" }] } },
  ] };
  await rejected(first, "revise_routine_draft", broadEdit);
  await rejected(first, "revise_routine_draft", { ...broadEdit, sourceVersion: "stale" });
  const altered = await result(first, "revise_routine_draft", { ...broadEdit, sourceVersion: editable.sourceVersion });
  assert.equal(altered.plan.title, "Short upper day");
  assert.deepEqual(altered.exercises.map(({ name }) => name), ["Dumbbell Row", "Cable Row", "Face Pull"]);
  assert.equal(altered.plan.exercises[0].sets[0].weightKg, 30);
  assert.deepEqual(altered.plan.exercises[0].sets.map(set => [set.reps, set.targetRpe]), [["6", 8], ["10", 8.5]]);
  assert.deepEqual(altered.plan.exercises[0].groupTargets, {
    top: { minReps: 6, maxReps: 8, targetRpe: 9 }, backoff: { minReps: 10, maxReps: 12, targetRpe: 7 },
  });
  assert.deepEqual(altered.plan.exercises.slice(1).map(({ targets }) => targets), [
    { minReps: 12, maxReps: 15, targetRpe: null }, { minReps: 15, maxReps: 20, targetRpe: null },
  ]);
  const reorder = { draftId: altered.draftId, expectedRevision: 1, requestId: "order-edit" };
  await rejected(first, "revise_routine_draft", { ...reorder,
    changes: [{ type: "reorder_exercises", exerciseIds: ["exercise-1", "exercise-1", "exercise-2"] }] });
  const reordered = await result(first, "revise_routine_draft", { ...reorder, changes: [
    { type: "reorder_exercises", exerciseIds: ["exercise-3", "exercise-1", "exercise-2"] },
    { type: "set_tempo", exerciseId: "exercise-1", tempo: "3-0-1-0" },
  ] });
  assert.equal(reordered.plan.exercises[1].tempo, "3-0-1-0");
  assert.equal(reordered.plan.exercises[0].name, "Face Pull");
  assert.equal((await result(first, "get_routine")).plan.title, "Upper A");
  assert.equal((await patchDraft("status", { stringValue: "discarded" })).status, 200);

  const pending = await prepare(owner, "other");
  assert.equal((await post("/link/disconnect", {}, { authorization: owner.authorization })).status, 200);
  assert.equal((await call(first, "get_routine")).status, 401);
  assert.equal((await exchange(pending)).status, 400);
  assert.equal((await result(otherToken, "get_routine")).plan.title, "Second owner alternative");
  assert.equal((await post("/revoke", new URLSearchParams({ token: otherToken, client_id: claude.id }))).status, 200);
  assert.equal((await result(otherToken, "get_routine")).plan.title, "Second owner alternative");
  assert.equal((await post("/revoke", new URLSearchParams({ token: otherToken, client_id: chatgpt.id }))).status, 200);
  assert.equal((await call(otherToken, "get_routine")).status, 401);

  const reconnectedClaude = await token(await prepare(owner));
  const replacementChatGPT = await token(await prepare(owner, "other", "approve", chatgpt));
  assert.equal((await call(reconnectedClaude, "get_routine")).status, 401);
  assert.equal((await result(replacementChatGPT, "get_routine")).plan.title, "Upper A alternative");

  await result(replacementChatGPT, "revise_routine_draft", { ...create, requestId: "before-deletion" });
  const pendingAtDeletion = await prepare(owner);
  const secondActive = await token(await prepare(second, "other", "approve", claude));
  const references = (name, account) => db.collection(name).where("uid", "==", account.user.id).get();
  assert.ok((await references("assistantLinkCodes", owner)).size > 0);
  assert.equal((await references("assistantTokenIndex", owner)).size, 1);

  // Model the point during a retry where the shared account-deletion marker is
  // already committed but the recursive delete and reference cleanup are pending.
  await owner.user.update({ profilePhotoDeletionStartedAt: new Date() });
  assert.equal((await call(replacementChatGPT, "get_routine")).status, 401);
  assert.equal((await exchange(pendingAtDeletion)).status, 400);
  assert.equal((await enable(owner)).status, 400);
  assert.deepEqual(await status(owner), { available: false, linkingEnabled: false, connected: false });

  process.env.FIREBASE_CONFIG = JSON.stringify({ projectId });
  process.env.GCLOUD_PROJECT = projectId;
  const { deleteMyAccount } = createRequire(import.meta.url)("../functions/lib/index.js");
  const tokenData = await auth.verifyIdToken(owner.authorization.slice("Bearer ".length));
  assert.deepEqual(await deleteMyAccount.run({ confirmDelete: true }, {
    auth: { uid: tokenData.uid, token: tokenData },
  }), { ok: true });
  assert.equal((await owner.user.get()).exists, false);
  assert.equal((await owner.user.collection("assistantConnections").doc("current").get()).exists, false);
  assert.equal((await references("assistantLinkCodes", owner)).empty, true);
  assert.equal((await references("assistantTokenIndex", owner)).empty, true);
  await assert.rejects(auth.getUser(owner.user.id), { code: "auth/user-not-found" });
  assert.equal((await call(replacementChatGPT, "get_routine")).status, 401);
  assert.equal((await result(secondActive, "get_routine")).plan.title, "Second owner alternative");

  await t.test("Claude pilot requires an admin switch and the account's invitation", async () => {
    const control = db.doc("assistantPilot/control");
    const invite = second.user.collection("assistantPilot").doc("access");
    const api = "http://127.0.0.1:18081/v1/projects/" + projectId + "/databases/(default)/documents/";
    const closed = { available: false, linkingEnabled: false, connected: false };
    const preparePilot = (account, client = claude, routine = "selected") => prepare(account, routine, "approve", client, true);
    server.handle = createHandler({ origin, firebaseApiKey: "local-emulator-key", flowSecret,
      store: createStore(db, { requirePilotOpen: true }), auth, pilot: true });

    assert.equal((await fetch(api + control.path, { headers: actor(second) })).status, 404);
    assert.deepEqual(await status(second), closed);
    assert.equal((await enable(second)).status, 400);
    assert.equal(await preparePilot(second), 400);
    assert.equal((await call(secondActive, "get_routine")).status, 401);

    await control.set({ enabled: true });
    assert.deepEqual(await status(unapproved), closed);
    assert.equal((await enable(unapproved)).status, 400);
    assert.equal(await preparePilot(unapproved), 400);
    assert.equal(await preparePilot(second, chatgpt), 400);
    await control.update({ testUid: unapproved.user.id });
    assert.deepEqual(await status(second), closed);
    assert.equal(await preparePilot(second), 400);
    await control.update({ testUid: second.user.id });
    const pilotToken = await token(await preparePilot(second));
    const pendingPilot = await preparePilot(second);
    assert.equal((await result(pilotToken, "get_routine")).plan.title, "Second owner");

    assert.equal((await fetch(api + control.path, { headers: actor(second) })).status, 200);
    assert.equal((await fetch(api + control.path)).status, 403);
    assert.equal((await fetch(api + control.path, { headers: actor(unapproved) })).status, 403);
    assert.equal((await fetch(api + invite.path, { headers: actor(second) })).status, 200);
    assert.equal((await fetch(api + invite.path, { headers: actor(unapproved) })).status, 403);
    for (const ref of [control, invite]) {
      assert.equal((await fetch(api + ref.path, { method: "PATCH",
        headers: { ...actor(second), "Content-Type": "application/json" },
        body: JSON.stringify({ fields: { enabled: { booleanValue: false } } }),
      })).status, 403);
    }

    await invite.update({ enabled: false });
    assert.deepEqual(await status(second), closed);
    assert.equal((await call(pilotToken, "get_routine")).status, 401);
    assert.equal((await exchange(pendingPilot)).status, 400);
    await invite.update({ enabled: true });
    await control.update({ enabled: false });
    assert.deepEqual(await status(second), closed);
    assert.equal((await fetch(origin + "/link/routines", { headers: actor(second) })).status, 400);
    assert.equal((await call(pilotToken, "get_routine")).status, 401);
    assert.equal((await exchange(pendingPilot)).status, 400);
    assert.equal((await post("/link/disconnect", {}, actor(second))).status, 200);
    await control.update({ enabled: true });
    assert.equal((await call(pilotToken, "get_routine")).status, 401);
    assert.equal((await exchange(pendingPilot)).status, 400);

    const newInput = { requestId: "new-routine", title: "Upper 35", exercises: [
      { ...cable, name: "Incline Dumbbell Bench Press", sets: [{ reps: "8-12", targetRpe: 8 }, { reps: "8–12", targetRpe: 8.5 }] },
      cable,
    ] };
    const selectedAccess = await token(await preparePilot(second));
    await rejected(selectedAccess, "create_routine_draft", newInput);
    await second.user.collection("assistantConnections").doc("current").update({ expiresAt: new Date(Date.now() - 1000) });
    assert.deepEqual(await status(second), { available: true, linkingEnabled: true, connected: false, expired: true });
    assert.equal((await call(selectedAccess, "get_routine")).status, 401);
    await unapproved.user.collection("assistantPilot").doc("access").update({ enabled: true });
    await control.update({ testUid: unapproved.user.id });
    assert.equal((await enable(unapproved)).status, 200);
    const emptySelection = await fetch(origin + "/link/routines", { headers: actor(unapproved) }).then(res => res.json());
    assert.deepEqual(emptySelection, { routines: [] });
    const fresh = await token(await preparePilot(unapproved, claude, null));
    assert.deepEqual(await status(unapproved), { available: true, linkingEnabled: true, connected: true, mode: "new" });
    await rejected(fresh, "get_routine");
    await unapproved.user.update({ weightUnit: "lbs" });
    for (const sets of [
      [{ reps: "12-8" }], [{ reps: "8-101" }], [{ reps: "8-12" }, { reps: "10-15" }], [{ reps: "8-12", setType: "warmup" }],
    ]) {
      await rejected(fresh, "create_routine_draft", { ...newInput, exercises: [{ ...cable, sets }] });
    }
    assert.equal((await unapproved.user.get()).get(draftField), undefined);
    const newDraft = await result(fresh, "create_routine_draft", newInput);
    assert.deepEqual(await result(fresh, "create_routine_draft", newInput), newDraft);
    assert.equal(newDraft.plan.title, "Upper 35");
    assert.deepEqual(newDraft.plan.exercises.map(exercise => exercise.unit), ["lbs", "lbs"]);
    assert.deepEqual(newDraft.plan.exercises[0].targets, { minReps: 8, maxReps: 12, targetRpe: null });
    assert.deepEqual(newDraft.plan.exercises[0].sets.map(set => [set.reps, set.weightKg, set.targetRpe]), [["8", null, 8], ["8", null, 8.5]]);
    assert.equal(newDraft.plan.exercises[1].sets[0].reps, "12");
    assert.equal((await unapproved.user.get()).get(draftField).original, null);
    assert.equal((await unapproved.user.collection("routines").get()).size, 0);
    const updated = await result(fresh, "revise_routine_draft", { draftId: newDraft.draftId, requestId: "revise-new", expectedRevision: 1,
      changes: [{ type: "set_rest", exerciseId: "exercise-1", seconds: 60 }] });
    assert.equal(updated.plan.exercises[0].restSec, 60);
    assert.deepEqual(updated.plan.exercises[0].targets, newDraft.plan.exercises[0].targets);
    assert.equal((await second.user.collection("routines").get()).size, 2);
    await control.delete();
  });
});
