import { describe, expect, it, vi } from "vitest";
import { finishSummary, includeInWorkout, workoutChangeDialog } from "./workoutReview";
import { switchDraftSlot } from "./workoutDraftSlots";

const set = { weightKg: 70, reps: "8", done: true };
const bench = { id: "b", name: "Bench Press", sets: [set, { ...set, done: false }] };
const squat = { id: "s", name: "Squat", sets: [{ ...set, done: false }] };
const draft = { title: "Upper A", exercises: [bench] };

describe("changes during a workout", () => {
  it("keeps the original until the lifter decides, and adds exactly once", () => {
    let exercises = draft.exercises;
    const change = workoutChangeDialog(draft, "Lower", [squat],
      () => { exercises = [squat]; }, () => { exercises = [...exercises, squat]; });
    expect(change.message).toContain("1 completed set");
    expect(change.message).toContain("Upper A");
    change.buttons?.find(button => button.role === "cancel")?.onPress?.();
    expect(exercises).toBe(draft.exercises);
    change.buttons?.find(button => button.variant === "primary")?.onPress?.();
    expect(exercises).toEqual([bench, squat]);
  });
  it("requires explicit replacement for repeat or recommendation", () => {
    const replace = vi.fn();
    const change = workoutChangeDialog(draft, "Lower", [squat], replace);
    expect(change.buttons).toHaveLength(2);
    expect(replace).not.toHaveBeenCalled();
    change.buttons?.find(button => button.role === "destructive")?.onPress?.();
    expect(replace).toHaveBeenCalledOnce();
  });
  it("keeps the workout separate from a routine and an existing builder", () => {
    const current = { ...draft, workoutSlot: "program:a:2", elapsedSeconds: 470, exerciseUnits: { b: "kg" } };
    const old = { exercises: [squat], routineBuilderMode: true };
    const builder = switchDraftSlot({ "builder:routine": old }, current, "builder:workout:1",
      { exercises: [], routineBuilderMode: true, routineBuilderReturnSlot: current.workoutSlot });
    const reopened = switchDraftSlot(JSON.parse(JSON.stringify(builder.slots)), builder.draft, current.workoutSlot, {});
    expect(reopened.draft).toEqual(current);
    expect(reopened.slots["builder:routine"]).toEqual(old);
  });
  it("retains a timer-only or titled session when starting an empty routine", () => {
    const current = { exercises: [], sessionTitle: "Morning", elapsedSeconds: 180, workoutTimerRunning: true };
    const builder = switchDraftSlot({}, current, "builder:workout:2", { exercises: [], routineBuilderMode: true });
    expect(builder.slots.single).toEqual(current);
    expect(builder.draft.exercises).toEqual([]);
  });
  it("counts only sets and cardio entries that pass the save filter", () => {
    const empty = { ...set, reps: "" };
    expect(includeInWorkout(empty, false)).toBe(false);
    expect(includeInWorkout(empty, true)).toBe(false);
    expect(includeInWorkout({ ...empty, zone: "2" }, true)).toBe(true);
    const summary = finishSummary([bench, { ...squat, sets: [empty] },
      { id: "c", name: "Run", sets: [{ ...empty, durationSec: 60 }] }], name => name === "Run");
    expect(summary.saved).toBe(2);
    expect(summary.skipped).toEqual(["Bench Press · Set 2", "Squat · Set 1 (missing details)"]);
  });
  it("matches the finish count for distance, time, zone, incomplete and empty cardio entries", () => {
    const entry = { weightKg: null, reps: "", done: true };
    const run = { id: "run", name: "Run", sets: [
      { ...entry, distanceKm: 4.5 }, { ...entry, durationSec: 90 }, { ...entry, zone: "3" },
      { ...entry, done: false, durationSec: 120 }, { ...entry, zone: "  " },
    ] };
    expect(finishSummary([run, bench], name => name === "Run")).toEqual({
      saved: 4,
      skipped: ["Run · Entries 4, 5 (missing details)", "Bench Press · Set 2"],
    });
  });
});
