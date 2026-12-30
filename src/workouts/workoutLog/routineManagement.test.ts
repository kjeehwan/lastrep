import { expect, it } from "vitest";
import { appliedRoutineExercises, planningExercises, routineChangeSummary, routineEditDraft, routineSummary } from "./routineManagement";
import { serializeWorkoutDraft } from "./workoutDraft";
import { partitionDrafts, switchDraftSlot } from "./workoutDraftSlots";
import type { Routine } from "./workoutLogModel";

const routine: Routine = {
  name: "Pull", id: "pull", createdAt: null, updatedAt: null,
  exercises: [{ name: "Row", mode: "resistance", unit: "lbs", restSec: 120, notes: "Pause",
    sets: [{ reps: "8", defaultWeightKg: 30, targetRpe: 8, setType: "top" }] }],
};

it("applies every previewed set even after a shorter workout, keeping deload history separate", () => {
  const template: Routine = { ...routine, exercises: [{ name: "Row", sets: [
    { reps: "12", targetRpe: 8 }, { reps: "9" },
  ] }] };
  const history = new Map([["row", [{ weightKg: 30, reps: "6" }]]]);
  const apply = (deload: boolean) => appliedRoutineExercises(template, () => "row", history, deload)[0].sets;
  expect(apply(false)).toMatchObject([{ reps: "12", targetRpe: 8, done: false }, { reps: "9", done: false }]);
  expect(apply(true)).toMatchObject([{ weightKg: 30, reps: "6" }]);
});

it("keeps the edit target separate from workout identity across draft restoration", () => {
  const plan = routineEditDraft(routine, "session", () => "row");
  const saved = JSON.parse(serializeWorkoutDraft(plan));
  expect(saved).toMatchObject({ routineEditId: "pull", routineBuilderReturnSlot: "session",
    returnToLibrary: true, lastAppliedRoutineId: null, exerciseUnits: { row: "lbs" } });
  expect(saved.exercises[0]).toMatchObject({ plannedRestSec: 120, notes: "Pause",
    sets: [{ weightKg: 30, reps: "8", done: false, rpe: "8", targetRpe: 8, setType: "top" }] });
  plan.exercises[0].sets[0].reps = "6";
  expect(routine.exercises[0].sets[0].reps).toBe("8");
});

it("parks and restores the exact workout including completion, effort and timing", () => {
  const plan = routineEditDraft(routine, "session", () => "row");
  const set = { ...plan.exercises[0].sets[0], done: true, rpe: "10" };
  const exercises = [{ ...plan.exercises[0], sets: [set] }];
  const live = { workoutSlot: "session", exercises, workoutTimerStartedAtMs: 123, workoutTimerRunning: true };
  const edit = switchDraftSlot({}, live, "builder:workout:id", plan);
  const restored = switchDraftSlot(edit.slots, edit.draft, "session", {});
  expect(restored.draft).toEqual(live);
  expect(Object.keys(partitionDrafts(restored.slots).routines)).toEqual(["builder:workout:id"]);
  expect(planningExercises(exercises)[0].sets[0]).toMatchObject({ rpe: "8", done: false });
  expect(set).toMatchObject({ rpe: "10", done: true });
});

it("shows the proposed set change and preserves cardio units", () => {
  const cardio = { name: "Run", mode: "cardio" as const, unit: "mi" as const,
    sets: [{ reps: "", defaultDurationSec: 600, defaultDistanceKm: 2 }] };
  const draft = routineEditDraft({ ...routine, exercises: [cardio] }, "s", () => "run");
  expect(draft.exerciseUnits.run).toBe("mi");
  expect(draft.exercises[0].sets[0]).toMatchObject({ durationSec: 600, distanceKm: 2 });
  expect(routineSummary(draft.exercises)).toBe("1 exercise · 1 set");
  expect(routineSummary([...draft.exercises, ...draft.exercises])).toBe("2 exercises · 2 sets");
  expect(routineChangeSummary(routine, [cardio])).toContain("Row × 1 · 66.1 lbs × 8\nCurrent · Run × 1 · 10:00 / 1.24 mi");
});
