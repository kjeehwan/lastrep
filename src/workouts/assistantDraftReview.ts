import { applicationId } from "expo-application";
import { collection, doc, onSnapshot, runTransaction, serverTimestamp, type DocumentSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import { auth, db } from "../config/firebaseConfig";
import { parseSharedWorkoutPlan, type SharedWorkoutPlan } from "../sharing/sharingContract";
import {
  assistantDraftDemoField,
  assistantDraftDemoProjectId,
  assistantDraftField,
  assistantDraftStagingProjectId,
  type AssistantRoutineDraft,
} from "./assistantDraftContract";

const assistantDraftDemoEnabled = __DEV__
  && auth.app.options.projectId === assistantDraftDemoProjectId
  && db.app.options.projectId === assistantDraftDemoProjectId
  && !!auth.emulatorConfig;
const hostedStaging = __DEV__
  && auth.app.options.projectId === assistantDraftStagingProjectId
  && db.app.options.projectId === assistantDraftStagingProjectId
  && !auth.emulatorConfig;
const localStaging = assistantDraftDemoEnabled
  && process.env.EXPO_PUBLIC_LOCAL_FIREBASE_HOST === "127.0.0.1"
  && process.env.EXPO_PUBLIC_ASSISTANT_STAGING_QA === "1";
const assistantDraftStagingEnabled = hostedStaging || localStaging;
export const assistantDraftPilotEnabled = !__DEV__
  && process.env.EXPO_PUBLIC_ASSISTANT_PILOT === "1"
  && applicationId === "com.kjeehwan.lastrep"
  && auth.app.options.projectId === "lastrep-ebac5"
  && db.app.options.projectId === "lastrep-ebac5"
  && !auth.emulatorConfig;
export const assistantDraftConnectionEnabled = assistantDraftStagingEnabled || assistantDraftPilotEnabled;
export const assistantDraftReviewEnabled = assistantDraftDemoEnabled || assistantDraftConnectionEnabled;
const draftField = assistantDraftConnectionEnabled ? assistantDraftField : assistantDraftDemoField;
const connectorOrigin = assistantDraftPilotEnabled ? "https://lastrep-assistant-pilot.web.app"
  : localStaging ? "http://127.0.0.1:8792" : `https://${assistantDraftStagingProjectId}.web.app`;
export const assistantPilotConnectorUrl = `${connectorOrigin}/mcp`;

const pilotControl = () => doc(db, "assistantPilot", "control");
const pilotInvite = (uid: string) => doc(db, "users", uid, "assistantPilot", "access");
const isEnabledFor = (snapshot: DocumentSnapshot, uid: string) => {
  const testUid = snapshot.get("testUid");
  return snapshot.get("enabled") === true && (testUid === undefined || testUid === uid);
};

export function useAssistantDraftAvailability(uid: string | null | undefined): boolean | undefined {
  const eligible = !!uid && auth.currentUser?.uid === uid
    && auth.currentUser.providerData.some(provider => provider.providerId === "password");
  const [result, setResult] = useState({ uid, eligible, available: undefined as boolean | undefined });
  const sameAccount = result.uid === uid && result.eligible === eligible;
  if (!sameAccount) setResult({ uid, eligible, available: undefined });

  useEffect(() => {
    if (!assistantDraftPilotEnabled || !uid || !eligible) return;
    let open: boolean | undefined;
    let invited: boolean | undefined;
    let current = true;
    const publish = () => {
      if (!current || auth.currentUser?.uid !== uid) return;
      const available = open === false || invited === false ? false
        : open === true && invited === true ? true : undefined;
      setResult({ uid, eligible, available });
    };
    const watch = (ref: ReturnType<typeof pilotControl>, isEnabled: (snapshot: DocumentSnapshot) => boolean, set: (enabled: boolean | undefined) => void) =>
      onSnapshot(ref, { includeMetadataChanges: true }, snapshot => {
        set(snapshot.metadata.fromCache ? undefined : isEnabled(snapshot));
        publish();
      }, () => { set(false); publish(); });
    const stopControl = watch(pilotControl(), snapshot => isEnabledFor(snapshot, uid), value => { open = value; });
    const stopInvite = watch(pilotInvite(uid), snapshot => snapshot.get("enabled") === true, value => { invited = value; });
    return () => { current = false; stopControl(); stopInvite(); };
  }, [uid, eligible]);

  if (!assistantDraftPilotEnabled) return !!uid && assistantDraftReviewEnabled;
  if (!eligible) return false;
  return sameAccount ? result.available : undefined;
}

export function assistantDraftRoutineName(draft: Pick<AssistantRoutineDraft, "original" | "plan">) {
  return draft.original ? `${draft.plan.title} (assistant draft)` : draft.plan.title;
}

export function assistantDraftChanges({ original, plan, exerciseIds }: AssistantRoutineDraft, previous?: AssistantRoutineDraft) {
  const baseline = previous?.plan ?? original;
  if (!baseline) return [];
  const formatRest = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return [minutes ? `${minutes} min` : "", remainder || !minutes ? `${remainder} sec` : ""].filter(Boolean).join(" ");
  };
  const baselineIds = previous ? previous.exerciseIds : baseline.exercises.map((_, index) => `exercise-${index + 1}`);
  const matches = baseline.exercises.map((exercise, index) => exerciseIds && baselineIds
    ? exerciseIds.indexOf(baselineIds[index])
    : plan.exercises.findIndex(item => item.name === exercise.name));
  const changes = baseline.exercises.flatMap((exercise, index) => {
    const next = plan.exercises[matches[index]];
    const label = exercise.name.replace(/ \(custom\)$/, "");
    const key = `original-${index}`;
    if (!next) return [{ index: key, label, detail: "Removed from draft" }];
    if (next.name !== exercise.name) return [{ index: key, label, detail: `Replaced with ${next.name.replace(/ \(custom\)$/, "")}` }];
    const { restSec: previousRest, ...previousSettings } = exercise;
    const { restSec: nextRest, ...nextSettings } = next;
    const details = [];
    if (previousRest !== nextRest) details.push(`Rest ${formatRest(previousRest)} → ${formatRest(nextRest)}`);
    if (JSON.stringify(previousSettings) !== JSON.stringify(nextSettings)) details.push("Sets or settings updated");
    return details.length ? [{ index: key, label, detail: details.join(" · ") }] : [];
  });
  plan.exercises.forEach((exercise, index) => {
    if (!matches.includes(index)) changes.push({ index: `added-${index}`, label: exercise.name.replace(/ \(custom\)$/, ""), detail: "Added to draft" });
  });
  const retained = matches.filter(index => index >= 0);
  if (retained.some((index, order) => order > 0 && retained[order - 1] > index)) {
    changes.unshift({ index: "order", label: "Exercise order", detail: "Reordered" });
  }
  if (baseline.title !== plan.title) changes.unshift({ index: "title", label: "Routine name", detail: `${baseline.title} → ${plan.title}` });
  return changes;
}

