import { BODY_COMPOSITION_HISTORY_LIMIT, compareHistoryEntries, normalizeBodyCompositionHistory } from "./normalizeBodyCompositionHistory";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, getDoc, runTransaction, Timestamp } from "firebase/firestore";
import { deleteMeasurementHistory, editMeasurementHistory, snapshotAfterMeasurementDeletion } from "./measurementEditing";
import type { Permission } from "react-native-health-connect";
import { auth, db } from "../config/firebaseConfig";
import { isHealthSyncEnabled } from "../health/healthSyncConsent";
import {
  BODY_COMPOSITION_FIELDS,
  BODY_COMPOSITION_SOURCES,
  USER_BODY_COMPOSITION_FIELD,
  USERS_COLLECTION,
  type BodyCompositionHistoryEntry,
  type BodyCompositionMetricSnapshot,
  type BodyCompositionProfile,
  type BodyCompositionSource,
} from "../contracts";
import {
  getHealthConnectAvailability,
  openHealthConnectAppPermissionsScreen,
  openHealthConnectDataManagementScreen,
} from "../sleep/sleep";
import {
  hasSamsungHealthBodyCompositionPermission as hasSamsungHealthPermissionNative,
  isSamsungHealthBodyCompositionAvailable,
  readLatestSamsungHealthBodyComposition,
  supportsSilentSamsungReads,
  requestSamsungHealthBodyCompositionPermission as requestSamsungHealthPermissionNative,
} from "./samsungHealth";

type HealthConnectModule = typeof import("react-native-health-connect");

export type BodyCompositionSyncResult =
  | { status: "success"; syncedAt: Timestamp }
  | { status: "permission_denied" }
  | { status: "no_data" }
  | { status: "unchanged" }
  | { status: "provider_update_required" }
  | { status: "unavailable" }
  | { status: "unsupported" }
  | { status: "error"; message: string };
export type AutoBodyCompositionSyncResult = "synced" | "skipped" | "failed";

type BodyCompositionInput = {
  weightKg?: number | null;
  bodyFatPercent?: number | null;
  leanBodyMassKg?: number | null;
  skeletalMuscleMassKg?: number | null;
};

type BodyCompositionMetricKey =
  | "weightKg"
  | "bodyFatPercent"
  | "leanBodyMassKg"
  | "skeletalMuscleMassKg"
  | "legacyMuscleMassKg";

const loadHealthConnect = async (): Promise<HealthConnectModule> =>
  import("react-native-health-connect");

const bodyCompositionReadPermissions: Permission[] = [
  { accessType: "read", recordType: "Weight" },
  { accessType: "read", recordType: "BodyFat" },
  { accessType: "read", recordType: "LeanBodyMass" },
];

// Keep roughly a year of daily weight entries without crowding out sparse body-fat scans.
const HISTORY_LIMIT = BODY_COMPOSITION_HISTORY_LIMIT;
const BODY_COMPOSITION_SCHEMA_VERSION = 2;

const getErrorMessage = (error: unknown): string =>
  (error as { message?: string })?.message?.trim() || "";

export const getSamsungHealthAccessIssueMessage = (error: unknown): string | null => {
  const message = getErrorMessage(error);
  if (!message) return null;
  if (message.includes("Could not get policy") || message.includes("AuthorizationException: 2003")) {
    return "Samsung Health direct access is unavailable. You can share measurements through Health Connect instead.";
  }
  return "Couldn't access Samsung Health. Try again, or share measurements through Health Connect instead.";
};

const normalizeNullableNumber = (value: unknown, max?: number, preservePrecision = false): number | null => {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < 0) return null;
  if (typeof max === "number" && value > max) return null;
  return preservePrecision ? value : Math.round(value * 10) / 10;
};

const normalizeTimestamp = (value: unknown): Timestamp | null =>
  value instanceof Timestamp ? value : null;

const normalizeSource = (value: unknown): BodyCompositionSource | null =>
  BODY_COMPOSITION_SOURCES.includes(value as BodyCompositionSource)
    ? (value as BodyCompositionSource)
    : null;

const normalizeString = (value: unknown): string | null =>
  typeof value === "string" && value.trim().length > 0 ? value.trim() : null;

