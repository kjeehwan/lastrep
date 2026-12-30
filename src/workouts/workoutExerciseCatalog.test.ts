import { describe, expect, it, vi } from "vitest";
import { EXERCISE_CATALOG, type ExerciseCatalogItem } from "./exerciseCatalog";
import { searchExerciseIndex } from "./exerciseSearch";
import { workoutExerciseCatalog } from "./workoutExerciseCatalog";

// Keep native demo image requires out of the Node test environment.
vi.mock("./exerciseCatalog", () => ({
  EXERCISE_CATALOG: [{
    id: "row", name: "Seated Cable Row", aliases: [], group: "back",
    primaryMuscles: [], secondaryMuscles: [], equipment: ["cable"],
    movementPattern: "pull", difficulty: "intermediate", cues: [],
  } satisfies ExerciseCatalogItem],
}));

describe("workout exercise catalog", () => {
  it("reuses the editor's catalog and search index when the picker opens", () => {
    expect(workoutExerciseCatalog([])).toBe(workoutExerciseCatalog(null));
    const remote = [{ ...EXERCISE_CATALOG[0], name: "Seated Cable Rows", aliases: ["providerrow"] }];
    const editor = workoutExerciseCatalog(remote);
    const picker = workoutExerciseCatalog(remote);
    expect(picker.index).toBe(editor.index);
    expect(picker.catalog).toBe(editor.catalog);
    expect(searchExerciseIndex(picker.index, "providerrow").map(item => item.name))
      .toEqual(["Seated Cable Row"]);
  });

  it("keeps refreshed provider data separate from previous and built-in results", () => {
    const item = { ...EXERCISE_CATALOG[0], id: "remote", name: "Test Row" };
    const first = workoutExerciseCatalog([{ ...item, aliases: ["oldterm"] }]);
    const next = workoutExerciseCatalog([{ ...item, aliases: ["newterm"] }]);
    expect(searchExerciseIndex(first.index, "oldterm")).toHaveLength(1);
    expect(searchExerciseIndex(next.index, "oldterm")).toEqual([]);
    expect(searchExerciseIndex(next.index, "newterm")).toHaveLength(1);
    expect(searchExerciseIndex(workoutExerciseCatalog(null).index, "newterm")).toEqual([]);
  });
});