// Use the same routine fields as shared-workout imports. Effort stays canonical RPE.
export function assistantDraftRoutineExercises(plan: SharedWorkoutPlan) {
  return plan.exercises.map(exercise => ({
    name: exercise.name,
    mode: exercise.mode,
    unit: exercise.unit,
    restSec: exercise.restSec,
    notes: exercise.instructions,
    tempo: exercise.tempo,
    targets: exercise.targets ?? null,
    groupTargets: exercise.groupTargets ?? null,
    cardioSessionType: exercise.cardioSessionType ?? null,
    cardioEffortLevel: exercise.cardioEffortLevel ?? null,
    sets: exercise.sets.map(set => ({
      reps: set.reps,
      defaultWeightKg: set.weightKg,
      defaultDistanceKm: set.distanceKm,
      defaultDurationSec: set.durationSec,
      setType: set.setType,
      targetRpe: set.targetRpe,
    })),
  }));
}

function requireReviewAccount(uid: string) {
  if (!assistantDraftReviewEnabled || auth.currentUser?.uid !== uid) {
    throw new Error("Assistant draft review requires a signed-in account.");
  }
}

export type AssistantConnectionStatus = {
  available: boolean;
  linkingEnabled: boolean;
  connected: boolean;
  expired?: boolean;
  mode?: "new" | "saved";
};