const normalizeMetricSnapshot = (
  value: unknown,
  fallbackSource: BodyCompositionSource | null = null,
  legacyMetricKind: "skeletal" | "unknown" = "unknown"
): BodyCompositionMetricSnapshot => {
  const row = (value ?? {}) as Record<string, unknown>;
  const legacyMuscleMassKg = normalizeNullableNumber(row.muscleMassKg, 500);
  return {
    weightKg: normalizeNullableNumber(row.weightKg, 500, true),
    bodyFatPercent: normalizeNullableNumber(row.bodyFatPercent, 100),
    leanBodyMassKg: normalizeNullableNumber(row.leanBodyMassKg, 500),
    skeletalMuscleMassKg:
      normalizeNullableNumber(row.skeletalMuscleMassKg, 500) ??
      (legacyMetricKind === "skeletal" ? legacyMuscleMassKg : null),
    legacyMuscleMassKg:
      normalizeNullableNumber(row.legacyMuscleMassKg, 500) ??
      (legacyMetricKind === "unknown" ? legacyMuscleMassKg : null),
    recordedAt: normalizeTimestamp(row.recordedAt),
    source: normalizeSource(row.source) ?? fallbackSource,
    originLabel: normalizeString(row.originLabel),
  };
};

const inferOriginLabel = (originAppPackage: string | null): string | null => {
  if (!originAppPackage) return null;
  if (originAppPackage.toLowerCase().includes("inbody")) return "InBody";
  if (originAppPackage.includes("shealth")) return "Samsung Health / Galaxy Watch";
  if (originAppPackage.includes("google.android.apps.fitness")) return "Google Fit";
  return "Health Connect";
};

const resolveLatestMetricSnapshot = (
  profile: BodyCompositionProfile
): BodyCompositionMetricSnapshot => {
  const resolveFromSnapshots = (key: BodyCompositionMetricKey) => {
    const candidates = [profile.manual, profile.synced]
      .filter(
        (snapshot): snapshot is BodyCompositionMetricSnapshot =>
          typeof snapshot[key] === "number" && snapshot.recordedAt instanceof Timestamp
      )
      .sort((a, b) => {
        const timeDiff = b.recordedAt!.toMillis() - a.recordedAt!.toMillis();
        if (timeDiff !== 0) return timeDiff;
        if (a.source === b.source) return 0;
        return a.source === "manual" ? -1 : 1;
      });
    const latest = candidates[0];
    if (!latest) {
      return {
        value: null,
        recordedAt: null,
        source: null,
        originLabel: null,
      };
    }
    return {
      value: latest[key],
      recordedAt: latest.recordedAt,
      source: latest.source,
      originLabel: latest.originLabel,
    };
  };

  const effectiveSourceFor = (key: BodyCompositionMetricKey) => {
    const latestHistoryEntry = profile.history.find((entry) => typeof entry[key] === "number");
    if (latestHistoryEntry) {
      return {
        value: latestHistoryEntry[key],
        recordedAt: latestHistoryEntry.recordedAt,
        source: latestHistoryEntry.source,
        originLabel: latestHistoryEntry.originLabel,
      };
    }
    return resolveFromSnapshots(key);
  };

  const weight = effectiveSourceFor("weightKg");
  const bodyFat = effectiveSourceFor("bodyFatPercent");
  const leanBodyMass = effectiveSourceFor("leanBodyMassKg");
  const skeletalMuscleMass = effectiveSourceFor("skeletalMuscleMassKg");
  const legacyMuscleMass = effectiveSourceFor("legacyMuscleMassKg");
  const latestMetric =
    [weight, bodyFat, leanBodyMass, skeletalMuscleMass, legacyMuscleMass]
      .filter(
        (
          value
        ): value is {
          value: number | null;
          recordedAt: Timestamp;
          source: BodyCompositionSource | null;
          originLabel: string | null;
        } => value.recordedAt instanceof Timestamp
      )
      .sort((a, b) => b.recordedAt.toMillis() - a.recordedAt.toMillis())[0] ?? null;

  return {
    weightKg: weight.value,
    bodyFatPercent: bodyFat.value,
    leanBodyMassKg: leanBodyMass.value,
    skeletalMuscleMassKg: skeletalMuscleMass.value,
    legacyMuscleMassKg: legacyMuscleMass.value,
    recordedAt: latestMetric?.recordedAt ?? null,
    source: latestMetric?.source ?? null,
    originLabel: latestMetric?.originLabel ?? null,
  };
};

