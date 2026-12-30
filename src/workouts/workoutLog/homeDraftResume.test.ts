import { describe, expect, it } from "vitest";
import { mergeWorkoutDraftCache } from "./workoutDraftSlots";
import { parseWorkoutDraftPlan } from "../../services/decision/todayPlanContext";
import { chooseHomeDraft, directResumeSlot, homeWorkoutCard, homeWorkoutDraft, requestHomeResume, takeHomeResume, requestHomeWorkout, takeHomeWorkout } from "./homeDraftResume";

describe("Home workout handoff", () => {
  it("consumes start and program requests once and rejects a different account", () => {
    const token = requestHomeWorkout("a", "run");
    expect(takeHomeWorkout(token, "b")).toBeNull();
    expect(takeHomeWorkout(token, "a")).toBeNull();
    const start = requestHomeWorkout("a", null);
    expect(takeHomeWorkout(start, "a")?.runId).toBeNull();
    expect(takeHomeWorkout(start, "a")).toBeNull();
  });
  const raw = (fields = {}) => JSON.stringify({
    draftSavedAt: Date.now(), exercises: [{name: "Row", sets: [{}]}], ...fields,
  });
  it("resumes a first workout before offering setup and only shows start after a completed read", () => {
    const read = { uid: "a", draft: homeWorkoutDraft(raw()) };
    expect(homeWorkoutCard({ uid: "a", draft: null }, "a", null).kind).toBe("loading");
    expect(homeWorkoutCard(read, "a", null).kind).toBe("continue");
    expect(homeWorkoutCard(null, "a", false).kind).toBe("loading");
    expect(homeWorkoutCard(read, "b", true).kind).toBe("loading");
    expect(homeWorkoutCard(read, "a", true)).toMatchObject({ kind: "continue", draft: { slot: "single" } });
    expect(homeWorkoutCard({ uid: "a", draft: null }, "a", true).kind).toBe("onboarding");
    expect(homeWorkoutCard({ uid: "a", draft: null }, "a", false).kind).toBe("start");
    expect(homeWorkoutCard({ uid: "a", draft: "unavailable" }, "a", true).kind).toBe("unavailable");
  });
  it("recognizes legacy sessions and follows the program occurrence over a stale slot", () => {
    expect(homeWorkoutDraft(raw())?.slot).toBe("single");
    expect(homeWorkoutDraft(raw({workoutSlot: "saved"}))?.slot).toBe("saved");
    expect(homeWorkoutDraft(raw({workoutSlot: "saved", programLink: {
      programId: "p", runId: "run", ordinal: 2, dayNumber: 3, routineId: "r", scheduledDateKey: "2026-10-01",
    }}))?.slot).toBe("program:run:2");
  });
  it("never offers a routine, completed program day or unreadable cache as a workout", () => {
    for (const value of [null, "{", raw({routineBuilderMode: true}), raw({completedProgramWorkoutId: "complete"})]) {
      expect(homeWorkoutDraft(value)).toBeNull();
    }
  });
  it("resumes yesterday's parked workout without using it for today's guidance", () => {
    const old = raw({ draftSavedAt: 1, sessionDateText: "2000-01-01" });
    expect(parseWorkoutDraftPlan(old)).toBeNull();
    const parked = { previous: JSON.parse(old) };
    expect(chooseHomeDraft(parked, null)?.slot).toBe("previous");
    const { all, activeSlot } = mergeWorkoutDraftCache(raw({ workoutSlot: "active" }), parked);
    expect(chooseHomeDraft(all, activeSlot)?.slot).toBe("active");
    expect(chooseHomeDraft({ ...all, active: { ...all.active, completedProgramWorkoutId: "done" } }, activeSlot)?.slot).toBe("previous");
  });
  it("consumes the most recent intent once and rejects account changes", () => {
    const old = requestHomeResume("a", "one");
    const latest = requestHomeResume("a", "two");
    expect(takeHomeResume(old, "a")).toBeNull();
    expect(takeHomeResume(latest, "a")).toBe("two");
    expect(takeHomeResume(latest, "a")).toBeNull();
    const mismatched = requestHomeResume("a", "one");
    expect(takeHomeResume(mismatched, "b")).toBeNull();
    expect(takeHomeResume(mismatched, "a")).toBeNull();
  });
  it("targets the displayed workout and never substitutes a different one", () => {
    expect(directResumeSlot({one: {}, two: {}}, "two")).toBe("two");
    expect(directResumeSlot({one: {}}, "two")).toBeNull();
    expect(directResumeSlot({one: {}, two: {}})).toBeNull();
    expect(directResumeSlot({one: {}})).toBe("one");
  });
});
