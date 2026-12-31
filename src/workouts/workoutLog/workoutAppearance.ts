import { Sha1 } from "@firebase/util";
import type { Exercise } from "./workoutLogModel";
export { workoutPalette, setPalette } from "../../ui/notebook/tokens";

export function nextWorkoutSet(exercises: Exercise[], editing: string | null) {
  const pending = (exercise: Exercise) => exercise.sets.some(set => !set.done);
  const exercise = exercises.find(ex => editing?.startsWith(ex.id + ":") && pending(ex))
    ?? exercises.find(pending);
  return exercise ? exercise.id + ":" + exercise.sets.findIndex(set => !set.done) : null;
}

// Appearance only. Play controls distribution of the closed-test bundle.
export function hasRedesignedEntry(app: string | null, project: string | undefined, build: string | null) {
  return app === "com.kjeehwan.lastrep" && project === "lastrep-ebac5" && (build === "61" || build === "62" || build === "63");
}

export function isWorkoutPilot(uid: string, app: string | null, project: string | undefined,
  build: string | null, fingerprint: string | undefined) {
  if (hasRedesignedEntry(app, project, build)) return !!uid;
  if (!uid || app !== "com.kjeehwan.lastrep" || project !== "lastrep-ebac5") return false;
  if ((build !== "58" && build !== "59" && build !== "60") || !fingerprint) return false;
  const hash = new Sha1();
  // Preserve the original account restriction for earlier builds.
  hash.update("workout-v57:" + uid);
  return hash.digest().map(byte => byte.toString(16).padStart(2, "0")).join("") === fingerprint;
}
