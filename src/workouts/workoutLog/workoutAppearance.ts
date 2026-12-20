import { Sha1 } from "@firebase/util";
import { notebookDark, notebookPaper, notebookFonts, type NotebookColors } from "../../ui/notebook/tokens";
import type { Exercise } from "./workoutLogModel";

const light: NotebookColors = {
  ...notebookPaper, headingFont: notebookFonts.semibold, canvas: "#F7F4ED", surface: "#FFFDF8", input: "#FFFDF8", subtle: "#EEEAE1",
  ink: "#141E34", muted: "#516078", rule: "#DEDAD1", border: "#B9B6AF",
  accent: "#2454C6", accentSoft: "#E8EEFF", primary: "#2454C6", onPrimary: "#FFFFFF",
};
const dark: NotebookColors = {
  ...notebookDark, headingFont: notebookFonts.semibold, canvas: "#11151E", surface: "#1C2331", input: "#1C2331", subtle: "#202737",
  ink: "#F3F5FF", muted: "#B1BBD0", rule: "#30394B", border: "#556581",
  accent: "#91B6FF", accentSoft: "#232E4F", primary: "#91B6FF", onPrimary: "#0E1322",
};

export function workoutPalette(base: NotebookColors, versionF2: boolean) {
  return versionF2 ? (base === notebookDark ? dark : light) : base;
}

export function setPalette(colors: NotebookColors) {
  return colors === light || colors === dark
    ? { ...colors, accent: colors === dark ? "#B4A2FF" : "#583DCC" }
    : colors;
}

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

export function prefersWorkoutPilot(value: string | null) {
  return value === "D" || value === "F2" || value === "F3";
}

export function appearanceKey(uid: string | null, enabled: boolean) {
  return enabled && uid ? "workout-appearance-v1:" + uid : null;
}
