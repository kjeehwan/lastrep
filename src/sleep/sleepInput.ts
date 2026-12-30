import { sleepTimeMinutes } from "./sleepSessionModel";

export function timeDraft(raw: string) {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? digits.slice(0, -2) + ":" + digits.slice(-2) : digits;
}

export function completeTime(value: string) {
  const padded = /^\d:\d{2}$/.test(value) ? "0" + value : value;
  return sleepTimeMinutes(padded) == null ? value : padded;
}

export const dialRadius = 86;
const radiansPerMinute = Math.PI / 720;
const point = (angle: number) => ({ x: Math.sin(angle) * dialRadius, y: -Math.cos(angle) * dialRadius });

export function dialHandles(start: number | null, end: number | null) {
  const a = (start ?? 1380) * radiansPerMinute;
  const b = (end ?? 420) * radiansPerMinute;
  // Keep 48 dp square hit areas separate even diagonally and across midnight.
  const gap = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const minimum = 2 * Math.asin(35 / dialRadius);
  const shift = Math.max(0, minimum - Math.abs(gap)) / 2 * (gap < 0 ? -1 : 1);
  const handle = (angle: number, offset: number) => ({
    mark: point(angle), center: point(angle + offset), offset,
  });
  return { bedtime: handle(a, -shift), wakeTime: handle(b, shift) };
}

export function dragTime(angle: number, offset: number) {
  return Math.round((angle - offset) / radiansPerMinute / 5) * 5;
}
