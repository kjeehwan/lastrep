import { describe, expect, it, vi } from "vitest";
import { adjustRecoveryRating, androidRatingProps } from "./recoveryRating";

describe("Android recovery ratings", () => {
  it("exposes no numeric range or placeholder percentage for an empty slider", () => {
    const adjust = vi.fn();
    const props = androidRatingProps("fatigue", null, false, adjust);
    expect(props.accessibilityRole).toBe("adjustable");
    expect(props.accessibilityLabel).toBe("fatigue");
    expect(props.accessibilityValue).toEqual({ text: "Not recorded" });
    expect(props.accessibilityActions?.map(a => a.name)).toEqual(["increment", "decrement", "activate"]);
    expect(adjust).not.toHaveBeenCalled();
  });

  it("allows an explicit midpoint and one-step adjustments without resetting recorded ratings", () => {
    expect(adjustRecoveryRating(null, "activate")).toBe(5);
    expect(adjustRecoveryRating(null, "increment")).toBe(6);
    expect(adjustRecoveryRating(null, "decrement")).toBe(4);
    expect(adjustRecoveryRating(null, "unknown")).toBeNull();
    expect(adjustRecoveryRating(7, "activate")).toBe(7);
    expect(adjustRecoveryRating(7, "increment")).toBe(8);
    expect(adjustRecoveryRating(7, "decrement")).toBe(6);
  });

  it.each([0, 7, 10])("announces %i as a recorded value and only offers valid actions", value => {
    const props = androidRatingProps("soreness", value, false, vi.fn());
    expect(props.accessibilityValue).toEqual({ text: value + " out of 10" });
    const actions = props.accessibilityActions?.map(a => a.name);
    expect(actions).not.toContain("activate");
    expect(actions?.includes("increment")).toBe(value < 10);
    expect(actions?.includes("decrement")).toBe(value > 0);
    expect(adjustRecoveryRating(value, "increment")).toBeLessThanOrEqual(10);
    expect(adjustRecoveryRating(value, "decrement")).toBeGreaterThanOrEqual(0);
  });

  it("ignores adjustments while saving", () => {
    const adjust = vi.fn();
    const props = androidRatingProps("motivation", null, true, adjust);
    expect(props.accessibilityActions).toEqual([]);
    type Action = Parameters<NonNullable<typeof props.onAccessibilityAction>>[0];
    const event = { nativeEvent: { actionName: "increment" } } as Action;
    props.onAccessibilityAction?.(event);
    expect(adjust).not.toHaveBeenCalled();
    androidRatingProps("motivation", null, false, adjust).onAccessibilityAction?.(event);
    expect(adjust).toHaveBeenCalledWith("increment");
  });
});
