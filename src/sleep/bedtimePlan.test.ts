import { expect, it } from "vitest";
import { bedtimePlan, bedtimeTimeline, windDownOptions } from "./bedtimePlan";

it("plans a bedtime relative to the selected wake time", () => {
  expect(bedtimePlan("07:00", 8)).toEqual({ time: "23:00", previousDay: true });
  expect(bedtimePlan("08:00", 8)).toEqual({ time: "00:00", previousDay: false });
  expect(bedtimePlan("08:00", 7.5)).toEqual({ time: "00:30", previousDay: false });
  expect(bedtimePlan("07:00", 24)).toEqual({ time: "07:00", previousDay: true });
  expect(bedtimePlan("24:00", 8)).toBeNull();
  expect(bedtimePlan("07:00", 0)).toBeNull();
});

it("shows midnight transitions relative to the wind-down time", () => {
  expect(bedtimeTimeline("07:00", 8, 30)).toEqual([
    { label: "Wind down", time: "22:30", day: 0 },
    { label: "Bedtime", time: "23:00", day: 0 },
    { label: "Wake up", time: "07:00", day: 1 },
  ]);
  expect(bedtimeTimeline("08:00", 8, 15)?.map(row => row.day)).toEqual([0, 1, 1]);
  expect(bedtimeTimeline("00:15", 24, 30)?.map(row => row.day)).toEqual([0, 1, 2]);
  expect(bedtimeTimeline("16:30", 7.5, 60)?.map(row => row.day)).toEqual([0, 0, 0]);
});

it("changes only the reminder time and rejects incomplete input", () => {
  expect(windDownOptions.map(lead => bedtimeTimeline("07:00", 7.5, lead)?.[0].time))
    .toEqual(["23:15", "23:00", "22:45", "22:30"]);
  expect(bedtimeTimeline("07:", 7, 30)).toBeNull();
  expect(bedtimeTimeline("07:00", NaN, 30)).toBeNull();
});
