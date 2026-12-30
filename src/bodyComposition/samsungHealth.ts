import { applicationId } from "expo-application";
import { NativeModules, Platform } from "react-native";

type SamsungHealthBodyCompositionPayload = {
  weightKg?: number;
  bodyFatPercent?: number;
  muscleMassKg?: number;
  skeletalMuscleKg?: number;
  skeletalMuscleMassKg?: number;
  muscleMassFieldKg?: number;
  fatFreeMassKg?: number;
  recordedAtMs?: number;
  sourceAppId?: string | null;
  sourceDeviceId?: string | null;
  muscleFieldUsed?: string | null;
};

type SamsungHealthBodyCompositionModuleShape = {
  supportsSilentReads?: boolean;
  isAvailable(): Promise<boolean>;
  hasBodyCompositionPermission(): Promise<boolean>;
  requestBodyCompositionPermission(): Promise<boolean>;
  readLatestBodyComposition(): Promise<SamsungHealthBodyCompositionPayload | null>;
};

// The Play package has no Samsung partnership. Even Dev should exercise
// the shipping Health Connect flow unless a tester explicitly opts in.
const directTesting = typeof __DEV__ !== "undefined" && __DEV__ &&
  applicationId === "com.kjeehwan.lastrep.dev" &&
  process.env.EXPO_PUBLIC_TEST_SAMSUNG_HEALTH === "1";
const moduleRef = (directTesting ? NativeModules.SamsungHealthBodyComposition : undefined) as
  | SamsungHealthBodyCompositionModuleShape
  | undefined;

export const isSamsungHealthBodyCompositionSupported = (): boolean =>
  Platform.OS === "android" && !!moduleRef;

// Older native clients can launch a resolution activity even on permission probes.
export const supportsSilentSamsungReads = () => moduleRef?.supportsSilentReads === true;

export const isSamsungHealthBodyCompositionAvailable = async (): Promise<boolean> => {
  if (!isSamsungHealthBodyCompositionSupported()) return false;
  try {
    return await moduleRef!.isAvailable();
  } catch {
    return false;
  }
};

export const hasSamsungHealthBodyCompositionPermission = async (): Promise<boolean> => {
  if (!isSamsungHealthBodyCompositionSupported()) return false;
  return moduleRef!.hasBodyCompositionPermission();
};

export const requestSamsungHealthBodyCompositionPermission = async (): Promise<boolean> => {
  if (!isSamsungHealthBodyCompositionSupported()) return false;
  return moduleRef!.requestBodyCompositionPermission();
};

export const readLatestSamsungHealthBodyComposition = async (): Promise<SamsungHealthBodyCompositionPayload | null> => {
  if (!isSamsungHealthBodyCompositionSupported()) return null;
  return moduleRef!.readLatestBodyComposition();
};

export type { SamsungHealthBodyCompositionPayload };
