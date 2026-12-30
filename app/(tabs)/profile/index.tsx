import { displayIdentity } from "../../../src/sharing/displayIdentity";
import { ProfileOverview, type ProfileDetail } from "../../../src/profile/ProfileOverview";
import { AppGuideNavigation, AppGuideTip } from "../../../src/onboarding/live/AppGuide";
import { resolveDistanceUnit, type DistanceUnit } from "../../../src/workouts/workoutLog/exercisePresentation";
import { useSharing } from "../../../src/sharing/SharingProvider";
import { useDailySteps } from "../../../src/health/useDailySteps";
import { readHealthAccess, type HealthAccess } from "../../../src/health/healthAccess";
import { applicationName } from "expo-application";
import { supportsSilentSamsungReads } from "../../../src/bodyComposition/samsungHealth";
import { NotebookProvider, useNotebook, useOverlayPalette } from "../../../src/ui/notebook/Notebook";
import { NotebookInfoButton } from "../../../src/ui/notebook/NotebookInfoButton";
import { NotebookHeader } from "../../../src/ui/notebook/NotebookHeader";
import { useNotebookStatusBar } from "../../../src/ui/notebook/useNotebookStatusBar";
import { notebookFonts, type NotebookColors } from "../../../src/ui/notebook/tokens";
import { cancelProfileSection, profileMeasurementChanged, profileMetricError, validateProfileEditor, type ProfileEditor } from "../../../src/profile/profileNotebookDraft";
import { feetAndInchesFromCm, tdeeHeightCmFromFeetAndInches, tdeeHeightRangeLabel } from "../../../src/profile/tdeeHeight";
import { ProfileText, ProfileAction, ProfileSection, ProfileRow, ProfileField, ProfileChoices, ProfileSheet } from "../../../src/profile/ProfileNotebookControls";
import { useEntitlement } from "../../../src/hooks/useEntitlement";

import { normalizeMealLabels, reconcileMealLabelDraft, type MealLabels } from "../../../src/nutrition/mealOrganization";
import { resolveEffortScale, type EffortScale } from "../../../src/workouts/effortScale";
import Slider from "@react-native-community/slider";
import { ProfilePhoto } from "../../../src/profile/ProfilePhoto";
import { cloudPhotoPath, profilePhotoReference, snapshotWithPhoto } from "../../../src/profile/profilePhotoReference";
import { stageProfilePhoto, saveProfilePhotoOnly, commitProfilePhoto, discardProfilePhotoUpload } from "../../../src/profile/profilePhotos";
import { profileSaveSections } from "../../../src/profile/profileSaveSections";
import * as ImagePicker from "expo-image-picker";
import { Href, Redirect, useFocusEffect, useLocalSearchParams, useIsFocused, usePreventRemove, useNavigation, useRouter } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  AppState,
  StyleSheet,
  Switch,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth, db } from "../../../src/config/firebaseConfig";
import { PhaseEditor } from "../../../src/profile/PhaseEditor";
import { currentPhaseWeek, phaseWeekFromDate, phaseName, saveUserPhases, type PhaseEdit } from "../../../src/profile/phaseState";
import { useNow } from "../../../src/hooks/useNow";
import { useOfflineStatus } from "../../../src/hooks/useOfflineStatus";
import {
  clearHealthSyncConsent,
  getHealthSyncPreferences,
  healthSyncLabels,
  healthSyncOff,
  saveHealthSyncPreferences,
  type HealthSyncPreferences,
  type HealthSyncType,
} from "../../../src/health/healthSyncConsent";
import { showAppAlert, showAppDialog } from "../../../src/ui/appDialog";
import { getEnabledHealthReadPermissions, manageHealthReadPermissions } from "../../../src/health/healthPermissionFlow";
import { HEALTH_APP_CONNECTION_HELP, healthSetupMessage, healthSyncHelp, missingHealthDataHelp } from "../../../src/health/healthSyncHelp";
import {
  bodyCompositionProfileFromData,
  getBodyCompositionProfile,
  getEffectiveBodyCompositionSnapshot,
  requestSamsungHealthBodyCompositionPermission,
  saveManualBodyCompositionEntry,
  syncBodyCompositionFromHealthConnect,
  syncBodyCompositionFromSamsungHealth,
} from "../../../src/bodyComposition/bodyComposition";
import type {
  BodyCompositionHistoryEntry,
  BodyCompositionMetricSnapshot,
  BodyCompositionProfile,
} from "../../../src/contracts";
import {
  DEFAULT_CALORIE_TARGETS_BY_DIET_PHASE,
  normalizeCalorieTargets,
  saveNutritionProfile,
} from "../../../src/nutrition/meals";
import { clearProfileLeaveGuard, setProfileLeaveGuard } from "../../../src/profile/leaveGuard";
import type { DietPhase, TrainingPhase } from "../../../src/types/decision";
import {
  getSleepProfile,
  openHealthConnectAppPermissionsScreen,
  syncSleepFromHealthConnect,
} from "../../../src/sleep/sleep";
import { getUserData } from "../../../src/userData";
import { scheduleAfterInteractions } from "../../../src/utils/scheduleAfterInteractions";
import { reconcileSleepTargetDraft } from "../../../src/sleep/sleepTargetDraft";
import { isExpectedOfflineError } from "../../../src/utils/networkErrors";
import { runProfileRefresh, shouldRetryProfileLoad } from "../../../src/profile/profileRefresh";

const TRAINING_PHASES: TrainingPhase[] = ["Hypertrophy", "Strength", "Power"];
const DIET_PHASES: DietPhase[] = ["Cut", "Maintain", "Bulk"];
const isTrainingPhase = (value: unknown): value is TrainingPhase =>
  typeof value === "string" && TRAINING_PHASES.includes(value as TrainingPhase);
const isDietPhase = (value: unknown): value is DietPhase =>
  typeof value === "string" && DIET_PHASES.includes(value as DietPhase);
const isAvailabilityDays = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 7;
const mapLegacyAvailabilityToDays = (value: unknown): number | null => {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!normalized) return null;
  if (/^\d+$/.test(normalized)) {
    const parsed = Number(normalized);
    return isAvailabilityDays(parsed) ? parsed : null;
  }
  if (normalized === "2-3") return 3;
  if (normalized === "4-5") return 5;
  if (normalized === "6+") return 6;
  return null;
};


type WeightUnit = "kg" | "lbs";
type HeightUnit = "cm" | "ft/in";
type EnergyUnit = "kcal" | "kJ";
type TdeeSex = "female" | "male";
type TdeeActivity = "sedentary" | "light" | "moderate" | "very-active";
type ProfileSnapshot = {
  goal: string;
  nickname: string;
  description: string;
  profilePhotoUri: string;
  trainingPhase: TrainingPhase;
  trainingPhaseEdit: string;
  dietPhaseEdit: string;
  dietPhase: DietPhase;
  cutCalories: string;
  maintainCalories: string;
  bulkCalories: string;
  proteinTargetGrams: string;
  availabilityDays: number;
  sleepTargetHours: string;
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  heightUnit: HeightUnit;
  energyUnit: EnergyUnit;
  effortScale: EffortScale;
  mealLabels: MealLabels;
  bodyWeight: string;
  bodyFatPercent: string;
  muscleMass: string;
  leanMass: string;
  tdeeAge: string;
  tdeeHeightCm: string;
  tdeeSex: TdeeSex;
  tdeeActivity: TdeeActivity;
};
const KCAL_TO_KJ = 4.184;
const LBS_TO_KG = 0.453592;
const TDEE_ACTIVITY_MULTIPLIERS: Record<TdeeActivity, { label: string; multiplier: number }> = {
  sedentary: { label: "Sedentary", multiplier: 1.2 },
  light: { label: "Light", multiplier: 1.375 },
  moderate: { label: "Moderate", multiplier: 1.55 },
  "very-active": { label: "Very active", multiplier: 1.725 },
};
const isWeightUnit = (value: unknown): value is WeightUnit => value === "kg" || value === "lbs";
const isHeightUnit = (value: unknown): value is HeightUnit => value === "cm" || value === "ft/in";
const isEnergyUnit = (value: unknown): value is EnergyUnit => value === "kcal" || value === "kJ";
const convertEnergyValue = (value: number, from: EnergyUnit, to: EnergyUnit): number => {
  if (from === to) return value;
  return from === "kcal" ? value * KCAL_TO_KJ : value / KCAL_TO_KJ;
};
const convertKgToWeightUnit = (valueKg: number, unit: WeightUnit): number =>
  unit === "lbs" ? valueKg * 2.20462 : valueKg;
const convertWeightUnitToKg = (value: number, unit: WeightUnit): number =>
  unit === "lbs" ? value * LBS_TO_KG : value;
const formatWeightForUnit = (valueKg: number | null, unit: WeightUnit): string =>
  typeof valueKg === "number" && Number.isFinite(valueKg)
    ? `${Math.round(convertKgToWeightUnit(valueKg, unit) * 100) / 100}`
    : "";
const formatPercent = (value: number | null): string =>
  typeof value === "number" && Number.isFinite(value) ? `${Math.round(value * 10) / 10}` : "";
const formatBodyCompositionTimestamp = (value: Timestamp | null): string =>
  value ? value.toDate().toLocaleString() : "Not recorded";
const formatBodyCompositionSource = (
  source: BodyCompositionHistoryEntry["source"] | null,
  originLabel: string | null
): string => {
  if (source === "manual") return "Manual";
  if (originLabel) return originLabel;
  if (source === "health") return "Health Connect";
  return "Unknown";
};

