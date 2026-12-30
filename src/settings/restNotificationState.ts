import type { RestAlertsStatus, restAlertsNative } from "../workouts/workoutLog/restAlertsNative";

export type RestPreference = "alerts" | "sound";
export type PendingPreference = { setting: RestPreference; value: boolean };

export function restNotificationState(
  status: RestAlertsStatus | "loading" | "failed",
  pending: PendingPreference | null,
  controls: Pick<NonNullable<typeof restAlertsNative>, "setAlertsEnabled" | "setSoundEnabled">
) {
  if (typeof status === "string") return { state: status };
  // Older clients without an alerts switch always run alerts. A missing
  // value for a supported switch is an incomplete read, never a default.
  if ((controls.setAlertsEnabled && typeof status.alertsEnabled !== "boolean") ||
      (controls.setSoundEnabled && typeof status.soundEnabled !== "boolean")) {
    return { state: "failed" as const };
  }
  const alerts = pending?.setting === "alerts" ? pending.value : status.alertsEnabled ?? true;
  const sound = pending?.setting === "sound" ? pending.value : status.soundEnabled;
  return {
    state: "ready" as const,
    alerts,
    sound,
    needsPermission: alerts && !(status.notifications && status.exact),
  };
}
