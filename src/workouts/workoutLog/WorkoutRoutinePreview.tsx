import { SharingPlanPreview } from "../../sharing/SharingPlanPreview";
import type { SharedWorkoutPlan } from "../../sharing/sharingContract";
import type { EffortScale } from "../effortScale";
import { resolveExerciseMode } from "./exercisePresentation";
import { toSetType, type Routine } from "./workoutLogModel";

type Props = {
  routine: Routine;
  effortScale: EffortScale;
  restPreference: (name: string) => number;
  weightUnit: "kg" | "lbs";
};

export function WorkoutRoutinePreview({ routine, effortScale, restPreference, weightUnit }: Props) {
  const plan: SharedWorkoutPlan = {
    version: 1,
    title: routine.name,
    effortScale,
    exercises: routine.exercises.map(exercise => {
      const mode = resolveExerciseMode(exercise.mode, exercise.unit === "km" || exercise.unit === "mi" ? "cardio" : undefined);
      return {
        mode,
        name: exercise.name,
        unit: mode === "cardio" ? exercise.unit === "mi" ? "mi" : "km" : exercise.unit === "lbs" ? "lbs" : "kg",
        restSec: Math.max(0, Math.round((exercise.restSec ?? restPreference(exercise.name)) || 0)),
        tempo: mode === "resistance" ? exercise.tempo ?? "" : "",
        instructions: exercise.notes ?? "",
        targets: exercise.targets,
        groupTargets: exercise.groupTargets,
        cardioSessionType: exercise.cardioSessionType,
        cardioEffortLevel: exercise.cardioEffortLevel,
        sets: exercise.sets.map(set => ({
          setType: toSetType(set.setType),
          reps: set.reps,
          targetRpe: set.targetRpe ?? null,
          weightKg: set.defaultWeightKg ?? null,
          durationSec: set.defaultDurationSec ?? null,
          distanceKm: set.defaultDistanceKm ?? null,
        })),
      };
    }),
  };
  return <SharingPlanPreview plan={plan} showTitle={false} scrollable={false} volumeWeightUnit={weightUnit} />;
}
