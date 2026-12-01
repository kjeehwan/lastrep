import { beforeEach, expect, it, vi } from "vitest";
import { clearHealthSyncConsent, getHealthSyncPreferences, healthSyncOff, isHealthSyncEnabled, saveHealthSyncPreferences } from "./healthSyncConsent";
const stored = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({ default: {
  getItem: async (key: string) => stored.get(key) ?? null,
  setItem: async (key: string, value: string) => { stored.set(key, value); },
  removeItem: async (key: string) => { stored.delete(key); },
} }));
beforeEach(() => stored.clear());
it("does not silently extend existing health consent to steps", async () => {
  stored.set("healthSyncConsentAccepted:a", "true");
  expect(await getHealthSyncPreferences("a")).toEqual({ sleep: true, bodyComposition: true, steps: false });
  stored.set("healthStepsConsentAccepted:a", "true");
  expect(await isHealthSyncEnabled("a", "steps")).toBe(true);
});
it("keeps choices independent and scoped to the current account", async () => {
  expect(await getHealthSyncPreferences("a")).toBeNull();
  await saveHealthSyncPreferences("a", { ...healthSyncOff, steps: true });
  expect(await isHealthSyncEnabled("a", "steps")).toBe(true);
  expect(await isHealthSyncEnabled("a", "bodyComposition")).toBe(false);
  expect(await isHealthSyncEnabled("a", "sleep")).toBe(false);
  expect(await getHealthSyncPreferences("b")).toBeNull();
});
it("uses explicit choices over legacy consent and clears both on disconnect", async () => {
  stored.set("healthSyncConsentAccepted:a", "true");
  stored.set("healthStepsConsentAccepted:a", "true");
  await saveHealthSyncPreferences("a", healthSyncOff);
  expect(await getHealthSyncPreferences("a")).toEqual(healthSyncOff);
  await clearHealthSyncConsent("a");
  expect(await getHealthSyncPreferences("a")).toBeNull();
  expect(stored.size).toBe(0);
});
