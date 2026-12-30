import { NativeModules, PermissionsAndroid, Platform } from "react-native";
import type { WindDownLead } from "./bedtimePlan";

export type ReminderState = { wake: string; lead: WindDownLead; enabled: boolean; allowed: boolean; exact?: boolean };
type BedtimeNative = {
  setOwner(uid: string): Promise<void>;
  setTarget(uid: string, minutes: number): Promise<void>;
  read(uid: string): Promise<ReminderState>;
  save(uid: string, wake: string, minutes: number, lead: WindDownLead, enabled: boolean): Promise<void>;
};
export const bedtimeReminder: BedtimeNative | undefined =
  Platform.OS === "android" ? NativeModules.BedtimeReminder : undefined;

export async function allowBedtimeNotifications() {
  if (Platform.OS !== "android") return false;
  if (Platform.Version < 33) return true;
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (await PermissionsAndroid.check(permission)) return true;
  return await PermissionsAndroid.request(permission) === PermissionsAndroid.RESULTS.GRANTED;
}
