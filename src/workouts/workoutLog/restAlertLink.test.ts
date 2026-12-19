import { describe, expect, it } from "vitest";
import { redirectSystemPath } from "../../../app/+native-intent";
import { matchesRestAlertExercise, requestRestAlertWorkout, restAlertLinkToken, takeRestAlertWorkout } from "./restAlertLink";

const token = "f78abef0-31dd-4ced-aad1-3e0e4d890365";
const workout = { uid: "owner", slot: "session:1", exerciseId: "exercise-1" };

describe("rest alert workout links", () => {
  it("recognizes the opaque notification token in both app variants", () => {
    expect(restAlertLinkToken(`lastrep://rest-finished/${token}`)).toBe(token);
    expect(restAlertLinkToken(`lastrep-dev://rest-finished/${token}`)).toBe(token);
    expect(restAlertLinkToken("lastrep://workout/log")).toBeNull();
    expect(restAlertLinkToken(`lastrep://rest-finished/${token}?slot=other`)).toBeNull();
  });

  it("delivers a request once and only to the account it was created for", () => {
    requestRestAlertWorkout(token, workout);
    expect(takeRestAlertWorkout(token, "other")).toBeNull();
    expect(takeRestAlertWorkout(token, workout.uid)).toBeNull();
    requestRestAlertWorkout(token, workout);
    expect(takeRestAlertWorkout("different-token", workout.uid)).toBeNull();
    expect(takeRestAlertWorkout(token, workout.uid)).toEqual(workout);
    expect(takeRestAlertWorkout(token, workout.uid)).toBeNull();
  });

  it("lets normal startup run for a cold alert tap and keeps other links intact", () => {
    const path = `lastrep://rest-finished/${token}`;
    expect(redirectSystemPath({ path, initial: true })).toBe("/");
    expect(redirectSystemPath({ path, initial: false })).toBe("");
    expect(redirectSystemPath({ path: "lastrep://w/share", initial: false })).toBe("lastrep://w/share");
  });

  it("requires a workout that still contains the alerted exercise", () => {
    const draft = { exercises: [{ id: workout.exerciseId }] };
    expect(matchesRestAlertExercise(draft, workout.exerciseId)).toBe(true);
    expect(matchesRestAlertExercise(draft, "another-exercise")).toBe(false);
    expect(matchesRestAlertExercise(undefined, workout.exerciseId)).toBe(false);
    expect(matchesRestAlertExercise({ ...draft, routineBuilderMode: true }, workout.exerciseId)).toBe(false);
    expect(matchesRestAlertExercise({ ...draft, completedProgramWorkoutId: "saved" }, workout.exerciseId)).toBe(false);
  });
});
