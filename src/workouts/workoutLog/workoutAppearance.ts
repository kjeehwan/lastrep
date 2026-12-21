import { Sha1 } from "@firebase/util";
export { workoutPalette, setPalette } from "../../ui/notebook/tokens";
import type { Exercise } from "./workoutLogModel";

export function nextWorkoutSet(exercises: Exercise[], editing: string | null) {
  const pending = (exercise: Exercise) => exercise.sets.some(set => !set.done);
  const exercise = exercises.find(ex => editing?.startsWith(ex.id + ":") && pending(ex))
    ?? exercises.find(pending);
  return exercise ? exercise.id + ":" + exercise.sets.findIndex(set => !set.done) : null;
}

// Local UI rollout only. The digest avoids embedding account identifiers in
// the public bundle. It never authorizes access to records or services.
export function isWorkoutPilot(uid: string, app: string | null, project: string | undefined,
  build: string | null, fingerprint: string | undefined) {
  if (!uid || app !== "com.kjeehwan.lastrep" || project !== "lastrep-ebac5" ||
      (build !== "58" && build !== "59" && build !== "60") || !fingerprint) return false;
  const hash = new Sha1();
  // Keep the original pilot identity stable. The build check above limits each release.
  hash.update("workout-v57:" + uid);
  return hash.digest().map(byte => byte.toString(16).padStart(2, "0")).join("") === fingerprint;
}