export async function assistantConnection(uid: string, action: "status" | "enable" | "disconnect" = "status"): Promise<AssistantConnectionStatus> {
  const account = auth.currentUser;
  if (!assistantDraftConnectionEnabled || account?.uid !== uid) throw new Error("Assistant linking is unavailable.");
  const identity = await account.getIdToken();
  requireReviewAccount(uid);
  const response = await fetch(
    `${connectorOrigin}/link/${action}`,
    {
      method: action === "status" ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${identity}`,
        ...(action === "enable" ? { "Content-Type": "application/json" } : {}),
      },
      body: action === "enable" ? JSON.stringify({ version: 1 }) : undefined,
    },
  );
  requireReviewAccount(uid);
  if (!response.ok) throw new Error("Couldn't contact the Lastrep connector.");
  const result = await response.json();
  requireReviewAccount(uid);
  if (typeof result.available !== "boolean" || typeof result.linkingEnabled !== "boolean" || typeof result.connected !== "boolean") {
    throw new Error("Couldn't confirm the connection.");
  }
  const { available, linkingEnabled, connected, expired, mode } = result;
  return {
    available, linkingEnabled, connected,
    ...(expired === true ? { expired } : {}),
    ...(connected && (mode === "new" || mode === "saved") ? { mode } : {}),
  };
}

function readDraft(value: unknown): AssistantRoutineDraft | null {
  if (value === undefined) return null;
  const draft = value as Partial<AssistantRoutineDraft> | null;
  if (!draft || typeof draft.draftId !== "string" || typeof draft.revision !== "number"
    || !Number.isSafeInteger(draft.revision) || draft.revision < 1
    || (draft.status !== "pending" && draft.status !== "saved" && draft.status !== "discarded")) {
    throw new Error("The stored assistant draft is invalid.");
  }
  return {
    draftId: draft.draftId,
    revision: draft.revision,
    status: draft.status,
    original: draft.original === null ? null : parseSharedWorkoutPlan(draft.original),
    plan: parseSharedWorkoutPlan(draft.plan),
    ...(Array.isArray(draft.exerciseIds) && draft.exerciseIds.every(id => typeof id === "string")
      ? { exerciseIds: draft.exerciseIds } : {}),
  };
}

export function watchAssistantDraft(uid: string, onDraft: (draft: AssistantRoutineDraft | null, weightUnit: "kg" | "lbs") => void, onError: () => void) {
  requireReviewAccount(uid);
  return onSnapshot(doc(db, "users", uid), { includeMetadataChanges: true }, profile => {
    if (auth.currentUser?.uid !== uid || profile.metadata.fromCache || profile.metadata.hasPendingWrites) return;
    try {
      if (!profile.exists() || profile.get("profilePhotoDeletionStartedAt")) throw new Error("The account is unavailable.");
      onDraft(readDraft(profile.get(draftField)), profile.get("weightUnit") === "lbs" ? "lbs" : "kg");
    } catch {
      onError();
    }
  }, onError);
}

export class AssistantDraftChangedError extends Error {}

export async function finishAssistantDraftReview(
  uid: string,
  expected: Pick<AssistantRoutineDraft, "draftId" | "revision">,
  status: "saved" | "discarded",
): Promise<AssistantRoutineDraft> {
  requireReviewAccount(uid);
  const profileRef = doc(db, "users", uid);
  const routineRef = doc(collection(profileRef, "routines"));
  return runTransaction(db, async transaction => {
    const profile = await transaction.get(profileRef);
    if (assistantDraftPilotEnabled) {
      const [control, invite] = await Promise.all([transaction.get(pilotControl()), transaction.get(pilotInvite(uid))]);
      if (!isEnabledFor(control, uid) || invite.get("enabled") !== true) throw new Error("Assistant drafts are unavailable.");
    }
    requireReviewAccount(uid);
    if (!profile.exists() || profile.get("profilePhotoDeletionStartedAt")) throw new Error("The account is unavailable.");
    const current = readDraft(profile.get(draftField));
    if (!current || current.draftId !== expected.draftId || current.revision !== expected.revision) {
      throw new AssistantDraftChangedError("Review the latest draft before continuing.");
    }
    if (current.status !== "pending") return current;
    if (status === "saved") {
      transaction.set(routineRef, {
        assistantDraftId: current.draftId,
        name: assistantDraftRoutineName(current),
        exercises: assistantDraftRoutineExercises(current.plan),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    transaction.update(profileRef, { [`${draftField}.status`]: status });
    return { ...current, status };
  });
}
