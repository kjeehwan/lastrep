import type { ExerciseCatalogItem } from "./exerciseCatalog";

// Only reviewed equivalents share history. Search tokens, aliases and families
// are intentionally broader and must never become record identifiers.
const equivalents = new Map([
  ["seated cable rows", "Seated Cable Row"],
  ["pushups", "Push Ups"],
  ["pullups", "Pull Ups"],
  ["leg extensions", "Leg Extension"],
  ["hammer curls", "Hammer Curl"],
  ["triceps pushdown", "Tricep Pushdown"],
]);

export function preferredExerciseName(name: string) {
  const trimmed = name.trim();
  return equivalents.get(trimmed.toLowerCase()) ?? trimmed;
}

export function exerciseKey(name: string) {
  return preferredExerciseName(name).toLowerCase();
}

// The built-in catalog owns the display name and prescription metadata.
// Keep provider search terms and demo media available on the combined entry.
export function mergeExerciseCatalog(local: ExerciseCatalogItem[], additional: ExerciseCatalogItem[]) {
  const entries = new Map<string, ExerciseCatalogItem>();
  for (const item of [...local, ...additional]) {
    const key = exerciseKey(item.name);
    if (!key) continue;
    const first = entries.get(key);
    if (!first) entries.set(key, item);
    else if (first.name !== item.name) {
      entries.set(key, {
        ...item, ...first,
        aliases: [...new Set([...first.aliases, ...item.aliases, item.name])],
      });
    }
  }
  return Array.from(entries.values());
}
