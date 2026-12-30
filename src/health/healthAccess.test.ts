import { afterEach, expect, it, vi } from "vitest";
import { readHealthAccess } from "./healthAccess";
import { healthGrants, healthReadPermissions } from "./healthPermissionFlow";
import { healthCheckFailed, healthSetupMessage, homeHealthAction } from "./healthSyncHelp";

const hc = vi.hoisted(() => ({
  getGrantedPermissions: vi.fn(),
  initialize: vi.fn(async () => true),
  availability: vi.fn(async () => "available"),
}));
vi.mock("react-native-health-connect", () => hc);
vi.mock("../sleep/sleep", () => ({ getHealthConnectAvailability: hc.availability }));
vi.mock("../bodyComposition/samsungHealth", () => ({ supportsSilentSamsungReads: () => false }));
afterEach(() => vi.clearAllMocks());

const off = { sleep: false, steps: false, bodyComposition: false };
const all = { sleep: true, steps: true, bodyComposition: true };

it("separates first use, intentionally disabled sync and a failed check", () => {
  expect(homeHealthAction(null)?.label).toBe("Connect health data");
  expect(homeHealthAction(off)).toBeNull();
  expect(homeHealthAction(all)).toEqual(healthCheckFailed);
  expect(homeHealthAction(all, all, "available")).toBeNull();
});

it.each(["sleep", "steps", "bodyComposition"] as const)("only flags enabled %s access", type => {
  const grants = { ...all, [type]: false };
  expect(homeHealthAction(grants, grants, "available")).toBeNull();
  const action = homeHealthAction(all, grants, "available");
  expect(action?.hint).toBe(({ sleep: "Sleep", steps: "Steps", bodyComposition: "Body composition" })[type] + " permission needed");
});

it("requires all three body read grants, ignoring write-only and unrelated permissions", () => {
  for (const type of ["Weight", "LeanBodyMass", "BodyFat"]) {
    const granted = healthReadPermissions.map(p => p.recordType === type ? { ...p, accessType: "write" } : p);
    expect(healthGrants(granted)).toEqual({ ...all, bodyComposition: false });
    expect(healthGrants(granted, true)).toEqual(all);
  }
});

it("uses one device permission query without requesting access or reading records", async () => {
  hc.getGrantedPermissions.mockResolvedValueOnce(healthReadPermissions);
  expect(await readHealthAccess()).toEqual({ availability: "available", grants: all, samsung: false });
  expect(hc.getGrantedPermissions).toHaveBeenCalledTimes(1);
});

it("distinguishes provider setup, failed checks and missing permissions", async () => {
  hc.availability.mockResolvedValueOnce("provider_update_required");
  const setup = await readHealthAccess();
  expect(homeHealthAction(all, setup.grants, setup.availability)?.label).toBe("Set up Health Connect");
  expect(hc.initialize).not.toHaveBeenCalled();
  hc.initialize.mockResolvedValueOnce(false);
  await expect(readHealthAccess()).rejects.toThrow();
  hc.getGrantedPermissions.mockRejectedValueOnce(new Error("interrupted"));
  await expect(readHealthAccess()).rejects.toThrow("interrupted");
});

it("names the available next action for setup, partial grants, cancellation and return", () => {
  const partial = [{ granted: true }, { granted: false }];
  expect(healthSetupMessage([], false)).toContain("switch");
  expect(healthSetupMessage(partial, false)).toContain("Health Connect permissions");
  expect(healthSetupMessage(partial, true)).toContain("Android settings");
  expect(healthSetupMessage(partial, true)).toContain("Tap Health Connect permissions again");
  expect(healthSetupMessage([{ granted: true }], true)).toContain("Sync now");
});
