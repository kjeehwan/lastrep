/** Keep a full selected day in view without scrolling past the last date. */
export function sleepChartOffset(
  count: number, cell: number, viewport: number, selectedIndex: number, previous?: number,
) {
  const end = Math.max(0, count * cell - viewport);
  const current = Math.max(0, Math.min(previous ?? end, end));
  if (selectedIndex < 0 || selectedIndex >= count) return current;
  const left = selectedIndex * cell;
  return Math.min(end, left, Math.max(current, left + cell - viewport));
}
