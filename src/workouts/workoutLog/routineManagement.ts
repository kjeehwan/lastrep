import { comparableRoutineRoles, routineSetTargets } from "../exerciseTargets";
import { indexPreviousExerciseSets, normalizeExerciseName, toSetType, formatDistanceInput, formatDurationInput, formatWeightInput, type Exercise, type Routine } from "./workoutLogModel";
import { programRoutineDraft } from "./programRoutineDraft";

export function routineSummary(exercises: readonly { sets: readonly unknown[] }[]) {
  const sets = exercises.reduce((count, exercise) => count + exercise.sets.length, 0);
  return `${exercises.length} exercise${exercises.length === 1 ? "" : "s"} · ${sets} set${sets === 1 ? "" : "s"}`;
}

// Planning rows use the effort input for a prescription. Never copy a logged effort.
export function planningExercises(exercises: Exercise[]) {
  return exercises.map(exercise => ({
    ...exercise,
    sets: exercise.sets.map(set => ({
      ...set, done: false, rpe: set.targetRpe?.toString() ?? "", effortInput: undefined,
    })),
  }));
}

export function routineEditDraft(routine: Routine, returnSlot: string, id: () => string) {
  const plan = programRoutineDraft(routine, null, id);
  return {
    ...plan, exercises: planningExercises(plan.exercises),
    lastAppliedRoutineId: null, lastAppliedRoutineName: null,
    routineBuilderMode: true, routineBuilderReturnSlot: returnSlot,
    routineEditId: routine.id, returnToLibrary: true,
  };
}

type Prescription = Pick<Routine["exercises"][number], "name" | "mode" | "unit" | "sets">;

function describe(items: Prescription[]) {
  return items.map(ex => {
    const sets = ex.sets.map(set => {
      if (ex.mode === "cardio") {
        const unit = ex.unit === "mi" ? "mi" : "km";
        return [set.defaultDurationSec == null ? "" : formatDurationInput(set.defaultDurationSec),
          set.defaultDistanceKm == null ? "" : formatDistanceInput(set.defaultDistanceKm, unit) + " " + unit]
          .filter(Boolean).join(" / ") || "—";
      }
      const unit = ex.unit === "lbs" ? "lbs" : "kg";
      const load = set.defaultWeightKg == null ? "" : formatWeightInput(set.defaultWeightKg, unit) + " " + unit + " × ";
      return load + (set.reps || "—");
    });
    return ex.name + " × " + sets.length + " · " + sets.join(", ");
  }).join("\n");
}

export function routineChangeSummary(before: Routine, after: Prescription[]) {
  return `Saved · ${describe(before.exercises)}\nCurrent · ${describe(after)}\n\nReplace the saved exercises, sets and targets with this workout? Logged effort and completion stay in the workout.`;
}

// Match preview for both Apply and Append. Only a deload uses recent performance.
export function appliedRoutineExercises(routine: Routine, id: () => string,
  history: ReturnType<typeof indexPreviousExerciseSets>, deload: boolean): Exercise[] {
  const planned = programRoutineDraft(routine, null, id).exercises;
  if (!deload || routine.sharedSnapshotId) return planned;
  return planned.map((exercise, index) => {
    const latestSets = history.get(normalizeExerciseName(exercise.name)) ?? [];
    const saved = routine.exercises[index].sets;
    if (!latestSets.length || !comparableRoutineRoles(saved, latestSets)) return exercise;
    const sets = routineSetTargets(latestSets, saved).map((set) => ({
      weightKg: exercise.mode === "cardio" ? null : set.weightKg ?? null,
      reps: exercise.mode === "cardio" ? "" : String(set.reps ?? ""),
      targetRpe: set.targetRpe ?? null,
      rpe: "",
      distanceKm: exercise.mode === "cardio" ? set.distanceKm ?? null : null,
      durationSec: exercise.mode === "cardio" ? set.durationSec ?? null : null,
      zone: exercise.mode === "cardio" ? String(set.zone ?? "") : "",
      setType: toSetType(set.setType),
      done: false,
      baselineWeightKg: exercise.mode === "cardio" ? null : set.weightKg ?? null,
      baselineReps: exercise.mode === "cardio" ? "" : String(set.reps ?? ""),
    }));
    return { ...exercise, sets };
  });
}
