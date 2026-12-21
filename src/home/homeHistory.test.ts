import { expect, it } from "vitest";
import { monthlyPoints } from "./homeHistory";
import { recentDailyPeriods } from "./notebookPresentation";

it("keeps recorded zeros distinct from gaps across the week boundary", () => {
  const values = new Map([["2026-12-14", 8], ["2026-12-15", 0], ["2026-12-21", 6]]);
  const points = monthlyPoints("2026-12-21", key => values.get(key));
  expect(points).toHaveLength(30);
  expect(points.at(-2)?.missing).toBe(true);
  expect(points.at(-7)?.missing).toBeUndefined();
  const [current, prior] = recentDailyPeriods(points, new Date(2026, 11, 21), true);
  expect(current).toMatchObject({ recordedDays: 2, average: 3 });
  expect(prior).toMatchObject({ recordedDays: 1, average: 8 });
  expect(recentDailyPeriods(points, new Date(2026, 11, 28), true)[0].average).toBeNull();
});