const pushHistoryEntry = (
  history: BodyCompositionHistoryEntry[],
  entry: BodyCompositionHistoryEntry
): BodyCompositionHistoryEntry[] =>
  [
    entry,
    ...history.filter((candidate) => {
      if (candidate.source !== entry.source) return true;
      if (candidate.recordedAt?.toMillis() !== entry.recordedAt?.toMillis()) return true;
      return (
        candidate.weightKg !== entry.weightKg ||
        candidate.bodyFatPercent !== entry.bodyFatPercent ||
        candidate.leanBodyMassKg !== entry.leanBodyMassKg ||
        candidate.skeletalMuscleMassKg !== entry.skeletalMuscleMassKg ||
        candidate.legacyMuscleMassKg !== entry.legacyMuscleMassKg
      );
    }),
  ]
    .sort(compareHistoryEntries)
    .slice(0, HISTORY_LIMIT);

export const buildBodyCompositionProfile = (
  manual: BodyCompositionMetricSnapshot,
  synced: BodyCompositionMetricSnapshot,
  history: BodyCompositionHistoryEntry[],
  lastSyncedAt: Timestamp | null,
  originAppPackage: string | null,
  originLabel: string | null,
  schemaVersion = BODY_COMPOSITION_SCHEMA_VERSION,
  importFingerprint: string | null = null
): BodyCompositionProfile => ({
  schemaVersion,
  manual,
  synced,
  history,
  lastSyncedAt,
  originAppPackage,
  originLabel,
  importFingerprint,
});

export const getBodyCompositionProfile = async (
  uid: string
): Promise<BodyCompositionProfile> => {
  const snapshot = await getDoc(doc(db, USERS_COLLECTION, uid));
  return bodyCompositionProfileFromData(snapshot.data()?.[USER_BODY_COMPOSITION_FIELD]);
};

export const bodyCompositionProfileFromData = (data: Record<string, unknown> | undefined): BodyCompositionProfile => {
  return buildBodyCompositionProfile(
    normalizeMetricSnapshot(data?.[BODY_COMPOSITION_FIELDS.manual], "manual", "skeletal"),
    normalizeMetricSnapshot(data?.[BODY_COMPOSITION_FIELDS.synced], "health", "unknown"),
    normalizeBodyCompositionHistory(data?.[BODY_COMPOSITION_FIELDS.history]),
    normalizeTimestamp(data?.[BODY_COMPOSITION_FIELDS.lastSyncedAt]),
    normalizeString(data?.[BODY_COMPOSITION_FIELDS.originAppPackage]),
    normalizeString(data?.[BODY_COMPOSITION_FIELDS.originLabel]),
    typeof data?.[BODY_COMPOSITION_FIELDS.schemaVersion] === "number"
      ? Number(data[BODY_COMPOSITION_FIELDS.schemaVersion])
      : 1,
    normalizeString(data?.[BODY_COMPOSITION_FIELDS.importFingerprint])
  );
};

export const getEffectiveBodyCompositionSnapshot = (
  profile: BodyCompositionProfile
): BodyCompositionMetricSnapshot => resolveLatestMetricSnapshot(profile);

