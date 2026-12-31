import type { PlannedWorkoutSummary } from "../../types/decision";
import { weightPreferenceKey, type AvailableWeightsByExercise } from "../../workouts/availableWeights";
import type { ProgressionPreferences } from "../../workouts/performanceProgression";

export function workoutWithPreferences(
  plan: PlannedWorkoutSummary | null,
  weights: AvailableWeightsByExercise,
  progressionByExercise: Record<string, ProgressionPreferences>,
): PlannedWorkoutSummary {
  // Firestore rejects an explicit undefined for a missing exercise list.
  if (!plan) return { source: "none", title: null, exerciseNames: [] };
  if (!plan.exercises) return plan;
  return { ...plan, exercises: plan.exercises.map((exercise) => {
    const key = weightPreferenceKey(exercise.name);
    const availableWeights = weights[key];
    const progression = progressionByExercise[key];
    return { ...exercise, ...(availableWeights && { availableWeights }), ...(progression && { progression }) };
  }) };
}

// Completing sets and changing display units do not change the planned prescription.
export const workoutGuidanceSignature = (plan?: PlannedWorkoutSummary | null) =>
  JSON.stringify(plan?.exercises?.map((exercise) => ({
    name: exercise.name.trim().toLowerCase().replace(/\s+/g, " "),
    availableWeights: exercise.availableWeights ?? null,
    targets: exercise.targets ?? null,
    groupTargets: exercise.groupTargets ?? null,
    progression: exercise.progression ?? null,
    deloadAppliedId:exercise.deloadAppliedId??null,
    deloadAppliedGroups:exercise.deloadAppliedGroups??null,
    sets: exercise.sets.map((set) => ({
      weightKg: set.weightKg,
      reps: set.reps,
      setType: set.setType,
      targetRpe: set.targetRpe ?? null,
    })),
  })) ?? plan?.exerciseNames.map((name) => name.trim().toLowerCase().replace(/\s+/g, " ")) ?? []);
