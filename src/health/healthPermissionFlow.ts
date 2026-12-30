import type { Permission } from "react-native-health-connect";
import type { HealthSyncPreferences, HealthSyncType } from "./healthSyncConsent";

export const healthReadPermissions: Permission[] = [
  { accessType: "read", recordType: "SleepSession" },
  { accessType: "read", recordType: "Steps" },
  { accessType: "read", recordType: "Weight" },
  { accessType: "read", recordType: "BodyFat" },
  { accessType: "read", recordType: "LeanBodyMass" },
];

type PermissionClient = {
  getGrantedPermissions: () => Promise<unknown[]>;
  requestPermission: (permissions: Permission[]) => Promise<unknown[]>;
};

function syncType({ recordType }: Permission): HealthSyncType {
  if (recordType === "SleepSession") return "sleep";
  if (recordType === "Steps") return "steps";
  return "bodyComposition";
}

export function getEnabledHealthReadPermissions(preferences: HealthSyncPreferences): Permission[] {
  return healthReadPermissions.filter(permission => preferences[syncType(permission)]);
}

export function healthGrants(granted: unknown[], samsungBody = false): Record<HealthSyncType, boolean> {
  const missing = new Set(missingPermissions(granted, healthReadPermissions).map(syncType));
  return {
    sleep: !missing.has("sleep"),
    steps: !missing.has("steps"),
    bodyComposition: samsungBody || !missing.has("bodyComposition"),
  };
}

function missingPermissions(granted: unknown[], requested: Permission[]): Permission[] {
  return requested.filter((needed) => !granted.some((item) =>
    item != null && typeof item === "object" &&
    "accessType" in item && item.accessType === needed.accessType &&
    "recordType" in item && item.recordType === needed.recordType
  ));
}

/** Called only by an explicit permissions action, never by Sync now. */
export async function manageHealthReadPermissions(
  client: PermissionClient,
  openSettings: () => Promise<boolean | null>,
  requested: Permission[] = healthReadPermissions,
): Promise<"granted" | "incomplete" | "settings_opened" | "unavailable" | "canceled"> {
  const missing = missingPermissions(await client.getGrantedPermissions(), requested);
  if (!missing.length) {
    const opened = await openSettings();
    return opened === null ? "canceled" : opened ? "settings_opened" : "unavailable";
  }
  await client.requestPermission(missing);
  // Cancellation or repeated denial must leave the user in Lastrep. Settings
  // requires another explicit tap, including when Android suppresses a prompt.
  return missingPermissions(await client.getGrantedPermissions(), requested).length ? "incomplete" : "granted";
}