export const saveManualBodyCompositionEntry = async (
  uid: string,
  input: BodyCompositionInput,
  now = new Date()
): Promise<void> => {
  await runTransaction(db, async (transaction) => {
    const ref = doc(db, USERS_COLLECTION, uid);
    const profile = bodyCompositionProfileFromData((await transaction.get(ref)).data()?.[USER_BODY_COMPOSITION_FIELD]);
    const recordedAt = Timestamp.fromDate(now);
    const hasWeight = Object.prototype.hasOwnProperty.call(input, "weightKg");
    const hasBodyFat = Object.prototype.hasOwnProperty.call(input, "bodyFatPercent");
    const hasLeanBodyMass = Object.prototype.hasOwnProperty.call(input, "leanBodyMassKg");
    const hasSkeletalMuscle = Object.prototype.hasOwnProperty.call(input, "skeletalMuscleMassKg");
    const nextManual: BodyCompositionMetricSnapshot = {
      weightKg: hasWeight ? normalizeNullableNumber(input.weightKg, 500, true) : profile.manual.weightKg,
      bodyFatPercent: hasBodyFat
        ? normalizeNullableNumber(input.bodyFatPercent, 100)
        : profile.manual.bodyFatPercent,
      leanBodyMassKg: hasLeanBodyMass ? normalizeNullableNumber(input.leanBodyMassKg, 500) : profile.manual.leanBodyMassKg,
      skeletalMuscleMassKg: hasSkeletalMuscle
        ? normalizeNullableNumber(input.skeletalMuscleMassKg, 500)
        : profile.manual.skeletalMuscleMassKg,
      legacyMuscleMassKg: profile.manual.legacyMuscleMassKg,
      recordedAt,
      source: "manual",
      originLabel: null,
    };
    const historyEntry: BodyCompositionHistoryEntry = {
      recordedAt,
      source: "manual",
      originLabel: null,
      weightKg: hasWeight ? nextManual.weightKg : null,
      bodyFatPercent: hasBodyFat ? nextManual.bodyFatPercent : null,
      leanBodyMassKg: hasLeanBodyMass ? nextManual.leanBodyMassKg : null,
      skeletalMuscleMassKg: hasSkeletalMuscle ? nextManual.skeletalMuscleMassKg : null,
      legacyMuscleMassKg: null,
    };

    transaction.set(
      ref,
      {
        [USER_BODY_COMPOSITION_FIELD]: {
          [BODY_COMPOSITION_FIELDS.schemaVersion]: BODY_COMPOSITION_SCHEMA_VERSION,
          [BODY_COMPOSITION_FIELDS.manual]: nextManual,
          [BODY_COMPOSITION_FIELDS.history]: pushHistoryEntry(profile.history, historyEntry),
        },
      },
      { merge: true }
    );
  });
};

export const editBodyCompositionEntry = async (uid: string, original: BodyCompositionHistoryEntry, changes: Record<string, number>) => {
  await runTransaction(db, async (transaction) => {
    const ref = doc(db, USERS_COLLECTION, uid);
    const data = (await transaction.get(ref)).data()?.[USER_BODY_COMPOSITION_FIELD] || {};
    const history = editMeasurementHistory(normalizeBodyCompositionHistory(data.history), original, changes);
    const patch: Record<string, unknown> = { history: history.slice(0, HISTORY_LIMIT) };
    if (original.source === "manual" && data.manual?.recordedAt?.toMillis() === original.recordedAt?.toMillis()) patch.manual = { ...data.manual, ...changes };
    transaction.set(ref, { [USER_BODY_COMPOSITION_FIELD]: patch }, { merge: true });
  });
};

export const deleteBodyCompositionEntry = async (uid: string, original: BodyCompositionHistoryEntry) => {
  await runTransaction(db, async (transaction) => {
    const ref = doc(db, USERS_COLLECTION, uid);
    const data = (await transaction.get(ref)).data()?.[USER_BODY_COMPOSITION_FIELD] || {};
    const history = deleteMeasurementHistory(normalizeBodyCompositionHistory(data.history), original);
    const snapshotKey = original.source === "manual" ? "manual" : "synced";
    // Prevent fallback snapshots from making a deleted metric reappear.
    const snapshot = snapshotAfterMeasurementDeletion(data[snapshotKey] || {}, history, original);
    transaction.set(ref, { [USER_BODY_COMPOSITION_FIELD]: { history, [snapshotKey]: snapshot } }, { merge: true });
  });
};

export const hasHealthBodyCompositionPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  const availability = await getHealthConnectAvailability();
  if (availability !== "available") return false;
  const healthConnect = await loadHealthConnect();
  await healthConnect.initialize();
  const granted = await healthConnect.getGrantedPermissions();
  return bodyCompositionReadPermissions.every((permission) =>
    granted.some(
      (item) =>
        item.accessType === permission.accessType &&
        item.recordType === permission.recordType
    )
  );
};

export const requestHealthBodyCompositionPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  const availability = await getHealthConnectAvailability();
  if (availability !== "available") return false;
  const healthConnect = await loadHealthConnect();
  await healthConnect.initialize();
  const granted = await healthConnect.requestPermission(bodyCompositionReadPermissions);
  return bodyCompositionReadPermissions.every((permission) =>
    granted.some(
      (item) =>
        item.accessType === permission.accessType &&
        item.recordType === permission.recordType
    )
  );
};

export const hasSamsungHealthBodyCompositionPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  const available = await isSamsungHealthBodyCompositionAvailable();
  if (!available) return false;
  return hasSamsungHealthPermissionNative();
};

export const requestSamsungHealthBodyCompositionPermission = async (): Promise<boolean> => {
  if (Platform.OS !== "android") return false;
  const available = await isSamsungHealthBodyCompositionAvailable();
  if (!available) return false;
  return requestSamsungHealthPermissionNative();
};

type HealthMetricResult = {
  value: number | null;
  recordedAtMs: number | null;
  originAppPackage: string | null;
};

const readLatestMetric = async (
  healthConnect: HealthConnectModule,
  recordType: "Weight" | "BodyFat" | "LeanBodyMass",
  getValue: (record: Record<string, unknown>) => number | null
): Promise<HealthMetricResult> => {
  const end = new Date();
  const start = new Date(end);
  start.setFullYear(start.getFullYear() - 1);
  const result = await healthConnect.readRecords(recordType, {
    timeRangeFilter: {
      operator: "between",
      startTime: start.toISOString(),
      endTime: end.toISOString(),
    },
    ascendingOrder: false,
    pageSize: 1,
  });
  const record = result.records[0] as Record<string, unknown> | undefined;
  if (!record) {
    return { value: null, recordedAtMs: null, originAppPackage: null };
  }
  const timeMs = new Date(String(record.time ?? record.endTime ?? record.startTime ?? "")).getTime();
  const metadata = record.metadata as { dataOrigin?: string } | undefined;
  return {
    value: getValue(record),
    recordedAtMs: Number.isFinite(timeMs) ? timeMs : null,
    originAppPackage: normalizeString(metadata?.dataOrigin),
  };
};

type BodyProvider = "health-connect" | "samsung-health";
const bodyCheckKey = (uid: string, provider: BodyProvider) => `body-last-check:${provider}:${uid}`;

type IsCurrent = () => boolean;
const alwaysCurrent = () => true;
const canImportBody = async (uid: string, current: IsCurrent) =>
  current() && auth.currentUser?.uid === uid &&
  await isHealthSyncEnabled(uid, "bodyComposition") &&
  current() && auth.currentUser?.uid === uid;

// A successful check is separate from importing a changed measurement.
const pendingChecks = new Map<string, { current: IsCurrent; check: Promise<BodyCompositionSyncResult> }>();
const recordBodyCheck = async (
  uid: string, provider: BodyProvider, now: Date, read: () => Promise<BodyCompositionSyncResult>,
  current: IsCurrent
): Promise<BodyCompositionSyncResult> => {
  const key = bodyCheckKey(uid, provider);
  const pending = pendingChecks.get(key);
  if (pending?.current()) return pending.check;
  const check = completeBodyCheck(uid, provider, now, read, current);
  pendingChecks.set(key, { current, check });
  try {
    return await check;
  } finally {
    if (pendingChecks.get(key)?.check === check) pendingChecks.delete(key);
  }
};

const completeBodyCheck = async (
  uid: string, provider: BodyProvider, now: Date, read: () => Promise<BodyCompositionSyncResult>, current: IsCurrent
): Promise<BodyCompositionSyncResult> => {
  const result = await read();
  if (!current() || auth.currentUser?.uid !== uid) return { status: "permission_denied" };
  if (result.status === "success" || result.status === "no_data" || result.status === "unchanged") {
    await AsyncStorage.setItem(bodyCheckKey(uid, provider), now.toISOString()).catch(() => undefined);
  }
  return result;
};

