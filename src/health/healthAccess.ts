import { hasSamsungHealthBodyCompositionPermission, supportsSilentSamsungReads } from "../bodyComposition/samsungHealth";
import { getHealthConnectAvailability } from "../sleep/sleep";
import { healthGrants } from "./healthPermissionFlow";

// A device snapshot describes permission only. It cannot establish whether
// another app has written records or an account has ever imported them.
export async function readHealthAccess() {
  const availability = await getHealthConnectAvailability();
  const samsung = supportsSilentSamsungReads() &&
    await hasSamsungHealthBodyCompositionPermission().catch(() => false);
  if (availability !== "available") return { availability, grants: healthGrants([], samsung), samsung };
  const client = await import("react-native-health-connect");
  if (!await client.initialize()) throw new Error("Health Connect could not start");
  return { availability, grants: healthGrants(await client.getGrantedPermissions(), samsung), samsung };
}

export type HealthAccess = Awaited<ReturnType<typeof readHealthAccess>>;
