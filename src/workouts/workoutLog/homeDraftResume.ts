import { parseDraftSummary } from "../../services/decision/todayPlanContext";
import { normalizeProgramLink } from "../programFlow";
import { programDraftSlot, type DraftSlots } from "./workoutDraftSlots";

export function homeWorkoutDraft(raw: string | null) {
  const plan = parseDraftSummary(raw);
  if (!plan || !raw) return null;
  // The parser above has already validated the JSON. Keep navigation details
  // separate from the summary used for training guidance.
  const draft = JSON.parse(raw);
  if (draft.routineBuilderMode) return null;
  const link = normalizeProgramLink(draft.programLink);
  const slot = link ? programDraftSlot(link.runId, link.ordinal)
    : typeof draft.workoutSlot === "string" ? draft.workoutSlot : "single";
  return { plan, slot };
}

// Prefer the open workout, then the most recently saved eligible slot.
export function chooseHomeDraft(workouts: DraftSlots, activeSlot: string | null) {
  const candidates = Object.entries(workouts).sort(([a, left], [b, right]) =>
    Number(b === activeSlot) - Number(a === activeSlot) ||
    Number(right.draftSavedAt ?? 0) - Number(left.draftSavedAt ?? 0));
  for (const [slot, draft] of candidates) {
    const summary = homeWorkoutDraft(JSON.stringify(draft));
    if (summary) return { plan: summary.plan, slot };
  }
  return null;
}

export type HomeDraftRead = {
  uid: string;
  draft: ReturnType<typeof homeWorkoutDraft> | "unavailable";
};

export function homeWorkoutCard(read: HomeDraftRead | null, uid: string | null, firstTime: boolean | null) {
  if (!read || read.uid !== uid) return { kind: "loading" } as const;
  if (read.draft === "unavailable") return { kind: "unavailable" } as const;
  if (read.draft) return { kind: "continue", draft: { uid: read.uid, ...read.draft } } as const;
  if (firstTime === null) return { kind: "loading" } as const;
  return { kind: firstTime ? "onboarding" : "start" } as const;
}

// Never put an account ID or a draft identifier in a deep link.
let pending: { token: string; uid: string; slot: string } | null = null;
let sequence = 0;

export function requestHomeResume(uid: string, slot: string) {
  const token = String(++sequence);
  pending = { token, uid, slot };
  return token;
}

export function takeHomeResume(token: string, uid: string) {
  if (pending?.token !== token) return null;
  const request = pending;
  pending = null;
  return request.uid === uid ? request.slot : null;
}

// Only called after filtering completed workouts and routine drafts.
export function directResumeSlot(workouts: DraftSlots, requested?: string) {
  if (requested !== undefined) return Object.hasOwn(workouts, requested) ? requested : null;
  const keys = Object.keys(workouts);
  return keys.length === 1 ? keys[0] : null;
}

// Bind a Home action to the account and run that were visible at the tap.
let pendingAction: { token: string; uid: string; runId: string | null } | null = null;

export function requestHomeWorkout(uid: string, runId: string | null) {
  const token = String(++sequence);
  pendingAction = { token, uid, runId };
  return token;
}

export function takeHomeWorkout(token: string, uid: string) {
  if (pendingAction?.token !== token) return null;
  const action = pendingAction;
  pendingAction = null;
  return uid === action.uid ? action : null;
}
