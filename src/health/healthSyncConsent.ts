import AsyncStorage from "@react-native-async-storage/async-storage";

export const healthSyncLabels = {
  sleep: "Sleep",
  bodyComposition: "Body composition",
  steps: "Steps",
} as const;

export type HealthSyncType = keyof typeof healthSyncLabels;
export type HealthSyncPreferences = Record<HealthSyncType, boolean>;

export const healthSyncOff: Readonly<HealthSyncPreferences> = { sleep: false, bodyComposition: false, steps: false };

const preferencesKey = (uid: string) => `healthSyncPreferences:${uid}`;
const legacyHealthKey = (uid: string) => `healthSyncConsentAccepted:${uid}`;
const legacyStepsKey = (uid: string) => `healthStepsConsentAccepted:${uid}`;

// A null value means this account has yet to accept the disclosure on this device.
export async function getHealthSyncPreferences(uid: string): Promise<HealthSyncPreferences | null> {
  const stored = await AsyncStorage.getItem(preferencesKey(uid));
  if (stored !== null) {
    const value: Partial<HealthSyncPreferences> | null = JSON.parse(stored);
    return value && {
      sleep: value.sleep === true,
      bodyComposition: value.bodyComposition === true,
      steps: value.steps === true,
    };
  }
  if (await AsyncStorage.getItem(legacyHealthKey(uid)) !== "true") return null;
  return { sleep: true, bodyComposition: true, steps: await AsyncStorage.getItem(legacyStepsKey(uid)) === "true" };
}

export async function isHealthSyncEnabled(uid: string, type: HealthSyncType): Promise<boolean> {
  return (await getHealthSyncPreferences(uid))?.[type] === true;
}

export async function saveHealthSyncPreferences(uid: string, preferences: HealthSyncPreferences): Promise<void> {
  await AsyncStorage.setItem(preferencesKey(uid), JSON.stringify(preferences));
}

export async function clearHealthSyncConsent(uid: string): Promise<void> {
  // Remove the legacy opt-in before dropping overrides, so a disconnected account
  // cannot fall back to enabled imports.
  await AsyncStorage.removeItem(legacyHealthKey(uid));
  await AsyncStorage.removeItem(legacyStepsKey(uid));
  await AsyncStorage.removeItem(preferencesKey(uid));
}