// Phase 2A: keep only nickname + goal for prompts; remove body metrics
export default function ProfileIndex() { return <NotebookProvider palette={useOverlayPalette()}><ProfileContent /></NotebookProvider>; }
function ProfileContent() {
  useNotebookStatusBar();
  const { colors } = useNotebook();
  const pilot = !!colors.pilot;
  const [detail, setDetail] = useState<ProfileDetail | null>(null);
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [editor, setEditor] = useState<{ section: ProfileEditor; before: string; focus?: string } | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [help, setHelp] = useState<{ title: string; message: string; showSyncTimestamps?: boolean } | null>(null);
  const [historyVisible, setHistoryVisible] = useState(false);
  const router = useRouter();
  const navigation = useNavigation<{ isFocused(): boolean; navigate(name: string): void }>();
  const focused = useIsFocused();

  const { fontScale } = useWindowDimensions();
  const params = useLocalSearchParams<{ from?: string; openHealth?: string; openTraining?: string; openNutrition?: string; guideHealth?: string; guideProfile?: string }>();
  const returnTo = typeof params.from === "string" && params.from.startsWith("/") ? params.from : null;
  const { isOffline, ready: networkReady } = useOfflineStatus();
  const loadedProfileUidRef = useRef<string | null>(null);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);
  const [profileLoadAttempt, setProfileLoadAttempt] = useState(0);
  const [uid, setUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [goal, setGoal] = useState("");
  const sharing = useSharing();
  const [nickname, setNickname] = useState("");
  const [profileDescription, setProfileDescription] = useState("");
  const [profilePhotoUri, setProfilePhotoUri] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const savingProfileRef = useRef(false);
  const [trainingPhase, setTrainingPhase] = useState<TrainingPhase>("Hypertrophy");
  const [dietPhase, setDietPhase] = useState<DietPhase>("Maintain");
  const [initialTrainingPhase, setInitialTrainingPhase] = useState<TrainingPhase>("Hypertrophy");
  const [initialDietPhase, setInitialDietPhase] = useState<DietPhase>("Maintain");
  const phaseNowMs = useNow();
  const [phaseData, setPhaseData] = useState<Record<string, any>>({});
  const [trainingPhaseEdit, setTrainingPhaseEdit] = useState("");
  const [dietPhaseEdit, setDietPhaseEdit] = useState("");
  const [cutCalories, setCutCalories] = useState("");
  const [maintainCalories, setMaintainCalories] = useState("");
  const [bulkCalories, setBulkCalories] = useState("");
  const [proteinTargetGrams, setProteinTargetGrams] = useState("");
  const [availabilityDays, setAvailabilityDays] = useState(4);
  const [sleepTargetHours, setSleepTargetHours] = useState("7");
  const [healthFeedback, setHealthFeedback] = useState<string | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [reviewHealthAccessInSettings, setReviewHealthAccessInSettings] = useState(false);
  const [deviceHealth, setDeviceHealth] = useState<HealthAccess | "failed" | null>(null);
  const healthCheckGeneration = useRef(0);
  const healthSnapshot = deviceHealth === "failed" ? null : deviceHealth;
  const healthAvailability = healthSnapshot?.availability ?? (Platform.OS === "android" ? "unavailable" : "unsupported");
  const { refresh: refreshSteps } = useDailySteps(uid);
  const healthAccountUidRef = useRef<string | null>(null);
  const [healthAccess, setHealthAccess] = useState<{ uid: string; preferences: HealthSyncPreferences | null } | null>(null);
  const [healthLoadFailed, setHealthLoadFailed] = useState(false);
  const [healthLoadAttempt, setHealthLoadAttempt] = useState(0);
  const healthConsentLoaded = healthAccess !== null && healthAccess.uid === uid;
  const healthPreferences = healthConsentLoaded ? healthAccess.preferences : null;
  const [pendingHealthType, setPendingHealthType] = useState<HealthSyncType | null>(null);
  const [healthChoiceSaving, setHealthChoiceSaving] = useState(false);
  const healthChoiceSavingRef = useRef(false);
  const openedHealthFromRouteRef = useRef<string | null>(null);
  const profileScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const pendingHealthFeedbackRef = useRef(false);
  const feedbackFrameRef = useRef<number | null>(null);
  const revealHealthFeedback = useCallback(() => {
    if (!pendingHealthFeedbackRef.current) return;
    if (feedbackFrameRef.current !== null) cancelAnimationFrame(feedbackFrameRef.current);
    // Let both the feedback view and the ScrollView's native content size settle.
    feedbackFrameRef.current = requestAnimationFrame(() => {
      feedbackFrameRef.current = requestAnimationFrame(() => {
        feedbackFrameRef.current = null;
        if (!pendingHealthFeedbackRef.current) return;
        pendingHealthFeedbackRef.current = false;
        profileScrollRef.current?.scrollToEnd({ animated: true });
      });
    });
  }, []);
  useEffect(() => {
    pendingHealthFeedbackRef.current = !!healthFeedback;
    revealHealthFeedback();
    return () => {
      if (feedbackFrameRef.current !== null) cancelAnimationFrame(feedbackFrameRef.current);
    };
  }, [healthFeedback, revealHealthFeedback]);
  const healthSyncYRef = useRef(0);
  const [healthSectionY, setHealthSectionY] = useState<number | null>(null);
  const [nutritionSectionY, setNutritionSectionY] = useState<number | null>(null);
  const [trainingSectionY, setTrainingSectionY] = useState<number | null>(null);
  const openedTrainingFromRouteRef = useRef<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [redirectTo, setRedirectTo] = useState<Href | null>(null);
  const [lastSleepSyncAt, setLastSleepSyncAt] = useState<Timestamp | null>(null);
  const [photoActionMenuVisible, setPhotoActionMenuVisible] = useState(false);
  const [bodyHistoryExpanded, setBodyHistoryExpanded] = useState(false);

  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>("km");
  const [weightUnit, setWeightUnit] = useState<WeightUnit>("kg");
  const [heightUnit, setHeightUnit] = useState<HeightUnit>("cm");
  const [energyUnit, setEnergyUnit] = useState<EnergyUnit>("kcal");
  const [effortScale, setEffortScale] = useState<EffortScale>("rpe");
  const [mealLabels, setMealLabels] = useState<MealLabels>(() => normalizeMealLabels(null));
  const [bodyWeight, setBodyWeight] = useState("");
  const [bodyFatPercent, setBodyFatPercent] = useState("");
  const [muscleMass, setMuscleMass] = useState("");
  const [leanMass, setLeanMass] = useState("");
  const [tdeeAge, setTdeeAge] = useState("");
  const [tdeeHeightCm, setTdeeHeightCm] = useState("");
  const [tdeeHeightImperial, setTdeeHeightImperial] = useState({ feet: "", inches: "" });
  const [tdeeSex, setTdeeSex] = useState<TdeeSex>("male");
  const [tdeeActivity, setTdeeActivity] = useState<TdeeActivity>("moderate");
  const [appliedTdeeEstimate, setAppliedTdeeEstimate] = useState<number | null>(null);
  const [latestImport, setLatestImport] = useState<{ uid: string; profile: BodyCompositionProfile } | null>(null);
  const [bodyCompositionProfile, setBodyCompositionProfile] = useState<BodyCompositionProfile | null>(null);
  const [bodyCompositionEffective, setBodyCompositionEffective] = useState<BodyCompositionMetricSnapshot>(
    getEffectiveBodyCompositionSnapshot({
      schemaVersion: 2,
      manual: {
        weightKg: null,
        bodyFatPercent: null,
        leanBodyMassKg: null,
        skeletalMuscleMassKg: null,
        legacyMuscleMassKg: null,
        recordedAt: null,
        source: null,
        originLabel: null,
      },
      synced: {
        weightKg: null,
        bodyFatPercent: null,
        leanBodyMassKg: null,
        skeletalMuscleMassKg: null,
        legacyMuscleMassKg: null,
        recordedAt: null,
        source: null,
        originLabel: null,
      },
      history: [],
      lastSyncedAt: null,
      originAppPackage: null,
      originLabel: null,
    })
  );
  const [initialSnapshot, setInitialSnapshot] = useState<string | null>(null);
  const initialSnapshotRef = useRef<string | null>(null);
  const latestSnapshotRef = useRef("");
  const blurPromptOpenRef = useRef(false);
  const profileFocusTaskRef = useRef<{ cancel: () => void } | null>(null);
  const lastProfileHealthRefreshAtRef = useRef(0);
  const buildSnapshot = useCallback(
    () =>
      JSON.stringify({
        goal,
        nickname: nickname.trim(),
        description: profileDescription.trim(),
        profilePhotoUri: profilePhotoUri.trim(),
        trainingPhase,
        dietPhase,
        trainingPhaseEdit,
        dietPhaseEdit,
        cutCalories: cutCalories.trim(),
        maintainCalories: maintainCalories.trim(),
        bulkCalories: bulkCalories.trim(),
        proteinTargetGrams: proteinTargetGrams.trim(),
        availabilityDays,
        sleepTargetHours: sleepTargetHours.trim(),
        weightUnit,
        distanceUnit,
        heightUnit,
        energyUnit,
        effortScale,
        mealLabels: normalizeMealLabels(mealLabels),
        bodyWeight: bodyWeight.trim(),
        bodyFatPercent: bodyFatPercent.trim(),
        muscleMass: muscleMass.trim(),
        leanMass: leanMass.trim(),
        tdeeAge: tdeeAge.trim(),
        tdeeHeightCm: tdeeHeightCm.trim(),
        tdeeSex,
        tdeeActivity,
      } satisfies ProfileSnapshot),
    [
      goal,
      nickname,
      profileDescription,
      profilePhotoUri,
      trainingPhase,
      dietPhase,
      trainingPhaseEdit,
      dietPhaseEdit,
      cutCalories,
      maintainCalories,
      bulkCalories,
      proteinTargetGrams,
      availabilityDays,
      sleepTargetHours,
      weightUnit,
      distanceUnit,
      heightUnit,
      energyUnit,
      effortScale,
      mealLabels,
      bodyWeight,
      bodyFatPercent,
      muscleMass,
      leanMass,
      tdeeAge,
      tdeeHeightCm,
      tdeeSex,
      tdeeActivity,
    ]
  );

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(doc(db, 'users', uid), { includeMetadataChanges: true }, (snap) => {
      const data = snap.data();
      if (!data || auth.currentUser?.uid !== uid) return;
      if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites && data.bodyCompositionProfile?.importFingerprint) {
        const profile = bodyCompositionProfileFromData(data.bodyCompositionProfile);
        setLatestImport({ uid, profile });
      }
      if (shouldRetryProfileLoad(loadedProfileUidRef.current, uid, initialSnapshotRef.current != null, snap.metadata.fromCache)) {
        setProfileLoadAttempt((attempt) => attempt + 1);
      }
      if (!initialSnapshotRef.current || !latestSnapshotRef.current) return;
      const baseline = JSON.parse(initialSnapshotRef.current) as ProfileSnapshot;
      const local = JSON.parse(latestSnapshotRef.current) as ProfileSnapshot;
      let changed = false;
      const sleepTarget = reconcileSleepTargetDraft(baseline.sleepTargetHours, local.sleepTargetHours, data.sleepSettings?.targetHours);
      if (sleepTarget.baseline !== baseline.sleepTargetHours) {
        setSleepTargetHours(sleepTarget.draft);
        baseline.sleepTargetHours = sleepTarget.baseline;
        changed = true;
      }
      const remoteLabels = normalizeMealLabels(data.mealLabels);
      const reconciled = reconcileMealLabelDraft(baseline.mealLabels, local.mealLabels, remoteLabels);
      if (JSON.stringify(reconciled.baseline) !== JSON.stringify(baseline.mealLabels)) {
        setMealLabels(reconciled.draft);
        baseline.mealLabels = reconciled.baseline;
        changed = true;
      }
      if (isTrainingPhase(data.trainingPhase) && local.trainingPhase === baseline.trainingPhase && data.trainingPhase !== baseline.trainingPhase) {
        setTrainingPhase(data.trainingPhase);
        setInitialTrainingPhase(data.trainingPhase);
        baseline.trainingPhase = data.trainingPhase;
        changed = true;
      }
      if (isDietPhase(data.dietPhase) && local.dietPhase === baseline.dietPhase && data.dietPhase !== baseline.dietPhase) {
        setDietPhase(data.dietPhase);
        setInitialDietPhase(data.dietPhase);
        baseline.dietPhase = data.dietPhase;
        changed = true;
      }
      setPhaseData(data);
      if (changed) {
        const next = JSON.stringify(baseline);
        initialSnapshotRef.current = next;
        setInitialSnapshot(next);
      }
    }, (error) => console.log('Could not refresh phases', error));
  }, [uid]);

  const currentSnapshot = useMemo(() => buildSnapshot(), [buildSnapshot]);
  const hasUnsavedChanges = initialSnapshot != null && currentSnapshot !== initialSnapshot;
  useEffect(() => {
    if (saveFeedback !== "Changes saved.") return;
    const timer = setTimeout(() => setSaveFeedback((current) => current === "Changes saved." ? null : current), hasUnsavedChanges ? 0 : 4000);
    return () => clearTimeout(timer);
  }, [saveFeedback, hasUnsavedChanges]);
  useFocusEffect(useCallback(() => () => {
    setSaveFeedback((current) => current === "Changes saved." ? null : current);
  }, []));

  useEffect(() => {
    latestSnapshotRef.current = currentSnapshot;
  }, [currentSnapshot]);

  useEffect(() => {
    initialSnapshotRef.current = initialSnapshot;
  }, [initialSnapshot]);

  const displayedTdeeWeight = Number(bodyWeight.trim());
  const tdeeWeightKg = Number.isFinite(displayedTdeeWeight) && displayedTdeeWeight > 0
    ? convertWeightUnitToKg(displayedTdeeWeight, weightUnit)
    : bodyCompositionEffective.weightKg;
  const tdeeEstimateKcal = useMemo(() => {
    const age = Number(tdeeAge.trim());
    const heightCm = Number(tdeeHeightCm.trim());
    if (
      typeof tdeeWeightKg !== "number" ||
      !Number.isFinite(tdeeWeightKg) || tdeeWeightKg <= 0 || tdeeWeightKg > 500 ||
      !Number.isFinite(age) ||
      !Number.isFinite(heightCm) ||
      age < 13 || age > 100 || heightCm < 100 || heightCm > 250
    ) {
      return null;
    }
    const sexOffset = tdeeSex === "male" ? 5 : -161;
    const bmr = 10 * tdeeWeightKg + 6.25 * heightCm - 5 * age + sexOffset;
    return Math.round(bmr * TDEE_ACTIVITY_MULTIPLIERS[tdeeActivity].multiplier);
  }, [tdeeWeightKg, tdeeActivity, tdeeAge, tdeeHeightCm, tdeeSex]);

  const applyTdeeEstimate = () => {
    if (tdeeEstimateKcal == null) return;
    const display = (value: number) => String(Math.round(convertEnergyValue(value, "kcal", energyUnit)));
    setMaintainCalories(display(tdeeEstimateKcal));
    setCutCalories(display(Math.max(0, tdeeEstimateKcal - 400)));
    setBulkCalories(display(tdeeEstimateKcal + 300));
    setAppliedTdeeEstimate(tdeeEstimateKcal);
    setSaveFeedback("TDEE estimate applied. Review the targets, then save changes.");
  };

  const applyBodyCompositionState = useCallback(
    (profile: BodyCompositionProfile, unit: WeightUnit) => {
      const effective = getEffectiveBodyCompositionSnapshot(profile);
      setBodyCompositionProfile(profile);
      setBodyCompositionEffective(effective);
      setBodyWeight(formatWeightForUnit(effective.weightKg, unit));
      setBodyFatPercent(formatPercent(effective.bodyFatPercent));
      setMuscleMass(formatWeightForUnit(effective.skeletalMuscleMassKg, unit));
      setLeanMass(formatWeightForUnit(effective.leanBodyMassKg, unit));
    },
    []
  );

  // Keep the latest committed import even when it arrives during initial load
  // or editing. Rebase just the measurement fields once the draft is clean.
  useEffect(() => {
    if (!latestImport || latestImport.uid !== uid || auth.currentUser?.uid !== uid ||
        !initialSnapshot || hasUnsavedChanges || editor || savingProfile || loading ||
        profileLoadFailed || latestImport.profile.importFingerprint === bodyCompositionProfile?.importFingerprint) return;
    const effective = getEffectiveBodyCompositionSnapshot(latestImport.profile);
    const baseline = JSON.parse(initialSnapshot) as ProfileSnapshot;
    baseline.bodyWeight = formatWeightForUnit(effective.weightKg, weightUnit);
    baseline.bodyFatPercent = formatPercent(effective.bodyFatPercent);
    baseline.muscleMass = formatWeightForUnit(effective.skeletalMuscleMassKg, weightUnit);
    baseline.leanMass = formatWeightForUnit(effective.leanBodyMassKg, weightUnit);
    return scheduleAfterInteractions(() => {
      if (auth.currentUser?.uid !== uid || savingProfileRef.current ||
          latestSnapshotRef.current !== initialSnapshot || initialSnapshotRef.current !== initialSnapshot) return;
      applyBodyCompositionState(latestImport.profile, weightUnit);
      setInitialSnapshot(JSON.stringify(baseline));
    }).cancel;
  }, [latestImport, uid, initialSnapshot, hasUnsavedChanges, editor, savingProfile, loading,
    profileLoadFailed, bodyCompositionProfile, applyBodyCompositionState, weightUnit]);

  const restoreFromSnapshot = useCallback((snapshotText: string) => {
    try {
      const parsed = JSON.parse(snapshotText) as Partial<ProfileSnapshot>;
      if (typeof parsed.goal === "string") setGoal(parsed.goal);
      if (typeof parsed.nickname === "string") setNickname(parsed.nickname);
      if (typeof parsed.description === "string") setProfileDescription(parsed.description);
      if (typeof parsed.profilePhotoUri === "string") setProfilePhotoUri(parsed.profilePhotoUri);
      if (isTrainingPhase(parsed.trainingPhase)) setTrainingPhase(parsed.trainingPhase);
      if (isDietPhase(parsed.dietPhase)) setDietPhase(parsed.dietPhase);
      setTrainingPhaseEdit(parsed.trainingPhaseEdit ?? "");
      setDietPhaseEdit(parsed.dietPhaseEdit ?? "");
      if (typeof parsed.cutCalories === "string") setCutCalories(parsed.cutCalories);
      if (typeof parsed.maintainCalories === "string") setMaintainCalories(parsed.maintainCalories);
      if (typeof parsed.bulkCalories === "string") setBulkCalories(parsed.bulkCalories);
      if (typeof parsed.proteinTargetGrams === "string") setProteinTargetGrams(parsed.proteinTargetGrams);
      if (isAvailabilityDays(parsed.availabilityDays)) setAvailabilityDays(parsed.availabilityDays);
      if (typeof parsed.sleepTargetHours === "string") setSleepTargetHours(parsed.sleepTargetHours);
      if (isWeightUnit(parsed.weightUnit)) setWeightUnit(parsed.weightUnit);
      setDistanceUnit(resolveDistanceUnit(parsed.distanceUnit));
      if (isHeightUnit(parsed.heightUnit)) setHeightUnit(parsed.heightUnit);
      if (isEnergyUnit(parsed.energyUnit)) setEnergyUnit(parsed.energyUnit);
      setEffortScale(resolveEffortScale(parsed.effortScale));
      setMealLabels(normalizeMealLabels(parsed.mealLabels));
      if (typeof parsed.bodyWeight === "string") setBodyWeight(parsed.bodyWeight);
      if (typeof parsed.bodyFatPercent === "string") setBodyFatPercent(parsed.bodyFatPercent);
      if (typeof parsed.muscleMass === "string") setMuscleMass(parsed.muscleMass);
      if (typeof parsed.leanMass === "string") setLeanMass(parsed.leanMass);
      if (typeof parsed.tdeeAge === "string") setTdeeAge(parsed.tdeeAge);
      if (typeof parsed.tdeeHeightCm === "string") setTdeeHeightCm(parsed.tdeeHeightCm);
      if (parsed.tdeeSex === "female" || parsed.tdeeSex === "male") setTdeeSex(parsed.tdeeSex);
      if (parsed.tdeeActivity && parsed.tdeeActivity in TDEE_ACTIVITY_MULTIPLIERS) {
        setTdeeActivity(parsed.tdeeActivity);
      }
      setSaveFeedback(null);
    } catch (error) {
      console.log("Failed to restore profile snapshot", error);
    }
  }, []);

  const refreshHealthConnectStatus = useCallback(async () => {
    const userId = auth.currentUser?.uid;
    const generation = ++healthCheckGeneration.current;
    const current = () => auth.currentUser?.uid === userId && generation === healthCheckGeneration.current;
    try {
      const snapshot = await readHealthAccess();
      if (current()) setDeviceHealth(snapshot);
    } catch {
      if (current()) {
        setDeviceHealth("failed");
        setHealthFeedback(null);
      }
    }
  }, []);

  const refreshBodyComposition = useCallback(
    async (userId: string, unit: WeightUnit) => {
      const profile = await getBodyCompositionProfile(userId);
      if (auth.currentUser?.uid === userId) applyBodyCompositionState(profile, unit);
    },
    [applyBodyCompositionState]
  );

  useEffect(() => {
    let cancelled = false;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        loadedProfileUidRef.current = null;
        healthAccountUidRef.current = null;
        setLatestImport(null);
        setHealthAccess(null);
        setUid(null);
        setRedirectTo("/auth/sign-in");
        return;
      }
      if (healthAccountUidRef.current !== user.uid) {
        healthAccountUidRef.current = user.uid;
        setDetail(null);
        setEditor(null);
        setPhotoActionMenuVisible(false);
        setPendingHealthType(null);
        setReviewHealthAccessInSettings(false);
        healthCheckGeneration.current++;
        setDeviceHealth(null);
        setHealthFeedback(null);
        setHealthLoadFailed(false);
        setHealthLoading(false);
        setLastSleepSyncAt(null);
        lastProfileHealthRefreshAtRef.current = 0;
        setUid(user.uid);
      }
      // Connectivity retries only an unfinished initial load, never an existing draft.
      if (loadedProfileUidRef.current === user.uid) return;
      initialSnapshotRef.current = null;
      setInitialSnapshot(null);
      if (!networkReady || isOffline) {
        setProfileLoadFailed(true);
        setLoading(false);
        return;
      }
      setLoading(true);
      setProfileLoadFailed(false);
      try {
        const [data, sleepProfile, compositionProfile] = await Promise.all([
          getUserData(user.uid),
          getSleepProfile(user.uid),
          getBodyCompositionProfile(user.uid),
        ]);
        if (cancelled || auth.currentUser?.uid !== user.uid) return;
        if (!data) throw new Error("Profile data could not be loaded.");
        setPhaseData(data);
        setTrainingPhaseEdit(""); setDietPhaseEdit("");
        setLastSleepSyncAt(sleepProfile.lastSyncedAt);
        if (data?.goal) setGoal(data.goal);
        if (data?.nickname) setNickname(data.nickname);
        if (typeof data?.description === "string") setProfileDescription(data.description);
        setProfilePhotoUri(profilePhotoReference(data));
        setMealLabels(normalizeMealLabels(data?.mealLabels));
        if (isTrainingPhase(data?.trainingPhase)) {
          setTrainingPhase(data.trainingPhase);
          setInitialTrainingPhase(data.trainingPhase);
        }
        if (isDietPhase(data?.dietPhase)) {
          setDietPhase(data.dietPhase);
          setInitialDietPhase(data.dietPhase);
        }
        const calorieTargets = normalizeCalorieTargets(
          data?.nutritionProfile?.calorieTargetsByDietPhase
        );
        if (
          typeof data?.nutritionProfile?.proteinTargetGrams === "number" &&
          Number.isFinite(data.nutritionProfile.proteinTargetGrams) &&
          data.nutritionProfile.proteinTargetGrams > 0
        ) {
          setProteinTargetGrams(String(Math.round(data.nutritionProfile.proteinTargetGrams)));
        }
        setCutCalories(
          calorieTargets.Cut == null ? "" : String(calorieTargets.Cut)
        );
        setMaintainCalories(
          calorieTargets.Maintain == null ? "" : String(calorieTargets.Maintain)
        );
        setBulkCalories(
          calorieTargets.Bulk == null ? "" : String(calorieTargets.Bulk)
        );
        const sleepTarget = data?.sleepSettings?.targetHours;
        if (typeof sleepTarget === "number" && sleepTarget > 0) {
          setSleepTargetHours(String(Math.round(sleepTarget * 10) / 10));
        }
        if (isAvailabilityDays(data?.availabilityDays)) {
          setAvailabilityDays(Math.round(data.availabilityDays));
        } else {
          const mappedDays = mapLegacyAvailabilityToDays(data?.availability);
          if (mappedDays != null) {
            setAvailabilityDays(mappedDays);
          }
        }
        const resolvedWeightUnit = isWeightUnit(data?.weightUnit) ? data.weightUnit : "kg";
        if (isWeightUnit(data?.weightUnit)) setWeightUnit(data.weightUnit);
        setEffortScale(resolveEffortScale(data?.effortScale));
        setDistanceUnit(resolveDistanceUnit(data?.distanceUnit));
        if (isHeightUnit(data?.heightUnit)) setHeightUnit(data.heightUnit);
        if (isEnergyUnit(data?.energyUnit)) setEnergyUnit(data.energyUnit);
        if (typeof data?.tdeeProfile?.age === "number" && Number.isFinite(data.tdeeProfile.age)) {
          setTdeeAge(String(Math.round(data.tdeeProfile.age)));
        }
        if (typeof data?.tdeeProfile?.heightCm === "number" && Number.isFinite(data.tdeeProfile.heightCm)) {
          setTdeeHeightCm(String(data.tdeeProfile.heightCm));
        }
        if (data?.tdeeProfile?.sex === "female" || data?.tdeeProfile?.sex === "male") {
          setTdeeSex(data.tdeeProfile.sex);
        }
        const savedTdeeProfile = data?.tdeeProfile;
        if (savedTdeeProfile?.activity in TDEE_ACTIVITY_MULTIPLIERS) {
          setTdeeActivity(savedTdeeProfile.activity as TdeeActivity);
        }
        applyBodyCompositionState(compositionProfile, resolvedWeightUnit);
        loadedProfileUidRef.current = user.uid;
      } catch (e) {
        if (cancelled) return;
        setProfileLoadFailed(true);
        if (!isExpectedOfflineError(e)) console.log("Could not load Profile", e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    });
    return () => { cancelled = true; unsub(); };
  }, [applyBodyCompositionState, refreshHealthConnectStatus, isOffline, networkReady, profileLoadAttempt]);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    void (async () => {
      try {
        const preferences = await getHealthSyncPreferences(uid);
        if (!cancelled && auth.currentUser?.uid === uid) {
          setHealthAccess({ uid, preferences });
        }
      } catch (error) {
        console.log("Failed to load health sync consent state", error);
        if (!cancelled && auth.currentUser?.uid === uid) setHealthLoadFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, healthLoadAttempt]);

  useFocusEffect(
    useCallback(() => {
      if (!uid) return;
      setHealthFeedback(null);
      void refreshHealthConnectStatus();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") {
          setHealthFeedback(null);
          void refreshHealthConnectStatus();
        }
      });
      return () => subscription.remove();
    }, [uid, refreshHealthConnectStatus])
  );

  useFocusEffect(
    useCallback(() => {
      if (!uid || !networkReady || isOffline) return;
      if (Date.now() - lastProfileHealthRefreshAtRef.current >= 60_000) {
        profileFocusTaskRef.current?.cancel();
        profileFocusTaskRef.current = scheduleAfterInteractions(() => runProfileRefresh(async () => {
          const sleepProfile = await getSleepProfile(uid);
          if (auth.currentUser?.uid !== uid) return;
          setLastSleepSyncAt(sleepProfile.lastSyncedAt);
          lastProfileHealthRefreshAtRef.current = Date.now();
        }, (error) => console.log("Could not refresh Profile health data", error)));
      }
      return () => profileFocusTaskRef.current?.cancel();
    }, [uid, isOffline, networkReady])
  );

  useEffect(() => {
    if (!loading && !profileLoadFailed && initialSnapshot == null) {
      // Wait until all initial profile and auto-sync state updates settle before enabling the leave guard.
      const task = scheduleAfterInteractions(() => setInitialSnapshot(latestSnapshotRef.current));
      return task.cancel;
    }
  }, [loading, profileLoadFailed, initialSnapshot, currentSnapshot]);

  const healthConnectMessage = () => {
    if (healthLoadFailed) return "Couldn't load your sync choices.";
    if (deviceHealth === "failed") return "Couldn't check Health Connect access.";
    if (!healthConsentLoaded || !healthSnapshot) return "Checking settings...";
    if (isOffline) return "Reconnect before syncing.";
    if (healthAvailability === "provider_update_required") return "Update Health Connect to sync.";
    if (healthAvailability === "unavailable") return "Health Connect is unavailable on this device.";
    if (healthAvailability === "unsupported") return "Health sync requires Android.";
    return null;
  };

  const handleOpenPlayStore = async () => {
    if (Platform.OS === "android" && Number(Platform.Version) >= 34) {
      try { await Linking.sendIntent("android.health.connect.action.HEALTH_HOME_SETTINGS"); return; }
      catch { /* Fall back to provider installation/update guidance. */ }
    }
    const url = "https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata";
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      setHealthFeedback("Unable to open Play Store on this device.");
      return;
    }
    await Linking.openURL(url);
  };

  const updateHealthChoice = async (type: HealthSyncType, enabled: boolean) => {
    if (!uid || auth.currentUser?.uid !== uid || !healthConsentLoaded || healthChoiceSavingRef.current) return;
    const previous = healthAccess;
    const next = { ...(healthPreferences ?? healthSyncOff), [type]: enabled };
    healthChoiceSavingRef.current = true;
    setHealthChoiceSaving(true);
    setHealthFeedback(null);
    setHealthAccess({ uid, preferences: next });
    try {
      await saveHealthSyncPreferences(uid, next);
      if (auth.currentUser?.uid !== uid) return;
      setPendingHealthType(null);
      setReviewHealthAccessInSettings(false);
      if (type === "steps" && !enabled) void refreshSteps();
    } catch {
      if (auth.currentUser?.uid === uid) {
        setHealthAccess(previous);
        if (pendingHealthType) showAppAlert("Couldn't save sync choice", "Please try again.");
        else setHealthFeedback("Couldn't save your sync choice. Please try again.");
      }
    } finally {
      healthChoiceSavingRef.current = false;
      setHealthChoiceSaving(false);
    }
  };

  const handleHealthToggle = (type: HealthSyncType, enabled: boolean) => {
    if (enabled && !healthPreferences) setPendingHealthType(type);
    else void updateHealthChoice(type, enabled);
  };

  // The pilot opens the requested section directly. The continuous page scrolls to it.
  useEffect(() => {
    if (!pilot || !focused || loading) return;
    if (!(params.guideProfile || params.guideHealth || params.openTraining || params.openNutrition || params.openHealth)) return;
    // Navigation is visible work. Do not wait for background refreshes to go idle.
    const frame = requestAnimationFrame(() => {
      setDetail(params.guideProfile ? null : params.guideHealth ? "health" : params.openTraining ? "training"
        : params.openNutrition ? "nutrition" : "health");
      router.setParams({ guideProfile: undefined, guideHealth: undefined, openTraining: undefined,
        openNutrition: undefined, openHealth: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [pilot, focused, loading, params.guideProfile, params.guideHealth, params.openTraining, params.openNutrition, params.openHealth, router]);

  useEffect(() => {
    if (pilot || !focused) return;
    if (
      loading ||
      !healthConsentLoaded ||
      !params.openHealth || !!params.openTraining || !!params.guideHealth ||
      openedHealthFromRouteRef.current === params.openHealth
    ) {
      return;
    }

    openedHealthFromRouteRef.current = params.openHealth;
    const task = scheduleAfterInteractions(() => {
      profileScrollRef.current?.scrollTo({
        y: Math.max(0, healthSyncYRef.current - 12),
        animated: true,
      });
    });
    return task.cancel;
  }, [pilot, focused, healthConsentLoaded, loading, params.openHealth, params.openTraining, params.guideHealth]);

  useEffect(() => {
    if (pilot || !focused) return;
    if (loading || nutritionSectionY == null || !params.openNutrition) return;
    const task = scheduleAfterInteractions(() => {
      profileScrollRef.current?.scrollTo({ y: Math.max(0, nutritionSectionY - 12), animated: true });
      router.setParams({ openNutrition: undefined });
    });
    return task.cancel;
  }, [pilot, focused, loading, nutritionSectionY, params.openNutrition, router]);

  // Guide selection reveals the real section without requesting access.
  useEffect(() => {
    if (pilot || !focused) return;
    if (loading || (!params.guideHealth && !params.guideProfile) || (params.guideHealth && healthSectionY == null)) return;
    const task = scheduleAfterInteractions(() => {
      profileScrollRef.current?.scrollTo({ y: params.guideHealth ? Math.max(0, (healthSectionY ?? 0) - 12) : 0, animated: true });
      router.setParams({ guideHealth: undefined, guideProfile: undefined });
    });
    return task.cancel;
  }, [pilot, focused, loading, healthSectionY, params.guideHealth, params.guideProfile, router]);

  useEffect(() => {
    if (pilot || !focused) return;
    if (loading || trainingSectionY == null || !params.openTraining || openedTrainingFromRouteRef.current === params.openTraining) return;
    const task = scheduleAfterInteractions(() => {
      openedTrainingFromRouteRef.current = params.openTraining ?? null;
      pendingHealthFeedbackRef.current = false;
      if (feedbackFrameRef.current !== null) cancelAnimationFrame(feedbackFrameRef.current);
      profileScrollRef.current?.scrollTo({ y: Math.max(0, trainingSectionY - 12), animated: true });
      router.setParams({ openTraining: undefined, openHealth: undefined });
    });
    return task.cancel;
  }, [pilot, focused, loading, params.openTraining, router, trainingSectionY]);

  const clearHealthConsentAccepted = useCallback(async () => {
    if (!uid || auth.currentUser?.uid !== uid || healthChoiceSavingRef.current) return;
    healthChoiceSavingRef.current = true;
    setHealthChoiceSaving(true);
    try {
      await clearHealthSyncConsent(uid);
      if (auth.currentUser?.uid !== uid) return;
      setHealthAccess({ uid, preferences: null });
      setReviewHealthAccessInSettings(false);
      void refreshSteps();
      setHealthFeedback("Disconnected on this device. Previously saved records are kept.");
    } catch {
      if (auth.currentUser?.uid === uid) setHealthFeedback("Couldn't disconnect. Please try again.");
    } finally {
      healthChoiceSavingRef.current = false;
      setHealthChoiceSaving(false);
    }
  }, [uid, refreshSteps]);

  const handleManageHealthPermissions = useCallback(async () => {
    if (!uid || auth.currentUser?.uid !== uid) return;
    setHealthLoading(true);
    setHealthFeedback(null);
    const report = (message: string) => {
      if (auth.currentUser?.uid === uid) setHealthFeedback(message);
    };
    try {
      const preferences = await getHealthSyncPreferences(uid) ?? healthSyncOff;
      if (auth.currentUser?.uid !== uid) return;
      let result: Awaited<ReturnType<typeof manageHealthReadPermissions>>;
      if (reviewHealthAccessInSettings || !Object.values(preferences).some(Boolean) || healthAvailability !== "available") {
        if (supportsSilentSamsungReads() && healthAvailability !== "available" && preferences.bodyComposition && !healthSnapshot?.samsung
          && await requestSamsungHealthBodyCompositionPermission().catch(() => false)) {
          await refreshHealthConnectStatus();
          return;
        }
        if (auth.currentUser?.uid !== uid) return;
        const opened = await openHealthConnectAppPermissionsScreen();
        result = opened === null ? "canceled" : opened ? "settings_opened" : "unavailable";
      } else {
        const healthConnect = await import("react-native-health-connect");
        await healthConnect.initialize();
        if (auth.currentUser?.uid !== uid) return;
        const requested = getEnabledHealthReadPermissions(preferences);
        result = await manageHealthReadPermissions(healthConnect, openHealthConnectAppPermissionsScreen, requested);
        if (auth.currentUser?.uid !== uid) return;
        if (supportsSilentSamsungReads() && result === "granted" && preferences.bodyComposition && !healthSnapshot?.samsung) {
          await requestSamsungHealthBodyCompositionPermission().catch(() => false);
        }
      }
      if (auth.currentUser?.uid !== uid) return;
      if (result === "incomplete") {
        setReviewHealthAccessInSettings(true);
      } else if (result === "unavailable") {
        setReviewHealthAccessInSettings(true);
        report(`Couldn't open Health Connect. In Android Settings, search for Health Connect, then choose App permissions → ${applicationName || "Lastrep"}.`);
      }
      await refreshHealthConnectStatus();
    } catch {
      if (auth.currentUser?.uid === uid) {
        setReviewHealthAccessInSettings(true);
        report("Couldn't open the permission chooser. Tap Health Connect permissions again to review access.");
      }
    } finally {
      if (auth.currentUser?.uid === uid) setHealthLoading(false);
    }
  }, [healthSnapshot, healthAvailability, refreshHealthConnectStatus, reviewHealthAccessInSettings, uid]);

  const handleDisconnectHealth = useCallback(() => {
    showAppDialog({
      title: "Disconnect health sync",
      message:
        "Stop future health-data reads on this device. Previously saved account records will remain. To revoke device permissions too, use Health Connect permissions separately.",
      buttonLayout: "vertical",
      buttons: [
        {
          text: "Disconnect in Lastrep",
          role: "destructive",
          onPress: () => {
            void clearHealthConsentAccepted();
          },
        },
        { text: "Cancel", role: "cancel" },
      ],
    });
  }, [clearHealthConsentAccepted]);

  const applyEnergyUnit = (nextUnit: EnergyUnit) => {
    if (nextUnit === energyUnit) return;
    const convertText = (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return raw;
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed)) return raw;
      return String(Math.round(convertEnergyValue(parsed, energyUnit, nextUnit)));
    };
    setCutCalories((previous) => convertText(previous));
    setMaintainCalories((previous) => convertText(previous));
    setBulkCalories((previous) => convertText(previous));
    setEnergyUnit(nextUnit);
  };

  const applyWeightUnit = (nextUnit: WeightUnit) => {
    if (nextUnit === weightUnit) return;
    const convertText = (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return raw;
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed)) return raw;
      const kgValue = convertWeightUnitToKg(parsed, weightUnit);
      return `${Math.round(convertKgToWeightUnit(kgValue, nextUnit) * 100) / 100}`;
    };
    setBodyWeight((previous) => convertText(previous));
    setMuscleMass((previous) => convertText(previous));
    setLeanMass((previous) => convertText(previous));
    setWeightUnit(nextUnit);
  };

  const handlePickProfilePhoto = useCallback(async () => {
    setPhotoActionMenuVisible(false);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showAppAlert("Permission required", "Allow photo library access to choose a profile photo.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]?.uri) return;
    if ((result.assets[0].fileSize ?? 0) > 6 * 1024 * 1024) {
      showAppAlert("Photo too large", "Choose a photo smaller than 6 MB.");
      return;
    }
    setProfilePhotoUri(result.assets[0].uri);
  }, []);

  const handleRemoveProfilePhoto = useCallback(() => {
    setPhotoActionMenuVisible(false);
    setProfilePhotoUri("");
  }, []);

  const handleSyncHealthConnectData = useCallback(async () => {
    if (!uid) return;
    if (isOffline) {
      setHealthFeedback("You're offline. Reconnect to sync health data.");
      return;
    }
    setHealthLoading(true);
    setHealthFeedback(null);
    try {
      const preferences = await getHealthSyncPreferences(uid) ?? healthSyncOff;
      if (auth.currentUser?.uid !== uid) return;
      const { grants, samsung } = await readHealthAccess();
      if (auth.currentUser?.uid !== uid) return;
      const sleepGranted = preferences.sleep && grants.sleep;
      const stepsGranted = preferences.steps && grants.steps;
      const samsungBodyGranted = preferences.bodyComposition && samsung;
      const healthConnectBodyGrantedNext = preferences.bodyComposition && !samsung && grants.bodyComposition;
      if (!sleepGranted && !samsungBodyGranted && !healthConnectBodyGrantedNext && !stepsGranted) {
        setHealthFeedback(
          "Permissions are required before syncing health data. Use Health Connect permissions to review access, then try again."
        );
        await refreshHealthConnectStatus();
        return;
      }

      if (auth.currentUser?.uid !== uid) return;
      const [sleepResult, bodyResult, stepsResult] = await Promise.all([
        !preferences.sleep ? null : sleepGranted ? syncSleepFromHealthConnect(uid) : { status: "permission_denied" as const },
        !preferences.bodyComposition ? null : samsungBodyGranted
          ? syncBodyCompositionFromSamsungHealth(uid)
          : healthConnectBodyGrantedNext
            ? syncBodyCompositionFromHealthConnect(uid)
            : Promise.resolve({ status: "permission_denied" as const }),
        preferences.steps ? refreshSteps(true) : null,
      ]);

      if (auth.currentUser?.uid !== uid) return;
      if (sleepResult?.status === "success" || sleepResult?.status === "no_data") {
        const sleepProfile = await getSleepProfile(uid);
        if (auth.currentUser?.uid !== uid) return;
        setLastSleepSyncAt(sleepProfile.lastSyncedAt);
      }


      const messages: string[] = [];
      if (sleepResult?.status === "success") {
        messages.push("Sleep synced.");
      } else if (sleepResult?.status === "no_data") {
        messages.push("No new sleep data found.");
      } else if (sleepResult?.status === "permission_denied") {
        messages.push("Sleep permission missing.");
      } else if (sleepResult?.status === "error") {
        messages.push("Couldn't sync sleep. Check access and try again.");
      }

      if (bodyResult?.status === "success") {
        messages.push(
          samsungBodyGranted
            ? "Body composition synced from Samsung Health."
            : "Body composition synced from Health Connect."
        );
      } else if (bodyResult?.status === "unchanged") {
        messages.push("Body composition is up to date.");
      } else if (bodyResult?.status === "no_data") {
        messages.push("No body composition data found.");
      } else if (bodyResult?.status === "permission_denied") {
        messages.push("Body composition permission missing.");
      } else if (bodyResult?.status === "error") {
        messages.push("Couldn't sync body composition. Check access and try again.");
      }
      if (stepsResult?.status === "ready") messages.push(stepsResult.snapshot?.steps == null ? "No step data found today." : "Steps updated.");
      else if (stepsResult?.status === "permission" || stepsResult?.status === "disconnected") messages.push("Steps access is off.");
      else if (stepsResult?.status === "error") messages.push("Couldn't sync steps. Try again.");
      if (messages.length === 0) {
        messages.push("Nothing was synced.");
      }
      if (bodyResult?.status === "no_data" || sleepResult?.status === "no_data" ||
          (stepsResult?.status === "ready" && stepsResult.snapshot?.steps == null)) {
        messages.push(missingHealthDataHelp);
      }
      setHealthFeedback(messages.join(" "));
      await refreshHealthConnectStatus();
    } catch {
      if (auth.currentUser?.uid === uid) setHealthFeedback("Couldn't sync health data. Please try again.");
    } finally {
      setHealthLoading(false);
    }
  }, [isOffline, refreshHealthConnectStatus, uid, refreshSteps]);

  const save = useCallback(async (): Promise<boolean> => {
    if (!uid || savingProfileRef.current) return false;
    // The connectivity-driven notice owns offline feedback; do not persist it as a save result.
    if (isOffline) return false;
    const validationError = (["body", "nutrition", "sleep", "tdee"] as const).map((section) => validateProfileEditor(section, buildSnapshot(), initialSnapshot ?? undefined)).find(Boolean);
    if (validationError) { showAppAlert("Check your entries", validationError); return false; }
    setSaveFeedback(null);
    const fields = [
      { label: "Cut", value: cutCalories },
      { label: "Maintain", value: maintainCalories },
      { label: "Bulk", value: bulkCalories },
    ] as const;

    const parsedTargets = { ...DEFAULT_CALORIE_TARGETS_BY_DIET_PHASE };
    for (const field of fields) {
      const trimmed = field.value.trim();
      if (!trimmed) continue;

      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        showAppAlert(
          "Invalid calorie target",
          `${field.label} calories must be a positive number or left blank.`
        );
        return false;
      }

      const kcalValue = energyUnit === "kJ" ? parsed / KCAL_TO_KJ : parsed;
      parsedTargets[field.label] = Math.round(kcalValue);
    }

    const parsedSleepTarget = Number(sleepTargetHours.trim());
    if (!Number.isFinite(parsedSleepTarget) || parsedSleepTarget <= 0 || parsedSleepTarget > 24) {
      showAppAlert("Invalid sleep target", "Sleep target must be a number between 0 and 24.");
      return false;
    }
    const parsedProteinTarget = proteinTargetGrams.trim()
      ? Number(proteinTargetGrams.trim())
      : null;
    if (
      parsedProteinTarget != null &&
      (!Number.isFinite(parsedProteinTarget) || parsedProteinTarget <= 0)
    ) {
      showAppAlert("Invalid protein target", "Protein target must be a positive number or blank.");
      return false;
    }
    const parseOptionalBodyMetric = (raw: string, label: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return null;
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed) || parsed < 0) {
        showAppAlert("Invalid body composition", `${label} must be a positive number or blank.`);
        return Number.NaN;
      }
      return label === "Body weight" ? parsed : Math.round(parsed * 10) / 10;
    };
    const parsedWeight = parseOptionalBodyMetric(bodyWeight, "Body weight");
    if (Number.isNaN(parsedWeight)) return false;
    const parsedBodyFat = parseOptionalBodyMetric(bodyFatPercent, "Body fat %");
    if (Number.isNaN(parsedBodyFat)) return false;
    const parsedMuscleMass = parseOptionalBodyMetric(muscleMass, "Muscle mass");
    const parsedLeanMass = parseOptionalBodyMetric(leanMass, "Lean body mass");
    if (Number.isNaN(parsedLeanMass)) return false;
    const nextLeanMassKg = parsedLeanMass == null ? null : convertWeightUnitToKg(parsedLeanMass, weightUnit);
    if (Number.isNaN(parsedMuscleMass)) return false;
    const nextWeightKg =
      typeof parsedWeight === "number" ? convertWeightUnitToKg(parsedWeight, weightUnit) : null;
    const nextMuscleMassKg =
      typeof parsedMuscleMass === "number"
        ? convertWeightUnitToKg(parsedMuscleMass, weightUnit)
        : null;
    const parsedTdeeAge = Number(tdeeAge.trim());
    const parsedTdeeHeightCm = Number(tdeeHeightCm.trim());
    if (
      (tdeeAge.trim() || tdeeHeightCm.trim()) &&
      (!Number.isFinite(parsedTdeeAge) || parsedTdeeAge < 13 || parsedTdeeAge > 100 || !Number.isFinite(parsedTdeeHeightCm) || parsedTdeeHeightCm < 100 || parsedTdeeHeightCm > 250)
    ) {
      showAppAlert("Invalid TDEE inputs", `Enter an age from 13 to 100 and a height from ${tdeeHeightRangeLabel(heightUnit)}.`);
      return false;
    }

    let stagedPhotoPath: string | null = null;
    let photoCommitted = false;
    const previousPhoto = initialSnapshot ? (JSON.parse(initialSnapshot) as ProfileSnapshot).profilePhotoUri : "";
    const needsPhotoCommit = !cloudPhotoPath(profilePhotoUri) && (!!profilePhotoUri || previousPhoto !== profilePhotoUri);
    let savedPhotoReference = profilePhotoUri;
    const sectionsToSave = profileSaveSections(buildSnapshot(), initialSnapshot);
    savingProfileRef.current = true;
    setSavingProfile(true);
    try {
      if (needsPhotoCommit && profilePhotoUri) {
        setSaveFeedback("Uploading photo...");
        if (sectionsToSave.photoOnly) {
          savedPhotoReference = await saveProfilePhotoOnly(uid, profilePhotoUri);
          photoCommitted = true;
        } else {
          stagedPhotoPath = await stageProfilePhoto(uid, profilePhotoUri);
        }
      }
      setSaveFeedback("Saving profile...");
      const profilePayload: Record<string, unknown> = {
        goal,
        nickname: nickname.trim(),
        description: profileDescription.trim(),
        weightUnit,
        distanceUnit,
        heightUnit,
        energyUnit,
        effortScale,
        availabilityDays,
        availability: `${availabilityDays}`,
        tdeeProfile:
          tdeeAge.trim() && tdeeHeightCm.trim()
            ? { age: Math.round(parsedTdeeAge), heightCm: Math.round(parsedTdeeHeightCm * 10) / 10, sex: tdeeSex, activity: tdeeActivity }
            : null,
      };
      const phaseChanges = {
        ...(trainingPhaseEdit ? { trainingPhase: JSON.parse(trainingPhaseEdit) as PhaseEdit } : trainingPhase !== initialTrainingPhase ? { trainingPhase } : {}),
        ...(dietPhaseEdit ? { dietPhase: JSON.parse(dietPhaseEdit) as PhaseEdit } : dietPhase !== initialDietPhase ? { dietPhase } : {}),
      };
      const savedPhases = sectionsToSave.profile
        ? await saveUserPhases(uid, phaseChanges, profilePayload)
        : null;
      if (initialSnapshot && JSON.stringify(normalizeMealLabels((JSON.parse(initialSnapshot) as ProfileSnapshot).mealLabels)) !== JSON.stringify(normalizeMealLabels(mealLabels))) {
        // Replace the map, rather than deep-merge names that a reset removed.
        await updateDoc(doc(db, "users", uid), { mealLabels: normalizeMealLabels(mealLabels) });
      }
      if (sectionsToSave.sleep) await setDoc(
        doc(db, "users", uid),
        { sleepSettings: { targetHours: Math.round(parsedSleepTarget * 10) / 10 } },
        { merge: true }
      );
      if (sectionsToSave.nutrition) await saveNutritionProfile(
        uid,
        parsedTargets,
        parsedProteinTarget == null ? null : Math.round(parsedProteinTarget)
      );
      const bodyCompositionUpdates: {
        weightKg?: number | null;
        bodyFatPercent?: number | null;
        skeletalMuscleMassKg?: number | null;
        leanBodyMassKg?: number | null;
      } = {};
      const savedDraft = initialSnapshot ? JSON.parse(initialSnapshot) as ProfileSnapshot : null;
      const hasMetricChanged = (field: "bodyWeight" | "bodyFatPercent" | "muscleMass" | "leanMass", raw: string) =>
        profileMeasurementChanged(raw, savedDraft?.[field], savedDraft?.weightUnit ?? weightUnit, weightUnit, field !== "bodyFatPercent");
      if (
        hasMetricChanged("bodyWeight", bodyWeight)
      ) {
        bodyCompositionUpdates.weightKg = nextWeightKg;
      }
      if (hasMetricChanged("bodyFatPercent", bodyFatPercent)) {
        bodyCompositionUpdates.bodyFatPercent = parsedBodyFat;
      }
      if (hasMetricChanged("muscleMass", muscleMass)) {
        bodyCompositionUpdates.skeletalMuscleMassKg = nextMuscleMassKg;
      }
      if (hasMetricChanged("leanMass", leanMass)) bodyCompositionUpdates.leanBodyMassKg = nextLeanMassKg;
      if (Object.keys(bodyCompositionUpdates).length > 0) {
        await saveManualBodyCompositionEntry(uid, bodyCompositionUpdates);
        await refreshBodyComposition(uid, weightUnit);
      }
      if (needsPhotoCommit && !photoCommitted) {
        setSaveFeedback("Finalizing photo...");
        savedPhotoReference = await commitProfilePhoto(uid, stagedPhotoPath);
        photoCommitted = true;
      }
      if (needsPhotoCommit) setProfilePhotoUri(savedPhotoReference);
      setInitialTrainingPhase(trainingPhase);
      setInitialDietPhase(dietPhase);
      if (savedPhases) {
        setPhaseData(savedPhases);
      }
      setSaveFeedback("Changes saved.");
      setTrainingPhaseEdit(""); setDietPhaseEdit("");
      setInitialSnapshot(JSON.stringify({ ...JSON.parse(snapshotWithPhoto(buildSnapshot(), savedPhotoReference)), trainingPhaseEdit: "", dietPhaseEdit: "" }));
      return true;
    } catch (error) {
      if (stagedPhotoPath && !photoCommitted) {
        await discardProfilePhotoUpload(uid, stagedPhotoPath).catch(() => undefined);
      }
      console.log("Failed to save profile", error);
      setSaveFeedback(null);
      showAppAlert("Save failed", "Couldn't finish saving your changes. Your previous photo is kept if the new photo wasn't saved. Check your connection and try again.");
      return false;
    } finally {
      savingProfileRef.current = false;
      setSavingProfile(false);
    }
  }, [
    uid,
    isOffline,
    cutCalories,
    maintainCalories,
    bulkCalories,
    energyUnit,
    sleepTargetHours,
    proteinTargetGrams,
    goal,
    nickname,
    profileDescription,
    profilePhotoUri,
    initialSnapshot,
    trainingPhase,
    dietPhase,
    trainingPhaseEdit,
    dietPhaseEdit,
    weightUnit,
    distanceUnit,
    effortScale,
    mealLabels,
    heightUnit,
    availabilityDays,
    initialTrainingPhase,
    initialDietPhase,
    bodyWeight,
    bodyFatPercent,
    muscleMass,
    leanMass,
    tdeeAge,
    tdeeHeightCm,
    tdeeSex,
    tdeeActivity,
    buildSnapshot,
    refreshBodyComposition,
  ]);

  const disablePrevention = usePreventRemove(focused && (savingProfile || hasUnsavedChanges), ({ repeat }) => {
    if (savingProfileRef.current || blurPromptOpenRef.current) return;
    blurPromptOpenRef.current = true;
    showAppDialog({
      title: "Unsaved changes",
      message: "Save your Profile changes before leaving?",
      buttonLayout: "vertical",
      buttons: [
        {
          text: "Save and leave",
          variant: "primary",
          role: "default",
          onPress: () => {
            blurPromptOpenRef.current = false;
            void (async () => {
              const ok = await save();
              if (!ok) return;
              repeat();
            })();
          },
        },
        {
          text: "Discard and leave",
          variant: "secondary",
          role: "destructive",
          onPress: () => {
            blurPromptOpenRef.current = false;
            if (initialSnapshot) {
              restoreFromSnapshot(initialSnapshot);
            }
            repeat();
          },
        },
        {
          text: "Keep editing",
          role: "cancel",
          onPress: () => {
            blurPromptOpenRef.current = false;
          },
        },
      ],
    });
  });

  const navigateBack = useCallback((destination?: Href | null) => {
    disablePrevention();
    if (destination) {
      router.replace(destination);
      return;
    }
    if (returnTo) {
      router.replace(returnTo as Href);
      return;
    }
    router.replace("/home");
  }, [disablePrevention, router, returnTo]);

  const attemptLeave = useCallback((destination?: Href | null) => {
    if (savingProfileRef.current) return;
    if (!hasUnsavedChanges) {
      navigateBack(destination);
      return;
    }
    showAppDialog({
      title: "Unsaved changes",
      message: "Save your Profile changes before leaving?",
      buttonLayout: "vertical",
      buttons: [
        {
          text: "Save and leave",
          variant: "primary",
          role: "default",
          onPress: () => {
            void (async () => {
              const ok = await save();
              if (ok) navigateBack(destination);
            })();
          },
        },
        {
          text: "Discard and leave",
          variant: "secondary",
          role: "destructive",
          onPress: () => {
            if (initialSnapshot) {
              restoreFromSnapshot(initialSnapshot);
            }
            navigateBack(destination);
          },
        },
        { text: "Keep editing", role: "cancel" },
      ],
    });
  }, [hasUnsavedChanges, initialSnapshot, navigateBack, restoreFromSnapshot, save]);

  const handleGoBack = () => {
    if (pilot && detail) { setDetail(null); return; }
    attemptLeave();
  };

  useEffect(() => {
    setProfileLeaveGuard({
      // Dispatch from Profile. Preloaded destination tabs cannot navigate while unfocused.
      navigateToTab: (name) => {
        if (navigation.isFocused() && auth.currentUser?.uid === uid) navigation.navigate(name);
      },
      hasUnsavedChanges,
      isSaving: () => savingProfileRef.current,
      save,
      discard: () => {
        if (initialSnapshot) {
          restoreFromSnapshot(initialSnapshot);
        }
      },
    });
    return () => {
      clearProfileLeaveGuard();
    };
  }, [hasUnsavedChanges, initialSnapshot, navigation, restoreFromSnapshot, save, uid]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (pendingHealthType) {
          if (!healthChoiceSavingRef.current) setPendingHealthType(null);
          return true;
        }
        if (photoActionMenuVisible) {
          setPhotoActionMenuVisible(false);
          return true;
        }
        if (pilot && detail) setDetail(null);
        else attemptLeave();
        return true;
      });
      return () => sub.remove();
    }, [attemptLeave, pendingHealthType, photoActionMenuVisible, pilot, detail])
  );

  const syncChoices = healthPreferences ?? healthSyncOff;
  const healthSwitchDisabled = !healthConsentLoaded || healthChoiceSaving || healthLoading || Platform.OS !== "android";
  const healthSyncRows = (["sleep", "bodyComposition", "steps"] as const).map(type => ({
    type, granted: healthSnapshot?.grants[type] ?? false,
  }));
  const hasEnabledHealthSync = healthSyncRows.some(({ type }) => syncChoices[type]);
  const canSyncEnabledType = healthSyncRows.some(({ type, granted }) => syncChoices[type] && granted);

  const latestBodyCompositionLabel = formatBodyCompositionTimestamp(
    bodyCompositionEffective.recordedAt
  );
  const latestBodyCompositionSource = formatBodyCompositionSource(
    bodyCompositionEffective.source,
    bodyCompositionEffective.originLabel
  );
  const bodyCompositionHistory = bodyCompositionProfile?.history ?? [];
  const visibleBodyCompositionHistory = bodyHistoryExpanded
    ? bodyCompositionHistory.slice(0, 8)
    : bodyCompositionHistory.slice(0, 3);
  const weightEntry = bodyCompositionHistory.find(entry => entry.weightKg != null);
  const weightDate = weightEntry?.recordedAt && formatWeightForUnit(weightEntry.weightKg, weightUnit) === bodyWeight
    ? weightEntry.recordedAt.toDate().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : null;
  const entitlement = useEntitlement(!!uid, uid);
  const username = sharing.uid === uid ? sharing.settings.username : "";
  const displayName = username || nickname.trim();
  const calories = { Cut: cutCalories, Maintain: maintainCalories, Bulk: bulkCalories }[dietPhase];
  const enabledRows = healthSyncRows.filter(({ type }) => syncChoices[type]);
  const needsPermission = enabledRows.some(row => !row.granted);
  const healthSummary = healthLoadFailed ? "Check settings again" : !healthConsentLoaded ? "Checking settings..." : !enabledRows.length ? "Set up health sync"
    : deviceHealth === "failed" ? "Check access again"
    : !healthSnapshot ? "Checking access..."
    : needsPermission ? "Review permissions"
    : enabledRows.map(({ type }) => healthSyncLabels[type]).join(" \u00b7 ") + " on";
  const plan = entitlement.state === "loading" ? "Checking access" : entitlement.isSubscribed ? "Premium" : "Free";
  const openEditor = (section: ProfileEditor, focus?: string) => {
    setEditorError(null);
    setAppliedTdeeEstimate(null);
    if (section === "tdee") setTdeeHeightImperial(feetAndInchesFromCm(tdeeHeightCm));
    setEditor({ section, focus, before: buildSnapshot() });
  };
  const changeTdeeImperialHeight = (field: "feet" | "inches", value: string) => {
    const next = { ...tdeeHeightImperial, [field]: value };
    setTdeeHeightImperial(next);
    setTdeeHeightCm(tdeeHeightCmFromFeetAndInches(next.feet, next.inches));
    setEditorError(null);
  };
  const cancelEditor = () => {
    if (!editor) return;
    restoreFromSnapshot(cancelProfileSection(buildSnapshot(), editor.before, editor.section));
    if (editor.section === "tdee") setSaveFeedback(null);
    setEditor(null); setEditorError(null); setPhotoActionMenuVisible(false);
  };
  const acceptEditor = () => {
    if (!editor) return;
    if (editor.section === "tdee" && heightUnit === "ft/in" && !tdeeHeightCm && (tdeeHeightImperial.feet.trim() || tdeeHeightImperial.inches.trim())) {
      setEditorError("Enter whole feet and inches from 0 to less than 12.");
      return;
    }
    const error = validateProfileEditor(editor.section, buildSnapshot(), editor.before);
    if (error) {
      const invalid = profileMetricError(editor.section, buildSnapshot(), editor.before);
      if (invalid) setEditor({ ...editor, focus: invalid.label });
      setEditorError(error);
      return;
    }
    setEditor(null); setEditorError(null);
  };
  const phaseDisplay = (kind: "training" | "diet") => {
    const key = kind === "training" ? "trainingPhase" : "dietPhase";
    const raw = kind === "training" ? trainingPhaseEdit : dietPhaseEdit;
    const draft: PhaseEdit | null = raw ? JSON.parse(raw) : null;
    const week = draft?.startDateKey ? phaseWeekFromDate(draft.startDateKey, new Date(phaseNowMs)) : draft?.week ?? currentPhaseWeek(phaseData, key, phaseNowMs);
    const name = draft ? draft.name || draft.phase : phaseName(phaseData, key);
    if (pilot && week == null) return name;
    return `${name} / ${week == null ? "Week not recorded" : `Week ${week}`}${draft ? " on save" : ""}`;
  };
  const displayValue = (raw: string, unit: string) => raw.trim() ? `${raw} ${unit}` : "Not recorded";
  const titles: Record<ProfileEditor, string> = { identity: pilot ? "Edit profile" : "Photo and bio", training: "Training phase", diet: "Diet phase", availability: "Days available", units: "Units and effort", body: "Body composition", tdee: "TDEE calculator", nutrition: "Nutrition targets", sleep: "Sleep target" };
  const metricField = (label: string, value: string, onChangeText: (text: string) => void, unit: string, placeholder: string) => <ProfileField key={label} inline label={label} value={value} onChangeText={(text) => { setEditorError(null); onChangeText(text); }} unit={unit} placeholder={placeholder} keyboardType="decimal-pad" autoFocus={editor?.focus === label} />;
  const healthTimestamps = [
    ["Last sleep check", lastSleepSyncAt?.toDate(), "Not checked yet"],
    ["Last body measurement import", bodyCompositionProfile?.lastSyncedAt?.toDate(), "Not imported yet"],
  ] as const;

  const calculator = <ProfileSection title="TDEE calculator">
        <ProfileText muted>{tdeeEstimateKcal == null ? "Estimate maintenance calories using your weight, height, age and activity." : `Estimated maintenance / ${Math.round(convertEnergyValue(tdeeEstimateKcal, "kcal", energyUnit))} ${energyUnit} per day`}</ProfileText>
        <ProfileAction label="Calculate" onPress={() => openEditor("tdee")} />
      </ProfileSection>;

  if (redirectTo) return <Redirect href={redirectTo} />;
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={["top", "left", "right"]}>
    <NotebookHeader compact={pilot} title="Profile" onBack={() => { if (!savingProfile) handleGoBack(); }} action={savingProfile ? "Saving..." : hasUnsavedChanges ? "Save" : undefined} onAction={() => void save()} disabled={loading || savingProfile || !hasUnsavedChanges || initialSnapshot == null} />
      <AppGuideNavigation profileSection={!pilot ? undefined : detail === "health" ? "health" : detail ? "other" : "overview"} />
    {hasUnsavedChanges && !savingProfile && !editor ? <Text accessibilityLiveRegion="polite" style={[styles.helperText, { paddingHorizontal: 20, paddingVertical: 8, color: colors.ink }]}>Unsaved changes</Text> : null}
    {savingProfile ? <View accessibilityLiveRegion="polite" style={{ paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.rule }}><ProfileText>{saveFeedback ?? "Saving profile..."} Please keep Lastrep open.</ProfileText></View> : null}
    {!savingProfile && !hasUnsavedChanges && saveFeedback === "Changes saved." ? <View style={{ paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.rule }}><Text accessibilityLiveRegion="polite" style={styles.helperText}>✓ Changes saved</Text></View> : null}
    {loading ? <ProfileText>Loading profile...</ProfileText> : profileLoadFailed ? <View style={{ padding: 20, gap: 12 }}><ProfileText muted>Your saved profile has not loaded. Reconnect to load it; no changes have been saved.</ProfileText><ProfileAction label="Retry" disabled={isOffline || !networkReady} onPress={() => setProfileLoadAttempt((attempt) => attempt + 1)} /></View> : <ScrollView key={pilot ? detail ?? "overview" : "continuous"} ref={profileScrollRef} onContentSizeChange={revealHealthFeedback} pointerEvents={savingProfile ? "none" : "auto"} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: pilot ? 24 : 56, gap: pilot ? 14 : 28, width: "100%", maxWidth: 800, alignSelf: "center" }}>
      <AppGuideTip topic="profile" id={saveFeedback === "Changes saved." && !hasUnsavedChanges ? "profile-saved" : "profile-overview"} title={saveFeedback === "Changes saved." && !hasUnsavedChanges ? "Profile changes saved" : "Make Lastrep fit your training"}>{saveFeedback === "Changes saved." && !hasUnsavedChanges ? "Your preferences are saved. Use the guide bar to explore another topic, or keep adjusting your Profile." : "Adjust your training phases, units and daily targets. Tap Save at the top when you are finished."}</AppGuideTip>
      {isOffline ? <Text accessibilityLiveRegion="polite" style={styles.helperText}>Offline. Your edits stay here; reconnect before saving.</Text> : saveFeedback && saveFeedback !== "Changes saved." && !savingProfile ? <Text accessibilityLiveRegion="polite" style={styles.helperText}>{saveFeedback}</Text> : null}
      {pilot && !detail ? <ProfileOverview uid={uid} username={username} displayName={displayName}
        plan={plan} photo={profilePhotoUri} bio={profileDescription}
        onEdit={() => openEditor("identity")} onUsername={() => sharing.openUsername(nickname)} onOpen={setDetail}
        summaries={{
          training: [trainingPhaseEdit ? (JSON.parse(trainingPhaseEdit) as PhaseEdit).name || trainingPhase : phaseName(phaseData, "trainingPhase"), availabilityDays + (availabilityDays === 1 ? " day / week" : " days / week")].join(" \u00b7 "),
          nutrition: !calories && !proteinTargetGrams ? "Set your daily targets" : [dietPhase, calories && calories + " " + energyUnit, proteinTargetGrams && proteinTargetGrams + " g protein"].filter(Boolean).join(" \u00b7 "),
          sleep: sleepTargetHours ? sleepTargetHours + (Number(sleepTargetHours) === 1 ? " hour a night" : " hours a night") : "Set your target",
          body: bodyWeight ? [bodyWeight + " " + weightUnit, weightDate].filter(Boolean).join(" \u00b7 ") : bodyCompositionHistory.length ? "View measurements" : "Add a measurement",
          units: [effortScale.toUpperCase(), weightUnit, distanceUnit, heightUnit, energyUnit].join(" \u00b7 "),
          health: healthSummary,
        }} /> : null}
      {!pilot ? <ProfileSection first title="Identity" action={<ProfileAction label="Edit photo or bio" onPress={() => openEditor("identity")} />}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
          <ProfilePhoto fallbackBackgroundColor={colors.subtle} fallbackTextColor={colors.ink} fallbackFontFamily={notebookFonts.semibold} uid={uid} reference={profilePhotoUri} initial={displayName.charAt(0).toUpperCase() || "L"} style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.subtle }} contentFit="cover" />
          <View style={{ flex: 1, gap: 8 }}><Text style={{ fontFamily: notebookFonts.editorial, fontSize: 28, color: colors.ink }}>{displayIdentity({ username, nickname }, "Your profile")}</Text><Text style={{ fontFamily: notebookFonts.semibold, fontSize: 13, color: colors.ink, alignSelf: "flex-start", borderWidth: 1, borderColor: colors.border, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4 }}>{plan}</Text>{profileDescription ? <ProfileText muted>{profileDescription}</ProfileText> : null}</View>
        </View>
        <ProfileRow label="Username" value={username ? "Change username" : "Choose username"} onPress={() => sharing.openUsername(nickname)} />
      </ProfileSection> : null}
      {(!pilot || detail === "training") ? <View onLayout={(event) => setTrainingSectionY(event.nativeEvent.layout.y)}>
      <ProfileSection first={pilot} title="Training">
        <ProfileRow wideValue label="Training phase" value={phaseDisplay("training")} onPress={() => openEditor("training")} />
        <ProfileRow wideValue label="Diet phase" value={phaseDisplay("diet")} onPress={() => openEditor("diet")} />
        <ProfileRow label="Availability" value={`${availabilityDays} days / week`} onPress={() => openEditor("availability")} />
      </ProfileSection>
      </View> : null}
      {(!pilot || detail === "units") ? <ProfileSection first={pilot} title="Units">
        <ProfileRow label="Exercise effort" value={effortScale.toUpperCase()} onPress={() => openEditor("units", "Exercise effort")} />
        <ProfileRow label="Weight" value={weightUnit} onPress={() => openEditor("units", "Weight")} />
        <ProfileRow label="Distance" value={distanceUnit} onPress={() => openEditor("units", "Distance")} />
        <ProfileRow label="Height" value={heightUnit} onPress={() => openEditor("units", "Height")} />
        <ProfileRow label="Food energy" value={energyUnit} onPress={() => openEditor("units", "Food energy")} />
      </ProfileSection> : null}
      {(!pilot || detail === "body") ? <ProfileSection first={pilot} title="Body composition">
        <ProfileRow label="Weight" value={displayValue(bodyWeight, weightUnit)} onPress={() => openEditor("body", "Weight")} />
        <ProfileRow label="Body fat" value={displayValue(bodyFatPercent, "%")} onPress={() => openEditor("body", "Body fat")} />
        <ProfileRow label="Lean body mass" value={displayValue(leanMass, weightUnit)} onPress={() => openEditor("body", "Lean body mass")} help={() => setHelp({ title: "Body composition", message: "Lean body mass is your body weight excluding fat. It includes muscle, organs, bones and water; it is not skeletal muscle mass." })} />
        <ProfileRow label="Skeletal muscle" value={displayValue(muscleMass, weightUnit)} onPress={() => openEditor("body", "Skeletal muscle")} help={() => setHelp({ title: "Body composition", message: "Skeletal muscle mass is the mass of muscles that move your skeleton. It is only part of lean body mass and must not be inferred from a lean-mass reading." })} />
        {!pilot || bodyCompositionEffective.recordedAt ? <ProfileText muted>{latestBodyCompositionSource} / {latestBodyCompositionLabel}</ProfileText> : null}
        {typeof bodyCompositionEffective.legacyMuscleMassKg === "number" ? <ProfileText muted>Older muscle value: {formatWeightForUnit(bodyCompositionEffective.legacyMuscleMassKg, weightUnit)} {weightUnit}. Type unverified; not used as lean or skeletal muscle.</ProfileText> : null}
        <ProfileAction label="View body history" onPress={() => setHistoryVisible(true)} />
      </ProfileSection> : null}
      {!pilot ? calculator : null}
      {(!pilot || detail === "nutrition") ? <View onLayout={event => setNutritionSectionY(event.nativeEvent.layout.y)}>
        <ProfileSection first={pilot} title="Nutrition targets">
          <ProfileRow label="Cut" value={displayValue(cutCalories, energyUnit)} onPress={() => openEditor("nutrition")} />
          <ProfileRow label="Maintain" value={displayValue(maintainCalories, energyUnit)} onPress={() => openEditor("nutrition")} />
          <ProfileRow label="Bulk" value={displayValue(bulkCalories, energyUnit)} onPress={() => openEditor("nutrition")} />
          <ProfileRow label="Protein" value={displayValue(proteinTargetGrams, "g / day")} onPress={() => openEditor("nutrition")} />
        </ProfileSection>
      </View> : null}
      {pilot && detail === "nutrition" ? calculator : null}
      {(!pilot || detail === "sleep") ? <ProfileSection first={pilot} title="Sleep target"><ProfileRow label="Daily target" value={`${sleepTargetHours} hours`} onPress={() => openEditor("sleep")} /></ProfileSection> : null}
      {(!pilot || detail === "health") ? <View onLayout={(event) => { healthSyncYRef.current = event.nativeEvent.layout.y; setHealthSectionY(event.nativeEvent.layout.y); }}>
        <AppGuideTip topic="health" id="health-real" title="Optional health connection">Health Connect lets Lastrep read records shared by other health apps. You can skip this and enter data by hand.</AppGuideTip>
        <ProfileSection first={pilot} title="Health sync" action={<NotebookInfoButton label="About Health sync" onPress={() => setHelp({ title: "Health sync", message: !healthSnapshot ? healthConnectMessage() ?? "" : healthSyncHelp(!!healthPreferences, healthAvailability, applicationName || "Lastrep"), showSyncTimestamps: true })} />}>
          <View accessibilityLiveRegion="polite">
            <ProfileText muted>{healthConnectMessage() ?? healthSetupMessage(enabledRows, reviewHealthAccessInSettings)}</ProfileText>
          </View>
          {healthSyncRows.map(({ type, granted }, index) => {
            const enabled = syncChoices[type];
            const permissionNeeded = enabled && !granted && healthSnapshot?.availability === "available";
            const accessibilityLabel = `Sync ${healthSyncLabels[type].toLowerCase()}`;
            const toggle = <Switch
              accessible={!!healthPreferences}
              importantForAccessibility={healthPreferences ? "yes" : "no"}
              accessibilityLabel={healthPreferences ? accessibilityLabel : undefined}
              accessibilityHint={permissionNeeded ? "Permission needed" : undefined}
              disabled={healthSwitchDisabled}
              value={enabled}
              trackColor={{ false: colors.rule, true: colors.accent }}
              thumbColor={enabled ? colors.onPrimary : colors.muted}
              onValueChange={(value) => handleHealthToggle(type, value)}
            />;
            return <View key={type} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingVertical: 6, borderBottomWidth: index < healthSyncRows.length - 1 ? StyleSheet.hairlineWidth : 0, borderBottomColor: colors.rule }}>
              <View style={{ flex: 1 }}>
                <ProfileText>{healthSyncLabels[type]}</ProfileText>
                {permissionNeeded ? <ProfileText muted>Permission needed</ProfileText> : null}
                {type === "bodyComposition" && bodyCompositionProfile?.lastSyncedAt ? (
                  <ProfileText muted>Last import {bodyCompositionProfile.lastSyncedAt.toDate().toLocaleDateString()}</ProfileText>
                ) : null}
              </View>
              {healthPreferences ? toggle : (
                // Open first-time consent without moving the native switch.
                <Pressable
                  accessibilityLabel={accessibilityLabel}
                  accessibilityRole="switch"
                  accessibilityHint="Opens sync details before you decide"
                  style={{ minHeight: 48, minWidth: 48, justifyContent: "center", alignItems: "center" }}
                  accessibilityState={{ checked: false, disabled: healthSwitchDisabled }}
                  disabled={healthSwitchDisabled}
                  onPress={() => handleHealthToggle(type, true)}
                >
                  <View collapsable={false} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                    {toggle}
                  </View>
                </Pressable>
              )}
            </View>;
          })}
          {healthLoadFailed || deviceHealth === "failed" ? (
            <ProfileAction label="Retry" primary disabled={healthLoading} onPress={() => {
              if (healthLoadFailed) {
                setHealthLoadFailed(false);
                setHealthLoadAttempt(n => n + 1);
              }
              void refreshHealthConnectStatus();
            }} />
          ) : null}
          {healthSnapshot && (healthAvailability === "provider_update_required" || healthAvailability === "unavailable") ? (
            <ProfileAction label="Set up Health Connect" primary disabled={healthLoading} onPress={handleOpenPlayStore} />
          ) : null}
          {healthPreferences && healthSnapshot?.availability === "available" ? (
            <ProfileAction label="Health Connect permissions" primary={needsPermission}
              disabled={healthLoading || healthChoiceSaving} onPress={handleManageHealthPermissions} />
          ) : null}
          {hasEnabledHealthSync && canSyncEnabledType ? <ProfileAction label={healthLoading ? "Working..." : "Sync now"} primary={!needsPermission} disabled={healthLoading || healthChoiceSaving || isOffline} onPress={handleSyncHealthConnectData} /> : null}
          {healthFeedback ? <View accessibilityLiveRegion="polite" onLayout={revealHealthFeedback}><ProfileText muted>{healthFeedback}</ProfileText></View> : null}
          <Pressable accessibilityRole="button" onPress={() => setHelp({ title: "How to connect another health app", message: HEALTH_APP_CONNECTION_HELP })} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
            <Text style={{ color: colors.accent, fontFamily: notebookFonts.semibold, fontSize: 14, textDecorationLine: "underline" }}>How to connect another health app</Text>
          </Pressable>
          {healthPreferences ? <ProfileAction label="Disconnect" disabled={healthLoading || healthChoiceSaving} onPress={handleDisconnectHealth} /> : null}
        </ProfileSection>
      </View> : null}
    </ScrollView>}
    {editor && (editor.section === "training" || editor.section === "diet") ? <PhaseEditor
      key={`${uid}:${editor.section}`} phaseKey={editor.section === "training" ? "trainingPhase" : "dietPhase"}
      current={phaseData} staged draft={(editor.section === "training" ? trainingPhaseEdit : dietPhaseEdit) ? JSON.parse(editor.section === "training" ? trainingPhaseEdit : dietPhaseEdit) : undefined}
      onClose={() => setEditor(null)} onApply={(edit) => {
        if (editor.section === "training") { setTrainingPhase(edit.phase as TrainingPhase); setTrainingPhaseEdit(JSON.stringify(edit)); }
        else { setDietPhase(edit.phase as DietPhase); setDietPhaseEdit(JSON.stringify(edit)); }
        setEditor(null);
      }} /> : null}
    {editor && !sharing.usernameOpen && editor.section !== "training" && editor.section !== "diet" ? <ProfileSheet title={titles[editor.section]} onClose={cancelEditor} footer={<>
      {editorError ? <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ color: colors.danger, fontSize: 16, fontFamily: notebookFonts.body }}>{editorError}</Text> : null}
      {!editorError && editor.section === "tdee" ? <Text accessibilityLiveRegion="polite" style={[styles.helperText, { color: colors.ink }]}>{tdeeEstimateKcal == null
        ? (tdeeWeightKg == null || tdeeWeightKg > 500 ? "Enter a valid weight to see the estimate." : "Enter a valid age and height to see the estimate.")
        : `Estimated maintenance: ${Math.round(convertEnergyValue(tdeeEstimateKcal, "kcal", energyUnit))} ${energyUnit} per day`}</Text> : null}
      {pilot && editor.section === "identity" && <ProfileText muted>Tap Done, then Save on Profile.</ProfileText>}
      <ProfileAction label="Done" primary onPress={acceptEditor} /><ProfileAction label="Cancel" onPress={cancelEditor} />
    </>}>
      {(!pilot || editor.section !== "identity") && <ProfileText muted>Tap Done, then Save on Profile.</ProfileText>}
      {editor.section === "identity" ? <>
        <View style={{ alignItems: "center", gap: 8 }}><ProfilePhoto fallbackBackgroundColor={pilot ? colors.accentSoft : colors.subtle} fallbackTextColor={pilot ? colors.accent : colors.ink} fallbackFontFamily={notebookFonts.semibold} uid={uid} reference={profilePhotoUri} initial={displayName.charAt(0).toUpperCase() || "L"} style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.subtle }} contentFit="cover" /><ProfileAction label={profilePhotoUri ? "Change photo" : "Add photo"} onPress={() => setPhotoActionMenuVisible(true)} /></View>
        {pilot && <ProfileRow label="Username" value={displayIdentity({ username }, "Choose username")} onPress={() => sharing.openUsername(nickname)} />}
        <ProfileField label="Bio" value={profileDescription} onChangeText={setProfileDescription} placeholder="A few words about you" multiline maxLength={160} />
      </> : null}
      {editor.section === "availability" ? <><ProfileText>{availabilityDays} days / week</ProfileText><Slider accessibilityLabel="Days available per week" accessibilityValue={{ min: 1, max: 7, now: availabilityDays }} value={availabilityDays} minimumValue={1} maximumValue={7} step={1} minimumTrackTintColor={colors.accent} maximumTrackTintColor={colors.rule} thumbTintColor={colors.ink} onValueChange={(value: number) => setAvailabilityDays(Math.round(value))} /></> : null}
      {editor.section === "units" ? <>
        {editor.focus === "Exercise effort" ? <ProfileChoices equalCells label="Exercise effort" values={["RPE", "RIR"]} selected={effortScale.toUpperCase()} onChange={(value) => setEffortScale(value.toLowerCase() as EffortScale)} /> : null}
        {editor.focus === "Exercise effort" ? <ProfileText muted>Applies to all resistance exercises. RPE 8 is approximately 2 RIR. Your recorded history is unchanged.</ProfileText> : null}
        {editor.focus === "Weight" ? <ProfileChoices equalCells label="Weight" values={["kg", "lbs"] as WeightUnit[]} selected={weightUnit} onChange={applyWeightUnit} /> : null}
        {editor.focus === "Distance" ? <ProfileChoices equalCells label="Distance" values={["km", "mi"] as DistanceUnit[]} selected={distanceUnit} onChange={setDistanceUnit} /> : null}
        {editor.focus === "Height" ? <ProfileChoices equalCells label="Height" values={["cm", "ft/in"] as HeightUnit[]} selected={heightUnit} onChange={setHeightUnit} /> : null}
        {editor.focus === "Food energy" ? <ProfileChoices equalCells label="Food energy" values={["kcal", "kJ"] as EnergyUnit[]} selected={energyUnit} onChange={applyEnergyUnit} /> : null}
      </> : null}
      {editor.section === "body" ? <>
        {metricField("Weight", bodyWeight, setBodyWeight, weightUnit, weightUnit === "kg" ? "e.g. 80.15" : "e.g. 176.7")}
        {metricField("Body fat", bodyFatPercent, setBodyFatPercent, "%", "e.g. 15.0")}
        {metricField("Lean body mass", leanMass, setLeanMass, weightUnit, weightUnit === "kg" ? "e.g. 65.0" : "e.g. 143.3")}
        {metricField("Skeletal muscle", muscleMass, setMuscleMass, weightUnit, weightUnit === "kg" ? "e.g. 35.0" : "e.g. 77.2")}
      </> : null}
      {editor.section === "tdee" ? <>
        {!JSON.parse(editor.before).bodyWeight && bodyCompositionEffective.weightKg == null ? <>
          {metricField("Weight", bodyWeight, setBodyWeight, weightUnit, weightUnit === "kg" ? "e.g. 80" : "e.g. 176")}
          <ProfileText muted>Saving Profile also adds this weight to Body composition.</ProfileText>
        </> : <ProfileText muted>Using {bodyWeight || formatWeightForUnit(bodyCompositionEffective.weightKg, weightUnit)} {weightUnit} from Body composition.</ProfileText>}
        <ProfileField label="Age" value={tdeeAge} onChangeText={(text) => { setEditorError(null); setTdeeAge(text); }} placeholder="e.g. 30" keyboardType="number-pad" />
        {heightUnit === "ft/in" ? <>
          <ProfileField label="Height in feet" value={tdeeHeightImperial.feet} onChangeText={(value) => changeTdeeImperialHeight("feet", value)} placeholder="e.g. 5" unit="ft" keyboardType="number-pad" />
          <ProfileField label="Additional inches" value={tdeeHeightImperial.inches} onChangeText={(value) => changeTdeeImperialHeight("inches", value)} placeholder="e.g. 9" unit="in" keyboardType="decimal-pad" />
        </> : <ProfileField label="Height" value={tdeeHeightCm} onChangeText={(text) => { setEditorError(null); setTdeeHeightCm(text); }} placeholder="e.g. 175" unit="cm" keyboardType="decimal-pad" />}
        <ProfileChoices label="Sex used for calculation" values={["female", "male"] as TdeeSex[]} selected={tdeeSex} onChange={setTdeeSex} />
        <View style={{ gap: 8 }}><ProfileText>Activity</ProfileText>{(Object.keys(TDEE_ACTIVITY_MULTIPLIERS) as TdeeActivity[]).map((value) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === tdeeActivity }} onPress={() => setTdeeActivity(value)} style={{ padding: 12, minHeight: 48, borderWidth: 1, borderRadius: 6, borderColor: value === tdeeActivity ? colors.primary : colors.border, backgroundColor: value === tdeeActivity ? colors.primary : colors.surface }}><Text style={{ color: value === tdeeActivity ? colors.onPrimary : colors.ink, fontFamily: notebookFonts.body, fontSize: 16 }}>{TDEE_ACTIVITY_MULTIPLIERS[value].label}</Text></Pressable>)}</View>
        <ProfileAction label={appliedTdeeEstimate != null && appliedTdeeEstimate === tdeeEstimateKcal ? "Targets applied to draft" : "Use for nutrition targets"} primary disabled={tdeeEstimateKcal == null} onPress={() => { applyTdeeEstimate(); }} />
        {appliedTdeeEstimate != null ? <Text accessibilityLiveRegion="polite" style={styles.helperText}>{appliedTdeeEstimate === tdeeEstimateKcal
          ? `Draft nutrition targets updated: Cut ${cutCalories}, Maintain ${maintainCalories}, Bulk ${bulkCalories} ${energyUnit} / day. Tap Done, then Save on Profile to keep these changes.`
          : "Estimate changed. Tap Use for nutrition targets again to update your draft targets."}</Text> : null}
      </> : null}
      {editor.section === "nutrition" ? <>
        {metricField("Cut", cutCalories, setCutCalories, energyUnit, "e.g. 2200")}
        {metricField("Maintain", maintainCalories, setMaintainCalories, energyUnit, "e.g. 2600")}
        {metricField("Bulk", bulkCalories, setBulkCalories, energyUnit, "e.g. 2900")}
        {metricField("Protein", proteinTargetGrams, setProteinTargetGrams, "g / day", "e.g. 160")}
      </> : null}
      {editor.section === "sleep" ? <ProfileField label="Daily sleep target" unit="hours" value={sleepTargetHours} onChangeText={(text) => { setEditorError(null); setSleepTargetHours(text); }} keyboardType="decimal-pad" placeholder="e.g. 7.5" /> : null}
    </ProfileSheet> : null}
    {photoActionMenuVisible ? <ProfileSheet title="Profile photo" onClose={() => setPhotoActionMenuVisible(false)} footer={<ProfileAction label="Cancel" onPress={() => setPhotoActionMenuVisible(false)} />}><ProfileAction label={profilePhotoUri ? "Choose another photo" : "Choose photo"} onPress={handlePickProfilePhoto} />{profilePhotoUri ? <ProfileAction label="Remove photo" onPress={handleRemoveProfilePhoto} /> : null}</ProfileSheet> : null}
    {help ? <ProfileSheet title={help.title} onClose={() => setHelp(null)} footer={<ProfileAction label="Close" onPress={() => setHelp(null)} />}>
      <ProfileText>{help.message}</ProfileText>
      {help.showSyncTimestamps ? <ProfileSection title="Sync timestamps">
        {healthTimestamps.map(([label, date, fallback]) => <View key={label} style={{ flexDirection: fontScale >= 1.5 ? "column" : "row", gap: 8 }}>
          <View style={fontScale < 1.5 ? { flex: 1 } : undefined}><ProfileText>{label}</ProfileText></View>
          <View style={fontScale < 1.5 ? { flex: 1 } : undefined}>
            <ProfileText muted>{date ? `${date.toLocaleDateString()}\n${date.toLocaleTimeString()}` : fallback}</ProfileText>
          </View>
        </View>)}
      </ProfileSection> : null}
    </ProfileSheet> : null}
    {historyVisible ? <ProfileSheet title="Body composition history" onClose={() => setHistoryVisible(false)} footer={<ProfileAction label="Close" onPress={() => setHistoryVisible(false)} />}>
      {visibleBodyCompositionHistory.length ? visibleBodyCompositionHistory.map((entry, index) => <View key={`${entry.source}-${entry.recordedAt?.toMillis() ?? index}-${index}`} style={{ gap: 8, paddingVertical: 12, borderBottomWidth: index < visibleBodyCompositionHistory.length - 1 ? 1 : 0, borderBottomColor: colors.rule }}><ProfileText>{formatBodyCompositionTimestamp(entry.recordedAt)}</ProfileText><ProfileText muted>{formatBodyCompositionSource(entry.source, entry.originLabel)}</ProfileText><ProfileText>{`Weight ${formatWeightForUnit(entry.weightKg, weightUnit) || "-"} ${weightUnit} / Body fat ${formatPercent(entry.bodyFatPercent) || "-"}%`}</ProfileText><ProfileText>{`Lean mass ${formatWeightForUnit(entry.leanBodyMassKg, weightUnit) || "-"} ${weightUnit} / Skeletal muscle ${formatWeightForUnit(entry.skeletalMuscleMassKg, weightUnit) || "-"} ${weightUnit}`}</ProfileText></View>) : <ProfileText muted>No body composition records yet.</ProfileText>}
      {bodyCompositionHistory.length > 3 ? <ProfileAction label={bodyHistoryExpanded ? "Show less" : "Show more"} onPress={() => setBodyHistoryExpanded((value) => !value)} /> : null}
    </ProfileSheet> : null}
    {pendingHealthType ? <ProfileSheet title={`Sync ${healthSyncLabels[pendingHealthType].toLowerCase()}`} onClose={() => { if (!healthChoiceSaving) setPendingHealthType(null); }} footer={<><ProfileAction label="Turn on sync" primary disabled={healthChoiceSaving} onPress={() => void updateHealthChoice(pendingHealthType, true)} /><ProfileAction label="Not now" disabled={healthChoiceSaving} onPress={() => setPendingHealthType(null)} /></>}>
      <ProfileText>Turn on sync to save this choice. If access is missing, tap Health Connect permissions next and allow Lastrep to read your data.</ProfileText>
      <ProfileText>Steps appear in Home Daily movement and do not change nutrition targets. Other health data supports recovery, sleep and body-composition trends. Relevant summaries may also support AI-assisted training recommendations.</ProfileText>
      <ProfileText>Imported summaries are stored in your Lastrep account. Before the first AI-assisted plan, Lastrep separately explains what is sent to OpenAI and asks you to continue.</ProfileText>
      <ProfileText>Turn off a switch any time to pause new imports and keep your saved history.</ProfileText>
    </ProfileSheet> : null}
  </SafeAreaView>;
}
const makeStyles = (colors: NotebookColors) => StyleSheet.create({ helperText: { color: colors.muted, fontFamily: notebookFonts.body, fontSize: 16 } });
