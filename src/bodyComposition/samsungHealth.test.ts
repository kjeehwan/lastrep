import { afterEach, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({
  packageName: "com.kjeehwan.lastrep",
  lookup: vi.fn(() => ({
    supportsSilentReads: true,
    isAvailable: async () => true,
    hasBodyCompositionPermission: async () => true,
    requestBodyCompositionPermission: async () => true,
    readLatestBodyComposition: async () => ({ weightKg: 75 }),
  })),
}));
vi.mock("expo-application", () => ({ get applicationId() { return native.packageName; } }));
vi.mock("react-native", () => ({
  Platform: { OS: "android" },
  NativeModules: { get SamsungHealthBodyComposition() { return native.lookup(); } },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.resetModules();
});

it.each([
  [false, "com.kjeehwan.lastrep", "1", false],
  [true, "com.kjeehwan.lastrep", "1", false],
  [false, "com.kjeehwan.lastrep.dev", "1", false],
  [true, "com.kjeehwan.lastrep.dev", "", false],
  [true, "com.kjeehwan.lastrep.dev", "1", true],
] as const)("limits direct Samsung access to opted-in Dev (%s %s %s)", async (debug, name, flag, enabled) => {
  native.packageName = name;
  vi.stubGlobal("__DEV__", debug);
  vi.stubEnv("EXPO_PUBLIC_TEST_SAMSUNG_HEALTH", flag);
  const sdk = await import("./samsungHealth");
  expect(sdk.supportsSilentSamsungReads()).toBe(enabled);
  expect(await sdk.isSamsungHealthBodyCompositionAvailable()).toBe(enabled);
  expect(await sdk.hasSamsungHealthBodyCompositionPermission()).toBe(enabled);
  expect(await sdk.requestSamsungHealthBodyCompositionPermission()).toBe(enabled);
  expect(await sdk.readLatestSamsungHealthBodyComposition()).toEqual(enabled ? { weightKg: 75 } : null);
  if (!enabled) expect(native.lookup).not.toHaveBeenCalled();
});
