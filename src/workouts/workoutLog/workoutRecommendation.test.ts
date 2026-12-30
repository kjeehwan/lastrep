import { Timestamp } from "firebase/firestore";
import { describe, expect, it } from "vitest";
import { recommendExerciseProgression } from "../exerciseProgression";
import { switchDraftSlot } from "./workoutDraftSlots";
import {
  matchingWorkoutDecision, readAppliedRecommendation, readRecommendationProfile, recommendationDetails,
} from "./workoutRecommendation";

const today = new Date(2026, 11, 29, 23, 59);
const names = ["Bench Press"];
const saved = {
  createdAt: Timestamp.fromDate(today),
  inputs: {
    sleepHours: 6, sleepSource: "manual", sleepSampleAgeHours: null, soreness: 3, fatigue: 4,
    motivation: 3, trainingPhase: "Strength", dietPhase: "Maintain",
    plannedWorkout: { source: "draft", title: null, exerciseNames: names },
    dailyContext: { dateKey: "2026-12-29", pain: null, additionalActivity: null, note: null },
  },
  result: { decision: "PULL_BACK", explanation: ["Fatigue is high.", "Reduce loads."], adjustments: { intensityPct: -10 } },
};

describe("Build workout", () => {
  it("uses only a matching local-day plan for suggested weights", () => {
    const weight = (now: Date, value: unknown) => recommendExerciseProgression({
      exerciseName: names[0], sessions: [{ sets: [{ weightKg: 100, reps: "4", rpe: "8" }] }],
      phase: "Strength", baseSets: 3, dietPhase: "Maintain", highFatigue: false,
      decisionIntensityPct: matchingWorkoutDecision(value, names, now)?.adjustments?.intensityPct ?? 0,
    }).weightKg;
    expect(weight(today, saved)).toBe(90);
    expect(weight(new Date(2026, 11, 30), saved)).toBe(100);
    expect(weight(today, { ...saved, result: { ...saved.result, decision: "MAINTAIN", adjustments: null } })).toBe(100);
  });

  it("rejects unrelated, malformed and stale contexts", () => {
    expect(matchingWorkoutDecision(saved, ["Squat"], today)).toBeNull();
    expect(matchingWorkoutDecision(saved, [...names, "Squat"], today)).toBeNull();
    expect(matchingWorkoutDecision({ ...saved, createdAt: null }, names, today)).toBeNull();
    expect(matchingWorkoutDecision({ ...saved, result: {} }, names, today)).toBeNull();
    const dailyContext = { ...saved.inputs.dailyContext, dateKey: "2026-12-28" };
    expect(matchingWorkoutDecision({ ...saved, inputs: { ...saved.inputs, dailyContext } }, names, today)).toBeNull();
  });

  it("ignores late responses and failures after the editor changes and permits retry", async () => {
    let editor = "account-A/draft-1";
    const current = () => editor === "account-A/draft-1";
    const late = readRecommendationProfile(async () => saved, current);
    editor = "account-A/draft-2";
    expect(await late).toBeNull();
    editor = "account-A/draft-1";
    const fail = async () => { throw new Error("offline"); };
    const rejected = readRecommendationProfile(fail, current);
    editor = "account-B/draft-1";
    expect(await rejected).toBeNull();
    editor = "account-A/draft-1";
    await expect(readRecommendationProfile(fail, current)).rejects.toThrow("offline");
    expect(await readRecommendationProfile(async () => saved, current)).toBe(saved);
  });

  it("restores only the parked workout's explanation and skips unknown older drafts", () => {
    const appliedRecommendation = { focus: "auto", length: "quick", sets: 9,
      loaded: false, highEffort: false, adjusted: false, addedRoles: [] };
    const original = { workoutSlot: "one", exercises: [{ name: "Row" }], appliedRecommendation };
    const fresh = switchDraftSlot({}, original, "two", {});
    expect(recommendationDetails(readAppliedRecommendation(fresh.draft.appliedRecommendation))).toEqual([]);
    const resumed = switchDraftSlot(JSON.parse(JSON.stringify(fresh.slots)), fresh.draft, "one", {});
    const details = recommendationDetails(readAppliedRecommendation(resumed.draft.appliedRecommendation)).join(" ");
    expect(details).toContain("Quick");
    expect(details).toContain("9 planned sets");
    expect(details).not.toMatch(/past sets|effort|day's plan/);
    expect(readAppliedRecommendation({ ...appliedRecommendation, length: "unknown" })).toBeNull();
  });
});
