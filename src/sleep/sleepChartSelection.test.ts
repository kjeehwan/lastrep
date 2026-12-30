import { sleepChartOffset } from "./sleepChartOffset";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("uses the chart night for the diary, weekly summary and sleep entry", () => {
  const source = readFileSync("src/sleep/SleepScreen.tsx", "utf8");
  expect(source).toContain("weeklySleepSummary(days, selected, data.target)");
  expect(source).toContain("sessions = counted.filter((entry) => entry.dateKey === selected");
  expect(source).toContain("selected={selected} anchor={chartAnchor} target={data.target} onSelect={chooseDate}");
  expect(source).toContain("setSelectedDate(date);");
  expect(source).toContain("<SleepEntryEditor uid={data.account.uid} selected={selected}");
  expect(source).not.toContain("setChartDate");
  expect(source.indexOf("<SleepHistoryChart")).toBeLessThan(source.indexOf("visibleSessions.length ?"));
  expect(source).not.toContain("maintainVisibleContentPosition");
  expect(source).not.toContain("scrollTo(");
  expect(source).not.toContain("requestAnimationFrame");
  expect(source).not.toContain("graphInView");
});

it("separates summary metadata rows and draws entry rules only between entries", () => {
  const source = readFileSync("src/sleep/SleepScreen.tsx", "utf8");
  expect(source).toContain('visibleSessions.map((entry, index)');
  expect(source).toContain('borderBottomWidth: index < visibleSessions.length - 1 ? 1 : 0');
  expect(source).toContain('{row.recordedAtMs != null ? <Text style={muted}>');
  expect(source).not.toContain('` / ${row.source === "health"');
});

it("hides excluded sessions without offering a restore list on the Sleep screen", () => {
  const source = readFileSync("src/sleep/SleepScreen.tsx", "utf8");
  expect(source).toContain("visibleSessions = sessions.filter((entry) => !entry.excluded && !entry.providerDeleted)");
  expect(source).toContain("{ready && visibleSessions.length ?");
  expect(source).not.toContain("View excluded entries");
  expect(source).not.toContain("Restore entry");
  expect(source).not.toContain("showExcluded");
  expect(source).toContain("This permanently deletes this entry");
});

it("bounds restored offsets even when an earlier night is selected", () => {
  // Seven visible dates, selected two days before the end, offset two days too far.
  expect(sleepChartOffset(14, 46, 322, 11, 414)).toBe(322);
  expect(sleepChartOffset(14, 46, 322, 11)).toBe(322);
  expect(sleepChartOffset(14, 46, 322, 11, 0)).toBe(230);
  expect(sleepChartOffset(14, 46, 322, 2, 322)).toBe(92);
});

it("preserves browsing and handles resized or fully visible history", () => {
  expect(sleepChartOffset(14, 46, 322, -1, 36)).toBe(36);
  expect(sleepChartOffset(14, 46, 322, -1, -12)).toBe(0);
  expect(sleepChartOffset(14, 100, 300, 13, 1200)).toBe(1100);
  expect(sleepChartOffset(14, 46, 644, 13, 100)).toBe(0);
});