const unchangedBodySnapshot = (
  profile: BodyCompositionProfile, next: BodyCompositionMetricSnapshot,
  origin: string | null, hasProviderTime: boolean
) => {
  const previous = profile.synced;
  return previous.source === "health" && previous.recordedAt != null &&
    profile.originAppPackage === origin && previous.originLabel === next.originLabel &&
    (!hasProviderTime || previous.recordedAt.toMillis() === next.recordedAt?.toMillis()) &&
    previous.weightKg === next.weightKg && previous.bodyFatPercent === next.bodyFatPercent &&
    previous.leanBodyMassKg === next.leanBodyMassKg &&
    previous.skeletalMuscleMassKg === next.skeletalMuscleMassKg &&
    previous.legacyMuscleMassKg === next.legacyMuscleMassKg;
};

// Provider I/O finishes before this transaction. Retries always merge with current
// history and check the current fingerprint, including legacy baseline writes.
const saveBodyCompositionImport = async (
  uid: string, next: BodyCompositionMetricSnapshot, origin: string | null,
  hasProviderTime: boolean, fingerprint: string, syncedAt: Timestamp,
  entry: BodyCompositionHistoryEntry, current: IsCurrent
): Promise<boolean> => runTransaction(db, async (transaction) => {
  const ref = doc(db, USERS_COLLECTION, uid);
  const profile = bodyCompositionProfileFromData((await transaction.get(ref)).data()?.[USER_BODY_COMPOSITION_FIELD]);
  if (!await canImportBody(uid, current)) throw Error("Body composition sync was turned off.");
  if (profile.importFingerprint === fingerprint) return false;
  if (profile.importFingerprint == null && unchangedBodySnapshot(profile, next, origin, hasProviderTime)) {
    transaction.set(ref, { [USER_BODY_COMPOSITION_FIELD]: {
      [BODY_COMPOSITION_FIELDS.importFingerprint]: fingerprint,
    } }, { merge: true });
    return false;
  }
  transaction.set(ref, { [USER_BODY_COMPOSITION_FIELD]: {
    [BODY_COMPOSITION_FIELDS.schemaVersion]: BODY_COMPOSITION_SCHEMA_VERSION,
    [BODY_COMPOSITION_FIELDS.synced]: next,
    [BODY_COMPOSITION_FIELDS.importFingerprint]: fingerprint,
    [BODY_COMPOSITION_FIELDS.lastSyncedAt]: syncedAt,
    [BODY_COMPOSITION_FIELDS.originAppPackage]: origin,
    [BODY_COMPOSITION_FIELDS.originLabel]: next.originLabel,
    [BODY_COMPOSITION_FIELDS.history]: pushHistoryEntry(profile.history, entry),
  } }, { merge: true });
  return true;
});

export const syncBodyCompositionFromHealthConnect = async (
  uid: string,
  now = new Date(), current: IsCurrent = alwaysCurrent
): Promise<BodyCompositionSyncResult> => recordBodyCheck(uid, "health-connect", now, () => importBodyFromHealthConnect(uid, now, current), current);

