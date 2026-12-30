/** Keep explicit zeros and ignore empty dates in both Home and the diary. */
export function recordedAverage(points: readonly { value: number | null; missing?: boolean }[]) {
  let sum = 0;
  let recordedDays = 0;
  for (const { value, missing } of points) {
    if (missing || value == null || !Number.isFinite(value)) continue;
    sum += value;
    recordedDays++;
  }
  return { average: recordedDays ? sum / recordedDays : null, recordedDays };
}
