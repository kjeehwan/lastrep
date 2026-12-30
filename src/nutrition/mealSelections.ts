import type { FoodEntryMode, FoodItem } from "./foodDb";

export type SelectionDraft = {
  key: string;
  food: FoodItem;
  mode: FoodEntryMode;
  value: string;
};
type Entries = Record<string, SelectionDraft>;
type Snapshot = { entries: Entries; saving: boolean };
const empty: Snapshot = { entries: {}, saving: false };

// One session per signed-in Nutrition stack. Nothing goes to disk or the backend.
export function createMealSelections() {
  const meals = new Map<string, Snapshot>();
  const listeners = new Set<() => void>();
  function read(key: string) { return meals.get(key) ?? empty; }
  let pendingSections = new Map<string, string[]>();
  function publish(key: string, snapshot: Snapshot) {
    if (snapshot.saving || Object.keys(snapshot.entries).length) meals.set(key, snapshot);
    else meals.delete(key);
    // Removing a slot hides it on every date, including dates with unfinished selections.
    pendingSections = new Map();
    for (const id of meals.keys()) {
      const [date, section] = JSON.parse(id) as [string, string];
      const dates = pendingSections.get(section) ?? [];
      dates.push(date);
      pendingSections.set(section, dates);
    }
    listeners.forEach(listener => listener());
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    read,
    pendingSections: () => pendingSections,
    edit(key: string, update: (entries: Entries) => Entries) {
      const current = read(key);
      if (!current.saving) publish(key, { entries: update(current.entries), saving: false });
    },
    begin(key: string) {
      const current = read(key);
      if (current.saving || !Object.keys(current.entries).length) return null;
      publish(key, { ...current, saving: true });
      return Object.values(current.entries);
    },
    saved(key: string, entry: SelectionDraft) {
      const current = read(key);
      if (!current.saving || current.entries[entry.key] !== entry) return;
      const entries = { ...current.entries };
      delete entries[entry.key];
      publish(key, { entries, saving: true });
    },
    finish(key: string) {
      publish(key, { entries: read(key).entries, saving: false });
    },
  };
}

export function mealSelectionKey(date: string, section: string) {
  return JSON.stringify([date, section]);
}
