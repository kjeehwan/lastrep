import { Timestamp } from "firebase/firestore";
import { safeParseDecisionInputs, safeParseDecisionOutput } from "../../services/decision/decisionValidation";
import {
  normalizeExerciseName, RECOMMENDATION_FOCUSES, RECOMMENDATION_LENGTHS, toLocalDateKey,
  type RecommendationFocusId, type RecommendationLengthId,
} from "./workoutLogModel";

/** Today's Plan reviews a specific workout. A previous session's adjustment
 * must not carry over to another day or another exercise selection. */
export function matchingWorkoutDecision(value: unknown, names: readonly string[], now: Date) {
  if (!value || typeof value !== "object" || !names.length) return null;
  const saved = value as Record<string, unknown>;
  const day = toLocalDateKey(now);
  if (!(saved.createdAt instanceof Timestamp) || toLocalDateKey(saved.createdAt.toDate()) !== day) return null;
  const inputs = safeParseDecisionInputs(saved.inputs as Parameters<typeof safeParseDecisionInputs>[0]);
  if (!inputs.success || (inputs.data.dailyContext && inputs.data.dailyContext.dateKey !== day)) return null;
  const plan = inputs.data.plannedWorkout;
  if (!plan || (plan.source !== "draft" && plan.source !== "program") ||
      plan.exerciseNames.length !== names.length ||
      names.some((name, i) => normalizeExerciseName(name) !== normalizeExerciseName(plan.exerciseNames[i]))) return null;
  const result = safeParseDecisionOutput(saved.result);
  return result.success ? result.data : null;
}

/** A late read or error belongs to the editor that started it. */
export async function readRecommendationProfile<T>(read: () => Promise<T>, current: () => boolean) {
  try {
    const profile = await read();
    return current() ? profile : null;
  } catch (error) {
    if (current()) throw error;
    return null;
  }
}

// Persist the original proposal with the local draft, separate from workout feedback.
export type AppliedRecommendation = {
  focus: RecommendationFocusId;
  length: RecommendationLengthId;
  sets: number;
  loaded: boolean;
  highEffort: boolean;
  adjusted: boolean;
  addedRoles: string[];
};

export function readAppliedRecommendation(value: unknown): AppliedRecommendation | null {
  if (!value || typeof value !== "object") return null;
  const { focus, length, sets, loaded, highEffort, adjusted, addedRoles } = value as AppliedRecommendation;
  if (!RECOMMENDATION_FOCUSES.some(item => item.id === focus) ||
      !RECOMMENDATION_LENGTHS.some(item => item.id === length) ||
      !Number.isSafeInteger(sets) || sets < 1 || typeof loaded !== "boolean" ||
      typeof highEffort !== "boolean" || typeof adjusted !== "boolean" ||
      !Array.isArray(addedRoles) || !addedRoles.every(role => typeof role === "string")) return null;
  return { focus, length, sets, loaded, highEffort, adjusted, addedRoles };
}

export function recommendationDetails(applied: AppliedRecommendation | null) {
  if (!applied) return [];
  const focus = RECOMMENDATION_FOCUSES.find(item => item.id === applied.focus);
  const length = RECOMMENDATION_LENGTHS.find(item => item.id === applied.length);
  const lines = [
    `${focus?.label} · ${length?.title} · ${applied.sets} planned sets`,
    applied.loaded
      ? "Starting weights used past sets for matching exercises."
      : "No matching loads were available. Choose a starting weight for each exercise.",
  ];
  if (applied.addedRoles.length) lines.push(`Added ${applied.addedRoles.join(" and ")} to round out the workout.`);
  if (applied.highEffort) lines.push("High effort in your last workout reduced the planned volume.");
  if (applied.adjusted) lines.push("The build used the weight adjustment from that day's plan.");
  return lines;
}
