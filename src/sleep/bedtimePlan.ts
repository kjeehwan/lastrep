import { sleepMinutesTime, sleepTimeMinutes } from "./sleepSessionModel";

export const windDownOptions = [15, 30, 45, 60] as const;
export type WindDownLead = typeof windDownOptions[number];

export function bedtimeTimeline(wake: string, targetHours: number, lead: WindDownLead) {
  const plan = bedtimePlan(wake, targetHours);
  const end = sleepTimeMinutes(wake);
  if (!plan || end == null) return null;
  const start = end - Math.round(targetHours * 60);
  const reminder = start - lead;
  const firstDay = Math.floor(reminder / 1440);
  return [
    { label: "Wind down", time: sleepMinutesTime(reminder), day: 0 },
    { label: "Bedtime", time: plan.time, day: Math.floor(start / 1440) - firstDay },
    { label: "Wake up", time: wake, day: Math.abs(firstDay) },
  ];
}

export function bedtimePlan(wakeTime: string, targetHours: number) {
  const wakeMinutes = sleepTimeMinutes(wakeTime);
  const targetMinutes = Math.round(targetHours * 60);
  if (wakeMinutes === null || !Number.isFinite(targetMinutes) || targetMinutes < 1 || targetMinutes > 1440) return null;
  const bedtime = wakeMinutes - targetMinutes;
  return { time: sleepMinutesTime(bedtime), previousDay: bedtime < 0 };
}
