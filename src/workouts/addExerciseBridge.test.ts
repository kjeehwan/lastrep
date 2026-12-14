import { expect, it, vi } from "vitest";
import { popPendingExerciseSelection, setPendingExerciseSelection } from "./addExerciseBridge";

const storage = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => storage.get(key) ?? null,
    setItem: async (key: string, value: string) => storage.set(key, value),
    removeItem: async (key: string) => storage.delete(key),
  },
}));

it("keeps pending custom and catalog selections separate across accounts and consumes each once", async () => {
  await setPendingExerciseSelection(["Bench Press", "My row", " my ROW "], "a");
  expect(await popPendingExerciseSelection("b")).toEqual([]);
  await setPendingExerciseSelection(["Run"], "b");
  expect(await popPendingExerciseSelection("a")).toEqual(["Bench Press", "My row"]);
  expect(await popPendingExerciseSelection("a")).toEqual([]);
  expect(await popPendingExerciseSelection("b")).toEqual(["Run"]);
});
