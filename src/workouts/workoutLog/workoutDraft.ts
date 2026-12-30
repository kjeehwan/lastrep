import { isExpectedOfflineError } from "../../utils/networkErrors";
import type { RestClock } from "./timerClock";
import type { RecommendationUsage } from "./recommendationFeedback";
import type { AppliedRecommendation } from "./workoutRecommendation";
import type { ProgramLink } from "../programFlow";

export function workoutSaveFailureMessage(error: unknown, draftAwaitingSave: boolean): string {
  return draftAwaitingSave && isExpectedOfflineError(error)
    ? "Your workout is still on this device. Reconnect and try again."
    : "We couldn't save your workout. Please try again.";
}

export type WorkoutDraftSnapshot<TExercises, TUnits> = {
  exercises: TExercises;
  exerciseUnits: TUnits;
  sessionTitle: string;
  lastAppliedRoutineId?: string | null;
  lastAppliedRoutineName?: string | null;
  sessionDateText: string;
  elapsedSeconds: number;
  workoutTimerRunning: boolean;
  workoutTimerHasStarted?: boolean;
  workoutTimerStartedAtMs?: number | null;
  restTimerByExercise?: Record<string, RestClock>;
  recommendationUsage?: RecommendationUsage;
  appliedRecommendation?: AppliedRecommendation | null;
  programLink?: ProgramLink | null;
  completedProgramWorkoutId?: string | null;
  deloadBackup?: {id:string;before:TExercises;after:TExercises}|null;
  workoutSlot?: string;
  workoutSaveId?: string | null;
  routineBuilderMode?: boolean;
  routineEditId?: string | null;
  returnToLibrary?: boolean;
  routineBuilderReturnSlot?: string | null;
  programRoutineAssignment?: { programId: string; day: number; returnSlot: string; routineId: string } | null;
};

/** Keeps the on-device draft schema stable while persistence moves out of the screen. */
export function serializeWorkoutDraft<TExercises, TUnits>(
  draft: WorkoutDraftSnapshot<TExercises, TUnits>,
  savedAt = Date.now()
) {
  return JSON.stringify({ ...draft, draftSavedAt: savedAt });
}

/** Older/custom drafts have no source routine; never infer one from the title. */
export function readWorkoutDraftRoutineId(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
