import { afterEach, expect, it } from "vitest";
import { clearSavedRoutine, queueSavedRoutine, savedRoutineFor } from "./sharingBridge";

afterEach(() => clearSavedRoutine());

it("only resolves the current navigation request for its original account", () => {
  const token = queueSavedRoutine("first", "shared-copy");
  expect(savedRoutineFor("second", token)).toBeNull();
  expect(savedRoutineFor("first", "library")).toBeNull();
  expect(savedRoutineFor("first", token)).toBe("shared-copy");
  clearSavedRoutine();
  expect(savedRoutineFor("first", token)).toBeNull();
});

it("ignores completion of an older navigation and clears the completed request", () => {
  const older = queueSavedRoutine("first", "old");
  const current = queueSavedRoutine("first", "current");
  clearSavedRoutine(older);
  expect(savedRoutineFor("first", older)).toBeNull();
  expect(savedRoutineFor("first", current)).toBe("current");
  clearSavedRoutine(current);
  expect(savedRoutineFor("first", current)).toBeNull();
});
