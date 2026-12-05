import { sleepMinutesTime, sleepTimeMinutes } from "./sleepSessionModel";

export function bedtimePlan(wakeTime: string, targetHours: number) {
  const wakeMinutes = sleepTimeMinutes(wakeTime);
  const targetMinutes = Math.round(targetHours * 60);
  if (wakeMinutes === null || !Number.isFinite(targetMinutes) || targetMinutes < 1 || targetMinutes > 1440) return null;
  const bedtime = wakeMinutes - targetMinutes;
  return { time: sleepMinutesTime(bedtime), previousDay: bedtime < 0 };
}
