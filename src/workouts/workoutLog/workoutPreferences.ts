import { exerciseKey } from "../exerciseIdentity";

type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

// A quick sign-out and return can remount the stack before an accepted
// edit finishes. Wait only for writes to the same account and preference.
const pending = new Map<string, Promise<void>>();

// One instance per signed-in workout stack. Only explicit edits write.
// Never assume that an unscoped value belongs to the current user.
function preference<T>(storage: Storage, key: string, empty: T, valid: (value: unknown) => value is T,
  current: () => boolean, onFailure: () => void) {
  const listeners = new Set<() => void>();
  let value = empty;
  let saved = empty;
  let ready = false;
  let reading: Promise<void> | undefined;
  function publish(next: T) {
    value = next;
    listeners.forEach(listener => listener());
  }

  async function read() {
    try {
      const writing = pending.get(key);
      if (writing) await writing;
      if (!current()) return;
      const raw = await storage.getItem(key);
      if (!current()) return;
      const parsed: unknown = raw === null ? empty : JSON.parse(raw);
      if (!valid(parsed)) return;
      ready = true;
      saved = parsed;
      publish(parsed);
    } catch {
      // Keep the stored value intact. Retry on focus or the next edit.
    }
  }
  function load() {
    if (!current() || ready) return;
    reading ??= read().finally(() => { reading = undefined; });
    return reading;
  }
  function edit(update: (previous: T) => T) {
    if (!current()) return false;
    if (!ready) {
      void load();
      return false;
    }
    const next = update(value);
    if (!valid(next)) return false;
    publish(next);
    const write = (pending.get(key) ?? Promise.resolve()).then(async () => {
      try {
        await storage.setItem(key, JSON.stringify(next));
        saved = next;
      } catch {
        if (current() && value === next) {
          publish(saved);
          onFailure();
        }
      }
    }).finally(() => {
      if (pending.get(key) === write) pending.delete(key);
    });
    pending.set(key, write);
    return true;
  }
  return {
    load, edit, snapshot: () => value,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

function isFavorites(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(name => typeof name === "string");
}

function isRest(value: unknown): value is Record<string, number> {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.values(value).every(seconds => typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 0);
}

export function createWorkoutPreferences(storage: Storage, uid: string, current: () => boolean,
  onFailure: () => void) {
  const owned = () => !!uid && current();
  const favorites = preference<string[]>(storage, `workout-favorite-exercises-v1:${uid}`, [], isFavorites, owned, onFailure);
  const rest = preference<Record<string, number>>(storage, `workout-rest-preferences-v1:${uid}`, {}, isRest, owned, onFailure);
  return {
    uid, favorites, rest,
    toggleFavorite(name: string) {
      const key = exerciseKey(name);
      return !!key && favorites.edit(previous => previous.some(item => exerciseKey(item) === key)
        ? previous.filter(item => exerciseKey(item) !== key) : [...previous, name.trim()]);
    },
  };
}
