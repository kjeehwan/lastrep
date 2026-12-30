import { afterEach, expect, it, vi } from "vitest";
import { healthSyncHelp } from "../health/healthSyncHelp";
import { clearProfileLeaveGuard, leaveProfileForTab, setProfileLeaveGuard } from "./leaveGuard";
import { cancelProfileSection, profileMetricError } from "./profileNotebookDraft";

afterEach(clearProfileLeaveGuard);

it("keeps Profile open on failure and leaves once after retry", async () => {
  const navigateToTab = vi.fn();
  const save = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const guard = { hasUnsavedChanges: true, navigateToTab, save };
  setProfileLeaveGuard(guard);
  await leaveProfileForTab(guard, "sleep/index", "save");
  expect(navigateToTab).not.toHaveBeenCalled();
  await leaveProfileForTab(guard, "sleep/index", "save");
  expect(navigateToTab).toHaveBeenCalledExactlyOnceWith("sleep/index");
});

it("discards before leaving and ignores a stale dialog", async () => {
  const calls: string[] = [];
  const guard = {
    hasUnsavedChanges: true,
    navigateToTab: (name: string) => calls.push(name),
    discard: () => calls.push("discard"),
  };
  setProfileLeaveGuard(guard);
  await leaveProfileForTab(guard, "nutrition", "discard");
  clearProfileLeaveGuard();
  await leaveProfileForTab(guard, "home", "discard");
  expect(calls).toEqual(["discard", "nutrition"]);
});

it("cancels calculator weight and target edits without touching unrelated values", () => {
  const before = JSON.stringify({ bodyWeight: "", maintainCalories: "2400" });
  const current = JSON.stringify({ bodyWeight: "80", maintainCalories: "2711", sleepTargetHours: "8" });
  expect(JSON.parse(cancelProfileSection(current, before, "tdee"))).toEqual({
    bodyWeight: "", maintainCalories: "2400", sleepTargetHours: "8",
  });
});

it("locates invalid measurements and respects calculator units", () => {
  expect(profileMetricError("body", '{"bodyFatPercent":"101"}')?.label).toBe("Body fat");
  expect(profileMetricError("tdee", '{"bodyWeight":"600","weightUnit":"kg"}')?.label).toBe("Weight");
  expect(profileMetricError("tdee", '{"bodyWeight":"600","weightUnit":"lbs"}')).toBeNull();
});

it("only names available Health Connect actions", () => {
  expect(healthSyncHelp(false, "available")).not.toContain("Health Connect permissions");
  expect(healthSyncHelp(true, "available")).toContain("Health Connect permissions");
  expect(healthSyncHelp(false, "unavailable")).toContain("Set up Health Connect");
  expect(healthSyncHelp(true, "unsupported")).toContain("Android");
});
