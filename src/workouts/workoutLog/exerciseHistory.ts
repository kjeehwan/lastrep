import type { QueryDocumentSnapshot } from "firebase/firestore";
import { EXERCISE_CATALOG } from "../exerciseCatalog";
import { normalizeExerciseTargets, normalizeGroupTargets } from "../exerciseTargets";
import { resolveExerciseMode } from "./exercisePresentation";
import { normalizeExerciseName, toSetType, type PastWorkout } from "./workoutLogModel";

const catalogGroups = new Map(EXERCISE_CATALOG.map(item => [normalizeExerciseName(item.name), item.group]));

export function parsePastWorkouts(docs: readonly Pick<QueryDocumentSnapshot, "id" | "data">[]) {
  const workouts: PastWorkout[] = [];
  docs.forEach((docSnap) => {
    const data = docSnap.data();
    const rawDate =
      data?.date?.toDate?.() ||
      data?.endedAt?.toDate?.() ||
      data?.createdAt?.toDate?.() ||
      null;
    if (rawDate) {
      workouts.push({
        id: docSnap.id,
        title: data?.title || "Workout",
        date: rawDate,
        durationMin:
          typeof data?.durationMin === "number" && Number.isFinite(data.durationMin)
            ? data.durationMin
            : null,
        exercises: (data?.exercises || []).map((ex: any) => ({
          name: ex?.name || "Exercise",
          targets: normalizeExerciseTargets(ex?.targets),
          groupTargets: normalizeGroupTargets(ex?.groupTargets),
          notes: typeof ex?.notes === "string" ? ex.notes : "",
          tempo: typeof ex?.tempo === "string" ? ex.tempo : "",
          zone: typeof ex?.zone === "string" ? ex.zone : "",
          mode: resolveExerciseMode(ex?.mode, catalogGroups.get(normalizeExerciseName(ex?.name || ""))),
          cardioSessionType:
            ex?.cardioSessionType === "steady" ||
            ex?.cardioSessionType === "intervals" ||
            ex?.cardioSessionType === "sprint" ||
            ex?.cardioSessionType === "recovery"
              ? ex.cardioSessionType
              : undefined,
          cardioEffortLevel:
            ex?.cardioEffortLevel === "easy" ||
            ex?.cardioEffortLevel === "moderate" ||
            ex?.cardioEffortLevel === "hard" ||
            ex?.cardioEffortLevel === "max"
              ? ex.cardioEffortLevel
              : undefined,
          sets: (ex?.sets || []).map((set: any) => ({
            weightKg: typeof set?.weightKg === "number" ? set.weightKg : null,
            targetRpe: typeof set?.targetRpe === "number" ? set.targetRpe : null,
            reps: String(set?.reps ?? ""),
            rpe:
              typeof set?.rpe === "number" || typeof set?.rpe === "string"
                ? String(set.rpe)
                : "",
            distanceKm: typeof set?.distanceKm === "number" ? set.distanceKm : null,
            durationSec: typeof set?.durationSec === "number" ? set.durationSec : null,
            zone: typeof set?.zone === "string" ? set.zone : "",
            setType: toSetType(set?.setType),
          })),
        })),
      });
    }
  });
  return workouts;
}

type Sets = PastWorkout["exercises"][number]["sets"];
export type ExerciseSession = { id: string; date: Date; sets: Sets };
export type HistoryIndex = {
  seen: Set<string>;
  sessions: Map<string, ExerciseSession[]>;
  latest: Map<string, Sets>;
};

// All active exercises share the same newest-first scan. Keep the older set
// history separate from Repeat, recommendations and routine draft defaults.
export function appendHistory(previous: HistoryIndex | undefined, workouts: PastWorkout[]): HistoryIndex {
  const seen = new Set(previous?.seen);
  const sessions = new Map(previous?.sessions);
  const latest = new Map(previous?.latest);
  const changed = new Set<string>();
  for (const workout of workouts) {
    if (seen.has(workout.id)) continue;
    seen.add(workout.id);
    workout.exercises.forEach(({ name, sets }, index) => {
      const key = normalizeExerciseName(name);
      if (!key || !sets.length) return;
      if (!changed.has(key)) {
        sessions.set(key, [...(sessions.get(key) ?? [])]);
        changed.add(key);
      }
      sessions.get(key)!.push({ id: `${workout.id}:${index}`, date: workout.date, sets });
      if (!latest.has(key) && sets.some(set => set.setType !== "warmup")) latest.set(key, sets);
    });
  }
  return { seen, sessions, latest };
}

export function missingLast(index: HistoryIndex, exercises: readonly { name: string }[]) {
  return exercises.some(exercise => {
    const key = normalizeExerciseName(exercise.name);
    return key && !index.latest.has(key);
  });
}
