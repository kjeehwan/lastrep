import { describe, expect, it, vi } from "vitest";
import { createWorkoutPreferences } from "./workoutPreferences";

const favorites = "workout-favorite-exercises-v1";
const rest = "workout-rest-preferences-v1";

function setup(values: Record<string, string> = {}) {
  const storage = {
    getItem: vi.fn(async (key: string): Promise<string | null> => values[key] ?? null),
    setItem: vi.fn(async (key: string, value: string) => { values[key] = value; }),
  };
  const failure = vi.fn();
  let session = 0;
  function signIn(uid: string) {
    const id = ++session;
    return createWorkoutPreferences(storage, uid, () => session === id, failure);
  }
  return { storage, failure, values, signIn };
}

describe("workout preferences", () => {
  it("never reads or claims legacy values, including while signed out", async () => {
    const { storage, signIn } = setup({ [favorites]: '["Row"]', [rest]: '{"row":90}' });
    for (const uid of ["", "A", "B"]) {
      const owner = signIn(uid);
      await owner.favorites.load();
      await owner.rest.load();
      expect(owner.favorites.snapshot()).toEqual([]);
      expect(owner.rest.snapshot()).toEqual({});
      if (!uid) expect(owner.toggleFavorite("Row")).toBe(false);
    }
    expect(storage.getItem.mock.calls.flat()).toEqual([favorites + ":A", rest + ":A", favorites + ":B", rest + ":B"]);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("persists deliberate edits, including Off, and uses canonical favorite identity", async () => {
    const { signIn, storage } = setup({ [favorites + ":A"]: '["Seated Cable Rows","Squat"]', [rest + ":A"]: '{"row":60}' });
    const a = signIn("A");
    await Promise.all([a.favorites.load(), a.rest.load()]);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(a.toggleFavorite("Seated Cable Row")).toBe(true);
    a.rest.edit(prev => ({ ...prev, squat: 0 }));
    await vi.waitFor(() => expect(storage.setItem).toHaveBeenCalledTimes(2));
    for (const uid of ["B", "A"]) {
      const user = signIn(uid);
      await user.favorites.load();
      await user.rest.load();
      expect(user.favorites.snapshot()).toEqual(uid === "A" ? ["Squat"] : []);
      expect(user.rest.snapshot()).toEqual(uid === "A" ? { row: 60, squat: 0 } : {});
    }
  });

  it.each(["{", "null", '["Row",1]', '{"squat":-1}', '{"row":60,"other":null}'])(
    "protects malformed data %s even when an edit is attempted", async raw => {
      const { signIn, storage } = setup({ [favorites + ":A"]: raw, [rest + ":A"]: raw });
      const user = signIn("A");
      await user.favorites.load();
      await user.rest.load();
      expect(user.toggleFavorite("Squat")).toBe(false);
      expect(user.rest.edit(() => ({ squat: 120 }))).toBe(false);
      await user.favorites.load();
      await user.rest.load();
      expect(storage.setItem).not.toHaveBeenCalled();
    });

  it("recovers after a failed read without writing the fallback or losing other values", async () => {
    const { signIn, storage, values } = setup({ [rest + ":A"]: '{"row":90}' });
    storage.getItem.mockRejectedValueOnce(new Error("unavailable"));
    const user = signIn("A");
    await user.rest.load();
    expect(user.rest.edit(() => ({ squat: 60 }))).toBe(false);
    await user.rest.load();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(user.rest.edit(prev => ({ ...prev, squat: 60 }))).toBe(true);
    await vi.waitFor(() => expect(JSON.parse(values[rest + ":A"])).toEqual({ row: 90, squat: 60 }));
  });

  it("ignores delayed reads and stale callbacks across A to B to A", async () => {
    const { signIn, storage } = setup();
    let finish!: (value: string) => void;
    storage.getItem.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const first = signIn("A");
    const load = first.favorites.load();
    expect(first.toggleFavorite("Squat")).toBe(false);
    expect(storage.getItem).toHaveBeenCalledTimes(1);
    signIn("B");
    const next = signIn("A");
    finish('["Row"]');
    await load;
    expect(first.favorites.snapshot()).toEqual([]);
    expect(first.toggleFavorite("Row")).toBe(false);
    expect(next.favorites.snapshot()).toEqual([]);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("waits for accepted writes on return without blocking a different account", async () => {
    const { signIn, storage, values } = setup();
    const first = signIn("A");
    await first.favorites.load();
    let finish!: () => void;
    storage.setItem.mockImplementationOnce((key, data) => new Promise<void>(resolve => {
      finish = () => { values[key] = data; resolve(); };
    }));
    first.toggleFavorite("Row");
    const other = signIn("B");
    await other.favorites.load();
    expect(other.favorites.snapshot()).toEqual([]);
    const next = signIn("A");
    const read = next.favorites.load();
    expect(storage.getItem).toHaveBeenCalledTimes(2);
    finish();
    await read;
    expect(next.favorites.snapshot()).toEqual(["Row"]);
  });

  it("orders rapid edits and restores the last saved value if the final write fails", async () => {
    const { signIn, storage, failure } = setup();
    const user = signIn("A");
    await user.favorites.load();
    let finish!: () => void;
    storage.setItem.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
      .mockRejectedValueOnce(new Error("full"));
    user.toggleFavorite("Row");
    user.toggleFavorite("Squat");
    await Promise.resolve();
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    finish();
    await vi.waitFor(() => expect(failure).toHaveBeenCalledOnce());
    expect(user.favorites.snapshot()).toEqual(["Row"]);
    expect(user.toggleFavorite("Squat")).toBe(true);
    await vi.waitFor(() => expect(storage.setItem).toHaveBeenLastCalledWith(favorites + ":A", '["Row","Squat"]'));
  });
});
