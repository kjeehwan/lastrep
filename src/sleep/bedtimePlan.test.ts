import { expect, it } from "vitest";
import { bedtimePlan } from "./bedtimePlan";

it("plans a bedtime relative to the selected wake time", () => {
  expect(bedtimePlan("07:00", 8)).toEqual({ time: "23:00", previousDay: true });
  expect(bedtimePlan("08:00", 8)).toEqual({ time: "00:00", previousDay: false });
  expect(bedtimePlan("08:00", 7.5)).toEqual({ time: "00:30", previousDay: false });
  expect(bedtimePlan("07:00", 24)).toEqual({ time: "07:00", previousDay: true });
  expect(bedtimePlan("24:00", 8)).toBeNull();
  expect(bedtimePlan("07:00", 0)).toBeNull();
});