const importBodyFromHealthConnect = async (
  uid: string, now: Date, current: IsCurrent
): Promise<BodyCompositionSyncResult> => {
  if (Platform.OS !== "android") return { status: "unsupported" };
  try {
    if (!await canImportBody(uid, current)) return { status: "permission_denied" };
    const availability = await getHealthConnectAvailability();
    if (availability === "provider_update_required") return { status: "provider_update_required" };
    if (availability !== "available") return { status: "unavailable" };
    const healthConnect = await loadHealthConnect();
    await healthConnect.initialize();
    const hasPermission = await hasHealthBodyCompositionPermission();
    if (!hasPermission || !await canImportBody(uid, current)) return { status: "permission_denied" };

    const [weight, bodyFat, leanBodyMass] = await Promise.all([
      readLatestMetric(healthConnect, "Weight", (record) =>
        normalizeNullableNumber((record.weight as { inKilograms?: number } | undefined)?.inKilograms, 500, true)
      ),
      readLatestMetric(healthConnect, "BodyFat", (record) =>
        normalizeNullableNumber(record.percentage, 100)
      ),
      readLatestMetric(healthConnect, "LeanBodyMass", (record) =>
        normalizeNullableNumber((record.mass as { inKilograms?: number } | undefined)?.inKilograms, 500)
      ),
    ]);

    const hasAnyData =
      typeof weight.value === "number" ||
      typeof bodyFat.value === "number" ||
      typeof leanBodyMass.value === "number";
    if (!hasAnyData) return { status: "no_data" };

    const syncedAt = Timestamp.fromDate(now);
    const recordedAtMs = [weight.recordedAtMs, bodyFat.recordedAtMs, leanBodyMass.recordedAtMs]
      .filter((value): value is number => typeof value === "number" && Number.isFinite(value))
      .sort((a, b) => b - a)[0];
    const originAppPackage =
      weight.originAppPackage ?? bodyFat.originAppPackage ?? leanBodyMass.originAppPackage ?? null;
    const originLabel = inferOriginLabel(originAppPackage);
    const syncedSnapshot: BodyCompositionMetricSnapshot = {
      weightKg: weight.value,
      bodyFatPercent: bodyFat.value,
      leanBodyMassKg: leanBodyMass.value,
      skeletalMuscleMassKg: null,
      legacyMuscleMassKg: null,
      recordedAt: typeof recordedAtMs === "number" ? Timestamp.fromMillis(recordedAtMs) : syncedAt,
      source: "health",
      originLabel,
    };
    const fingerprint = JSON.stringify(["health-connect",
      ...[weight, bodyFat, leanBodyMass].map(metric => metric.value == null ? null : metric)]);
    const historyEntry: BodyCompositionHistoryEntry = {
      recordedAt: syncedSnapshot.recordedAt,
      source: "health",
      originLabel,
      weightKg: weight.value,
      bodyFatPercent: bodyFat.value,
      leanBodyMassKg: leanBodyMass.value,
      skeletalMuscleMassKg: null,
      legacyMuscleMassKg: null,
    };

    const imported = await saveBodyCompositionImport(uid, syncedSnapshot, originAppPackage,
      typeof recordedAtMs === "number", fingerprint, syncedAt, historyEntry, current);
    return imported ? { status: "success", syncedAt } : { status: "unchanged" };
  } catch (error) {
    const message = getErrorMessage(error) || "Failed to sync body composition.";
    return { status: "error", message };
  }
};

export const syncBodyCompositionFromSamsungHealth = async (
  uid: string,
  now = new Date(), current: IsCurrent = alwaysCurrent
): Promise<BodyCompositionSyncResult> => recordBodyCheck(uid, "samsung-health", now, () => importBodyFromSamsungHealth(uid, now, current), current);

