import type { QueryDocumentSnapshot } from "firebase/firestore";
import { recordedDuration } from "../workouts/workoutDetails";
import { type WorkoutSummary, getWorkoutVolumeKg, toDateKey } from "../workouts/homeInsights";
import type { DistanceUnit } from "../workouts/workoutLog/exercisePresentation";
import { mondayCalendarMatrix } from "./notebookPresentation";

export function readWorkouts(docs: readonly Pick<QueryDocumentSnapshot, "data" | "id">[]) {
  const parsedWorkouts: WorkoutSummary[] = [];
  docs.forEach(docSnap => {
    const data = docSnap.data();
    const rawDate =
      data?.date?.toDate?.() ||
      data?.endedAt?.toDate?.() ||
      data?.createdAt?.toDate?.() ||
      null;
    if (!(rawDate instanceof Date)) return;
    parsedWorkouts.push({
      id: docSnap.id,
      title: typeof data?.title === "string" ? data.title : "Workout",
      date: rawDate,
      durationMin: recordedDuration(data.durationMin),
      trainingPhase: typeof data?.trainingPhase === "string" ? data.trainingPhase : null,
      exercises: (data?.exercises ?? []).map((exercise: any) => ({
        name: typeof exercise?.name === "string" ? exercise.name : "Exercise",
        notes: typeof exercise?.notes === "string" ? exercise.notes : "",
        tempo: typeof exercise?.tempo === "string" ? exercise.tempo : "",
        zone: typeof exercise?.zone === "string" ? exercise.zone : "",
        mode: exercise?.mode === "cardio" ? "cardio" : "resistance",
        sets: (exercise?.sets ?? []).map((set: any) => ({
          weightKg: typeof set?.weightKg === "number" ? set.weightKg : null,
          reps: String(set?.reps ?? ""),
          distanceKm: typeof set?.distanceKm === "number" ? set.distanceKm : null,
          durationSec: typeof set?.durationSec === "number" ? set.durationSec : null,
          zone: typeof set?.zone === "string" ? set.zone : null,
          setType: typeof set?.setType === "string" ? set.setType : null,
          rpe:
            typeof set?.rpe === "number" && Number.isFinite(set.rpe)
              ? set.rpe
              : null,
        })),
      })),
    });
  });
  return parsedWorkouts;
}

// Keep navigation stationary even in February. Advance by local dates across DST.
export function historyGrid(month: Date) {
  const start = mondayCalendarMatrix(month)[0][0];
  const day = (offset: number) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => day(w * 7 + d)));
  return { weeks, start, end: day(42) };
}

export function groupHistory(workouts: WorkoutSummary[]) {
  const days = new Map<string, WorkoutSummary[]>();
  for (const workout of workouts) {
    const key = toDateKey(workout.date);
    if (!days.has(key)) days.set(key, []);
    days.get(key)!.push(workout);
  }
  return days;
}

export type HistoryUnits = { weight: "kg" | "lbs"; distance: DistanceUnit };
type SetRecord = WorkoutSummary["exercises"][number]["sets"][number];
const labels = { warmup: "Warm-up", top: "Top", backoff: "Back-off", failure: "Failure", drop: "Drop", normal: "Set" };
export function setLabel(type: SetRecord["setType"], index: number) {
  return `${(type && labels[type]) || "Set"} ${index + 1}`;
}

export const weightText = (kg: number, unit: HistoryUnits["weight"], precision = 10) =>
  `${Math.round(kg * (unit === "lbs" ? 2.20462 : 1) * precision) / precision} ${unit}`;

export function cardioText(set: Pick<SetRecord, "distanceKm" | "durationSec">, unit: DistanceUnit) {
  const km = set.distanceKm ?? 0, seconds = Math.round(set.durationSec ?? 0);
  const distance = km > 0 ? `${Math.round((unit === "mi" ? km / 1.60934 : km) * 100) / 100} ${unit}` : "";
  const time = seconds > 0 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "";
  return [distance, time].filter(Boolean).join(" · ");
}

export function historyMetrics(workouts: WorkoutSummary[], units: HistoryUnits, scope: "session" | "day" = "session") {
  // Only show a day total when at least two sessions contribute to that metric.
  const values = workouts.map(workout => {
    const lifts = workout.exercises.filter(exercise => exercise.mode !== "cardio");
    const cardio = workout.exercises.filter(exercise => exercise.mode === "cardio").flatMap(exercise => exercise.sets);
    return {
      distanceKm: cardio.reduce((sum, set) => sum + (set.distanceKm ?? 0), 0),
      durationSec: cardio.reduce((sum, set) => sum + (set.durationSec ?? 0), 0),
      count: lifts.reduce((sum, exercise) => sum + exercise.sets.length, 0),
      volume: getWorkoutVolumeKg({ ...workout, exercises: lifts }),
    };
  });
  const total = (key: keyof typeof values[number]) => {
    const contributors = values.filter(value => value[key] > 0);
    if (scope === "day" && contributors.length < 2) return 0;
    return contributors.reduce((sum, value) => sum + value[key], 0);
  };
  const count = total("count"), volume = total("volume");
  return [
    cardioText({ distanceKm: total("distanceKm"), durationSec: total("durationSec") }, units.distance),
    count ? `${count} ${count === 1 ? "set" : "sets"}` : "",
    volume > 0 ? `${weightText(volume, units.weight, 1)} volume` : "",
  ].filter(Boolean).join(" · ");
}
