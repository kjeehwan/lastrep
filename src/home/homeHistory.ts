import type { ChartPoint } from "../components/charts/TrendCharts";
import type { RecoveryRatings } from "../services/decision/recoveryCheckIn";
import { shiftSleepDate } from "../sleep/sleepSessionModel";

export type RatingHistory = Record<string, Partial<RecoveryRatings>>;

// Blank days occupy a date on the axis but never enter the average.
export function monthlyPoints(today: string, valueFor: (key: string) => number | null | undefined): ChartPoint[] {
  return Array.from({ length: 30 }, (_, index) => {
    const key = shiftSleepDate(today, index - 29);
    const label = key.slice(5).replace("-", "/");
    const value = valueFor(key);
    return typeof value === "number" && Number.isFinite(value)
      ? { key, label, value }
      : { key, label, value: 0, missing: true };
  });
}