const importBodyFromSamsungHealth = async (
  uid: string, now: Date, current: IsCurrent
): Promise<BodyCompositionSyncResult> => {
  if (Platform.OS !== "android") return { status: "unsupported" };
  try {
    if (!await canImportBody(uid, current)) return { status: "permission_denied" };
    const available = await isSamsungHealthBodyCompositionAvailable();
    if (!available) return { status: "unavailable" };

    const hasPermission = await hasSamsungHealthBodyCompositionPermission();
    if (!hasPermission || !await canImportBody(uid, current)) return { status: "permission_denied" };

    const latest = await readLatestSamsungHealthBodyComposition();
    if (!latest) return { status: "no_data" };

    const weightKg = normalizeNullableNumber(latest.weightKg, 500, true);
    const bodyFatPercent = normalizeNullableNumber(latest.bodyFatPercent, 100);
    const skeletalMuscleMassKg =
      normalizeNullableNumber(latest.skeletalMuscleMassKg, 500) ??
      normalizeNullableNumber(latest.skeletalMuscleKg, 500);
    const leanBodyMassKg = normalizeNullableNumber(latest.fatFreeMassKg, 500);
    const legacyMuscleMassKg =
      skeletalMuscleMassKg == null
        ? normalizeNullableNumber(latest.muscleMassFieldKg ?? latest.muscleMassKg, 500)
        : null;

    const hasAnyData =
      typeof weightKg === "number" ||
      typeof bodyFatPercent === "number" ||
      typeof leanBodyMassKg === "number" ||
      typeof skeletalMuscleMassKg === "number" ||
      typeof legacyMuscleMassKg === "number";
    if (!hasAnyData) return { status: "no_data" };

    const syncedAt = Timestamp.fromDate(now);
    const originAppPackage = normalizeString(latest.sourceAppId) ?? "com.sec.android.app.shealth";
    const originLabel = inferOriginLabel(originAppPackage) ?? "Samsung Health";
    const recordedAt =
      typeof latest.recordedAtMs === "number" && Number.isFinite(latest.recordedAtMs)
        ? Timestamp.fromMillis(Math.round(latest.recordedAtMs))
        : syncedAt;

    const syncedSnapshot: BodyCompositionMetricSnapshot = {
      weightKg,
      bodyFatPercent,
      leanBodyMassKg,
      skeletalMuscleMassKg,
      legacyMuscleMassKg,
      recordedAt,
      source: "health",
      originLabel,
    };
    const hasProviderTime = typeof latest.recordedAtMs === "number" && Number.isFinite(latest.recordedAtMs);
    const fingerprint = JSON.stringify(["samsung-health", originAppPackage,
      hasProviderTime ? latest.recordedAtMs : null, weightKg, bodyFatPercent,
      leanBodyMassKg, skeletalMuscleMassKg, legacyMuscleMassKg]);
    const historyEntry: BodyCompositionHistoryEntry = {
      recordedAt,
      source: "health",
      originLabel,
      weightKg,
      bodyFatPercent,
      leanBodyMassKg,
      skeletalMuscleMassKg,
      legacyMuscleMassKg,
    };

    const imported = await saveBodyCompositionImport(uid, syncedSnapshot, originAppPackage,
      hasProviderTime, fingerprint, syncedAt, historyEntry, current);
    return imported ? { status: "success", syncedAt } : { status: "unchanged" };
  } catch (error) {
    const message =
      getSamsungHealthAccessIssueMessage(error) ||
      getErrorMessage(error) ||
      "Failed to sync Samsung Health body composition.";
    return { status: "error", message };
  }
};

type AutoOptions = { minIntervalMinutes?: number; current?: IsCurrent };

async function autoCheck(uid: string, provider: BodyProvider, options?: AutoOptions): Promise<AutoBodyCompositionSyncResult> {
  const current = options?.current ?? alwaysCurrent;
  if (Platform.OS !== "android" || !current()) return "skipped";
  try {
    if (!await canImportBody(uid, current)) return "skipped";
    if (provider === "samsung-health" && (!supportsSilentSamsungReads() ||
        !await isSamsungHealthBodyCompositionAvailable())) return "skipped";
    const key = bodyCheckKey(uid, provider);
    let stored = await AsyncStorage.getItem(key).catch(() => null);
    let last: number | undefined;
    if (!stored && current()) {
      last = (await getBodyCompositionProfile(uid)).lastSyncedAt?.toMillis();
      // Sync now may have finished while the profile was being fetched.
      stored = await AsyncStorage.getItem(key).catch(() => null);
    }
    if (stored) last = Date.parse(stored);
    if (last != null && Date.now() - last < (options?.minIntervalMinutes ?? 60) * 60_000) return "skipped";
    if (!current()) return "skipped";
    const sync = provider === "samsung-health" ? syncBodyCompositionFromSamsungHealth : syncBodyCompositionFromHealthConnect;
    const result = await sync(uid, new Date(), current);
    return result.status === "success" ? "synced" : result.status === "error" ? "failed" : "skipped";
  } catch {
    return "failed";
  }
}

export const autoSyncBodyCompositionFromHealthConnectIfEligible = (uid: string, options?: AutoOptions) =>
  autoCheck(uid, "health-connect", options);

export const autoSyncBodyCompositionFromSamsungHealthIfEligible = (uid: string, options?: AutoOptions) =>
  autoCheck(uid, "samsung-health", options);

export async function autoSyncBodyComposition(uid: string, current: IsCurrent) {
  const result = await autoSyncBodyCompositionFromSamsungHealthIfEligible(uid, { current });
  if (result === "synced" || !current()) return result;
  return autoSyncBodyCompositionFromHealthConnectIfEligible(uid, { current });
}

export const openHealthBodyCompositionPermissionsScreen =
  openHealthConnectAppPermissionsScreen;

export const openHealthBodyCompositionDataManagementScreen =
  openHealthConnectDataManagementScreen;
