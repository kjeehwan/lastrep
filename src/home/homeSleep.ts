import type { SleepNightlySummary } from "../contracts";
import { shiftSleepDate } from "../sleep/sleepSessionModel";

export function homeSleepSummary(nights: readonly SleepNightlySummary[], today: string) {
  const eligible = nights.filter((night) => night.dateKey <= today);
  const oldest = shiftSleepDate(today, -29);
  const history = eligible.filter((night) => night.dateKey >= oldest).reverse().map((night) => ({
    key: night.dateKey,
    label: night.dateKey.slice(5).replace("-", "/"),
    value: night.sleepHours,
  }));
  // Preserve the existing readiness input while displaying daily readings at minute precision.
  const readinessNights = eligible.slice(0, 7);
  const readinessTotal = readinessNights.reduce((sum, night) => sum + Math.round(night.sleepHours * 10) / 10, 0);
  const readinessAverage = readinessNights.length ? Math.round(readinessTotal / readinessNights.length * 10) / 10 : null;
  return { latest: eligible[0] ?? null, history, readinessAverage };
}
