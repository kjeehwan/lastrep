import type { HealthConnectAvailability } from "../sleep/sleep";
import type { HealthSyncPreferences, HealthSyncType } from "./healthSyncConsent";

type HomeHealthAction = { label: string; hint: string };
export const healthCheckFailed: HomeHealthAction = {
  label: "Check health sync", hint: "Couldn't check access. Open Profile to retry.",
};

export function homeHealthAction(
  preferences: HealthSyncPreferences | null,
  grants?: Record<HealthSyncType, boolean>,
  availability?: HealthConnectAvailability,
): HomeHealthAction | null {
  if (!preferences) return { label: "Connect health data", hint: "Choose sleep, body composition or steps" };
  const enabled = (Object.keys(preferences) as HealthSyncType[]).filter(type => preferences[type]);
  if (!enabled.length) return null;
  if (!grants) return healthCheckFailed;
  const missing = enabled.filter(type => !grants[type]);
  if (!missing.length) return null;
  if (availability !== "available") return { label: "Set up Health Connect", hint: "Check availability on this device" };
  const label = { sleep: "Sleep", bodyComposition: "Body composition", steps: "Steps" };
  return {
    label: "Review health access",
    hint: missing.length === 1 ? label[missing[0]] + " permission needed" : "Some permissions are missing",
  };
}

export const HEALTH_APP_CONNECTION_HELP =
  "1. In Samsung Health, open More options → Settings → Health Connect. For other apps, look for Health Connect in their settings.\n\n" +
  "2. In Health Connect, open App permissions, choose the source app and allow it to write the data you want to share.\n\n" +
  "3. Return to Lastrep → Profile → Health sync. Turn on the matching switch. If permission is needed, tap Health Connect permissions and allow read access.\n\n" +
  "4. Return here and tap Sync now. Some apps share only new records or a limited set of measurements.";

export function healthSetupMessage(
  rows: { granted: boolean }[],
  reviewInSettings: boolean,
): string {
  if (!rows.length) return "Turn on a switch to choose what Lastrep can import from Health Connect on this device.";
  if (rows.every(row => row.granted)) return "Read access is on. Tap Sync now to check for new records.";
  if (reviewInSettings) return "Some permissions are off. Tap Health Connect permissions again to review them in Android settings.";
  return "Tap Health Connect permissions, allow read access, then return here to sync.";
}

export const missingHealthDataHelp =
  "Check that your health app can write this data to Health Connect, then tap Sync now.";

export function healthSyncHelp(showPermissions: boolean, availability: HealthConnectAvailability, appName = "Lastrep") {
  if (availability === "unsupported") return "Health sync requires Android.";
  if (availability === "provider_update_required" || availability === "unavailable") {
    return "Tap Set up Health Connect to install or update it, then return to Profile.";
  }
  const setup = showPermissions
    ? `Tap Health Connect permissions to review access. If Health Connect opens its main screen, choose App permissions, then ${appName}.`
    : "Turn on a switch and confirm Turn on sync. Then follow the permission instructions in Health sync.";
  return setup + "\n\nSteps shows today's count. Sleep can import the past 30 days. Body composition imports the latest measurements." +
    "\n\nTurning off a switch stops future imports and keeps your saved records.";
}
