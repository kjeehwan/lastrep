import { expect, it } from "vitest";
import { restNotificationState } from "./restNotificationState";

const controls = { setAlertsEnabled: async () => {}, setSoundEnabled: async () => {} };
const permissions = { notifications: true, exact: false };
const saved = { ...permissions, alertsEnabled: true, soundEnabled: false };

it("leaves switches and permission prompts absent while loading or after a failed read", () => {
  for (const state of ["loading", "failed"] as const) {
    expect(restNotificationState(state, null, controls)).toEqual({ state });
  }
  expect(restNotificationState(permissions, null, controls)).toEqual({ state: "failed" });
  expect(restNotificationState({ ...permissions, alertsEnabled: false }, null, controls)).toEqual({ state: "failed" });
  expect(restNotificationState(saved, null, controls)).toEqual({
    state: "ready", alerts: true, sound: false, needsPermission: true,
  });
});

it("previews the pending choice and restores the confirmed values on save failure", () => {
  expect(restNotificationState(saved, { setting: "alerts", value: false }, controls))
    .toMatchObject({ alerts: false, sound: false, needsPermission: false });
  expect(restNotificationState(saved, { setting: "sound", value: true }, controls))
    .toMatchObject({ alerts: true, sound: true });
  expect(restNotificationState(saved, null, controls)).toMatchObject({ alerts: true, sound: false });
});

it("distinguishes an older sound-only client from an incomplete modern response", () => {
  const legacy = { setSoundEnabled: controls.setSoundEnabled };
  expect(restNotificationState({ ...permissions, soundEnabled: false }, null, legacy))
    .toMatchObject({ state: "ready", sound: false, needsPermission: true });
  expect(restNotificationState({ ...saved, exact: true }, null, controls))
    .toMatchObject({ needsPermission: false });
});
