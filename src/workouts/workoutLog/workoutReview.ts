import type { Exercise, SetEntry } from "./workoutLogModel";
import type { AppDialogOptions } from "../../ui/appDialog";

export function includeInWorkout(set: SetEntry, cardio: boolean) {
  if (!set.done) return false;
  if (!cardio) return Boolean(String(set.reps ?? "").trim());
  return (typeof set.distanceKm === "number" && set.distanceKm >= 0)
    || (typeof set.durationSec === "number" && set.durationSec >= 0)
    || Boolean(String(set.zone ?? "").trim());
}

export function finishSummary(exercises: Exercise[], cardio: (name: string) => boolean) {
  let saved = 0;
  const skipped: string[] = [];
  for (const exercise of exercises) {
    const missing: string[] = [];
    const isCardio = cardio(exercise.name);
    exercise.sets.forEach((set, index) => {
      if (includeInWorkout(set, isCardio)) saved++;
      else missing.push(String(index + 1) + (set.done ? " (missing details)" : ""));
    });
    if (missing.length) skipped.push(`${exercise.name} · ${isCardio ? (missing.length === 1 ? "Entry" : "Entries") : (missing.length === 1 ? "Set" : "Sets")} ${missing.join(", ")}`);
  }
  return { saved, skipped };
}

type Candidate = { name: string; sets: readonly unknown[] };
export function workoutChangeDialog(
  draft: { title: string; exercises: Exercise[] },
  title: string, incoming: readonly Candidate[],
  replace: () => void, append?: () => void,
): AppDialogOptions {
  const completed = draft.exercises.reduce((n, ex) => n + ex.sets.filter(s => s.done).length, 0);
  const current = draft.title.trim() || "your current workout";
  const preview = incoming.map(ex => `${ex.name} · ${ex.sets.length} ${ex.sets.length === 1 ? "set" : "sets"}`).join("\n");
  const warning = completed
    ? `Replacing ${current} will discard ${completed} completed ${completed === 1 ? "set" : "sets"} and all other changes to this draft.`
    : `Replacing ${current} will discard the current draft.`;
  return {
    title, message: warning + "\n\n" + preview, buttonLayout: "vertical",
    buttons: [
      ...(append ? [{ text: "Add to current workout", variant: "primary" as const, onPress: append }] : []),
      { text: "Replace workout", role: "destructive", variant: "secondary", onPress: replace },
      { text: "Cancel", role: "cancel" },
    ],
  };
}
