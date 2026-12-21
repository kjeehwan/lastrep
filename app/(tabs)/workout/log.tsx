import { takeHomeWorkout } from "../../../src/workouts/workoutLog/homeDraftResume";
import { workoutChangeDialog, finishSummary, includeInWorkout } from "../../../src/workouts/workoutLog/workoutReview";
import { WorkoutDisplayChoiceSheet } from "../../../src/workouts/workoutLog/WorkoutDisplayChoiceSheet";
import { adjustmentSelectionKey } from "../../../src/services/decision/setGroupReview";
import { WorkoutGuideNotes } from "../../../src/onboarding/live/WorkoutGuideNotes";
import { AppGuideNavigation, AppGuideTip, useAppGuide } from "../../../src/onboarding/live/AppGuide";
import { exerciseDisplayUnit, resolveDistanceUnit, resolveExerciseMode, type DistanceUnit } from "../../../src/workouts/workoutLog/exercisePresentation";
import { annotateCompletedProgramDrafts, resumableProgramDrafts } from "../../../src/workouts/workoutLog/programDraftCompletion";
import { useProgramDraftCompletion } from "../../../src/workouts/workoutLog/useProgramDraftCompletion";
import { copySetPrescription, duplicateSetPrescription } from "../../../src/workouts/workoutLog/copySetPrescription";
import { restoreDeloadExercises, extendDeloadBackup } from "../../../src/workouts/deload";
import { ProgressionSettingsSheet } from "../../../src/workouts/workoutLog/ProgressionSettingsSheet";
import { useProgressionPreferences } from "../../../src/workouts/workoutLog/useProgressionPreferences";
import { normalizeProgressionPreferences } from "../../../src/workouts/performanceProgression";
import { WorkoutProgramPanel } from "../../../src/workouts/WorkoutProgramPanel";
import { useAssistantDraftAvailability, watchAssistantDraft } from "../../../src/workouts/assistantDraftReview";
import { useWorkoutPrograms } from "../../../src/workouts/useWorkoutPrograms";
import { programContinueOrdinal, programOccurrence, dateKey as programDateKey, normalizeProgramLink, ProgramScheduleChangedError, type ProgramLink, type ProgramRecord } from "../../../src/workouts/programFlow";
import { saveLinkedWorkout, saveProgram } from "../../../src/workouts/programStore";
import { programRoutineDraft } from "../../../src/workouts/workoutLog/programRoutineDraft";
import { partitionDrafts, inWorkoutBuilder, hasResumableWorkoutDraft, readDraftSlots, switchDraftSlot, programDraftSlot, serializeDraftSlot, refreshResumedWorkoutDate, workoutDraftContext, loadWorkoutDraftCache, type DraftSlots } from "../../../src/workouts/workoutLog/workoutDraftSlots";
import { WorkoutActionGrid } from "../../../src/workouts/workoutLog/WorkoutActionGrid";
import { plannedWorkoutTotals } from "../../../src/workouts/workoutLog/plannedWorkoutTotals";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Slider from "@react-native-community/slider";
import { createAudioPlayer } from "expo-audio";
import { useFocusEffect,useIsFocused,useLocalSearchParams,useRouter } from "expo-router";
import { getAuth,onAuthStateChanged } from "firebase/auth";
import {
Timestamp,
addDoc,
collection,
deleteDoc,
doc,
getDoc,
getDocs,
limit,
onSnapshot,
orderBy,
query,
setDoc,
updateDoc,
where,
} from "firebase/firestore";
import { useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState } from "react";
import {
AppState,
BackHandler,
Keyboard,
KeyboardAvoidingView,
Platform,
ScrollView,
StyleSheet,
Text,
TextInput,
TouchableOpacity,
TouchableWithoutFeedback,
View,
useWindowDimensions,
} from "react-native";
import { useNativeGesture,GestureDetector } from "react-native-gesture-handler";
import { SafeAreaView,useSafeAreaInsets } from "react-native-safe-area-context";
import { db } from "../../../src/config/firebaseConfig";
import { useEventCallbacks } from "../../../src/hooks/useEventCallbacks";
import { directResumeSlot, takeHomeResume } from "../../../src/workouts/workoutLog/homeDraftResume";
import { useNow } from "../../../src/hooks/useNow";
import { useRestAlerts } from "../../../src/workouts/workoutLog/useRestAlerts";
import { matchesRestAlertExercise, takeRestAlertWorkout } from "../../../src/workouts/workoutLog/restAlertLink";
import { currentPhaseWeek, phaseName } from "../../../src/profile/phaseState";
import { safeParseDecisionOutput } from "../../../src/services/decision/decisionValidation";
import { getDailyContextSummary,parseWorkoutDraftPlan } from "../../../src/services/decision/todayPlanContext";
import { RecoveryCheckInSheet } from "../../../src/services/decision/RecoveryCheckInSheet";
import { applyTodayPlanToWorkoutDraft } from "../../../src/services/decision/todayPlanDraft";
import { withAvailableWeights,workoutGuidanceSignature } from "../../../src/services/decision/workoutGuidance";
import { popSharedWorkout } from "../../../src/sharing/sharingBridge";
import { sharingPlanToExercises,workoutToSharingPlan } from "../../../src/sharing/sharingPlan";
import { SharingInboxButton,useSharing } from "../../../src/sharing/SharingProvider";
import type { Decision,LastResultPayload } from "../../../src/types/decision";
import { AdaptiveModalCard } from "../../../src/ui/AdaptiveModalCard";
import { confirmAppDialog, showAppAlert,showAppDialog } from "../../../src/ui/appDialog";
import { KeyboardAwareModalFrame } from "../../../src/ui/KeyboardAwareModalFrame";
import { NotebookPalette, useNotebook } from "../../../src/ui/notebook/Notebook";
import { NotebookHeader } from "../../../src/ui/notebook/NotebookHeader";
import { NotebookModal as Modal } from "../../../src/ui/notebook/NotebookModal";
import { NotebookTextInput } from "../../../src/ui/notebook/NotebookTextInput";
import { useNumberEntry } from "../../../src/ui/notebook/useNumberEntry";
import { useInputVisibility } from "../../../src/ui/useInputVisibility";
import { isExpectedOfflineError } from "../../../src/utils/networkErrors";
import { scheduleAfterInteractions } from "../../../src/utils/scheduleAfterInteractions";
import { scheduleAfterPaint } from "../../../src/utils/scheduleAfterPaint";
import { popPendingExerciseSelection } from "../../../src/workouts/addExerciseBridge";
import { weightPreferenceKey } from "../../../src/workouts/availableWeights";
import { effortLabel,effortToRpe,formatEffort,isValidWorkoutEffort,resolveEffortScale,type EffortScale } from "../../../src/workouts/effortScale";
import {
EXERCISE_CATALOG,
type ExerciseCatalogItem,
type ExerciseGroupKey
} from "../../../src/workouts/exerciseCatalog";
import { buildExerciseProgressInsights } from "../../../src/workouts/exerciseProgressInsights";
import {
recommendExerciseProgression,
type ExercisePerformanceSession,
type ProgressionPhase,
} from "../../../src/workouts/exerciseProgression";
import { getExerciseSubstitutions,indexExerciseSearch,replacementSearchOptions,resolveReplacementTarget } from "../../../src/workouts/exerciseSearch";
import { loadFreeExerciseDbCatalog } from "../../../src/workouts/freeExerciseDbCatalog";
import { resolveFreeExerciseDbImagesForNames } from "../../../src/workouts/freeExerciseDbImages";
import { getCalendarMatrix } from "../../../src/workouts/homeInsights";
import { selectRecommendedExercises } from "../../../src/workouts/recommendationExerciseSelection";
import {
DEFAULT_WORKOUT_TEMPLATES,
getAverageRpe,
getDominantGroup,
pickTemplate,
resolveRecommendationTargets,
type WorkoutLike,
} from "../../../src/workouts/recommendationHeuristics";
import { AvailableWeightsModal } from "../../../src/workouts/workoutLog/AvailableWeightsModal";
import { resolveCardioZone,toggleCardioChoice } from "../../../src/workouts/workoutLog/cardioZone";
import { ExerciseProgressSummary } from "../../../src/workouts/workoutLog/ExerciseProgressSummary";
import { freshSetEffort } from "../../../src/workouts/workoutLog/freshSetEffort";
import { parseRecommendationUsage,recommendationFeedback,recommendationQuestions,type FeedbackAnswers } from "../../../src/workouts/workoutLog/recommendationFeedback";
import { setRowPresentation } from "../../../src/workouts/workoutLog/setPresentation";
import { advanceRest,nextRestDeadlineDelay,pauseRest,startRest,type RestClock } from "../../../src/workouts/workoutLog/timerClock";
import { RestTimerSheet } from "../../../src/workouts/workoutLog/RestTimerSheet";
import { RestTimerText } from "../../../src/workouts/workoutLog/TimerText";
import { useAvailableWeights } from "../../../src/workouts/workoutLog/useAvailableWeights";
import { useWorkoutDraftPersistence } from "../../../src/workouts/workoutLog/useWorkoutDraftPersistence";
import { useWorkoutElapsedTimer } from "../../../src/workouts/workoutLog/useWorkoutElapsedTimer";
import { useWorkoutTodayPlan } from "../../../src/workouts/workoutLog/useWorkoutTodayPlan";
import { insertWarmupSets,warmupKey,type WarmupPattern,type WarmupRow,type WarmupUnit } from "../../../src/workouts/workoutLog/warmupSets";
import { WarmupSetsSheet } from "../../../src/workouts/workoutLog/WarmupSetsSheet";
import { readWorkoutDraftRoutineId, serializeWorkoutDraft } from "../../../src/workouts/workoutLog/workoutDraft";
import { GroupedTargetsSheet } from "../../../src/workouts/workoutLog/GroupedTargetsSheet";
import { normalizeGroupTargets, normalizeExerciseTargets, comparableRoutineRoles, routineSetTargets } from "../../../src/workouts/exerciseTargets";
import { WorkoutExerciseActions } from "../../../src/workouts/workoutLog/WorkoutExerciseActions";
import { useWorkoutExerciseCards } from "../../../src/workouts/workoutLog/WorkoutExerciseCards";
import { WorkoutExerciseDemo } from "../../../src/workouts/workoutLog/WorkoutExerciseDemo";
import { createStyles } from "../../../src/workouts/workoutLog/workoutLogStyles";
import { VersionF2Header } from "../../../src/workouts/workoutLog/WorkoutAppearanceControls";
import { WorkoutModalShell } from "../../../src/workouts/workoutLog/WorkoutModalShell";
import { WorkoutRecommendationSection } from "../../../src/workouts/workoutLog/WorkoutRecommendationSection";
import { WorkoutRoutinePreview } from "../../../src/workouts/workoutLog/WorkoutRoutinePreview";
import { WorkoutSessionCard } from "../../../src/workouts/workoutLog/WorkoutSessionCard";
import { WorkoutTodayPlan } from "../../../src/workouts/workoutLog/WorkoutTodayPlan";

import { DEFAULT_TEMPO_INDICES,DRAFT_KEY_PREFIX,Exercise,ExerciseMode,FAVORITES_KEY,FAVORITES_KEY_PREFIX,FollowedAnswer,HelpfulAnswer,MONTH_LABELS,PastWorkout,RECOMMENDATION_FOCUSES,RECOMMENDATION_LENGTHS,RECOMMENDATION_LENGTH_KEY_PREFIX,REST_PREFS_KEY,REST_PREFS_KEY_PREFIX,RecommendationFocusId,RecommendationLengthId,Routine,SET_TYPE_LABELS,SetEntry,SetType,TEMPO_FORMAT_HINT,TEMPO_TOKENS,Unit,WEEKDAY_LABELS,formatDistanceInput,formatDurationHoursMinutes,formatDurationInput,formatTempoFromIndices,formatWeightInput,imageLookupKey,indexPreviousExerciseSets,isSameDateKey,isValidTempo,normalizeExerciseName,parseTempoToIndices,toLocalDateKey,toSetType } from "../../../src/workouts/workoutLog/workoutLogModel";

function readSavedRoutine(id: string, data: Record<string, any>): Routine {
  return {
    id,
    sharedSnapshotId: typeof data?.sharedSnapshotId === "string" ? data.sharedSnapshotId : undefined,
    name: typeof data?.name === "string" && data.name.trim() ? data.name.trim() : "Routine",
    exercises: (data?.exercises || []).map((exercise: any) => ({
      name: typeof exercise?.name === "string" ? exercise.name : "Exercise",
      targets: normalizeExerciseTargets(exercise?.targets),
      groupTargets: normalizeGroupTargets(exercise?.groupTargets),
      notes: typeof exercise?.notes === "string" ? exercise.notes : "",
      tempo: typeof exercise?.tempo === "string" ? exercise.tempo : "",
      zone: typeof exercise?.zone === "string" ? exercise.zone : "",
      mode: resolveExerciseMode(exercise?.mode, EXERCISE_CATALOG.find(item => normalizeExerciseName(item.name) === normalizeExerciseName(exercise?.name || ""))?.group),
      unit: ["kg", "lbs", "km", "mi"].includes(exercise?.unit) ? exercise.unit : undefined,
      restSec: typeof exercise?.restSec === "number" ? exercise.restSec : undefined,
      cardioSessionType:
        exercise?.cardioSessionType === "steady" ||
        exercise?.cardioSessionType === "intervals" ||
        exercise?.cardioSessionType === "sprint" ||
        exercise?.cardioSessionType === "recovery"
          ? exercise.cardioSessionType
          : undefined,
      cardioEffortLevel:
        exercise?.cardioEffortLevel === "easy" ||
        exercise?.cardioEffortLevel === "moderate" ||
        exercise?.cardioEffortLevel === "hard" ||
        exercise?.cardioEffortLevel === "max"
          ? exercise.cardioEffortLevel
          : undefined,
      sets: (exercise?.sets || []).map((set: any) => ({
        reps: String(set?.reps ?? ""),
        defaultWeightKg: typeof set?.defaultWeightKg === "number" ? set.defaultWeightKg : null,
        targetRpe: typeof set?.targetRpe === "number" ? set.targetRpe : null,
        defaultDistanceKm: typeof set?.defaultDistanceKm === "number" ? set.defaultDistanceKm : null,
        defaultDurationSec: typeof set?.defaultDurationSec === "number" ? set.defaultDurationSec : null,
        defaultZone: typeof set?.defaultZone === "string" ? set.defaultZone : "",
        setType: toSetType(set?.setType),
      })),
    })),
    createdAt: data?.createdAt?.toDate?.() ?? null,
    updatedAt: data?.updatedAt?.toDate?.() ?? null,
  };
}

export default function WorkoutLog() {
  const sharing = useSharing();
  const { colors } = useNotebook();
  const router = useRouter();

  const isFocused = useIsFocused();
  const guidanceNowMs = useNow(60_000, isFocused);
  const { width, height, fontScale } = useWindowDimensions();
  const { scrollRef: noteScrollRef, onInputFocus: revealNote, onLayout: revealNoteOnLayout, onScroll: trackNoteScroll } = useInputVisibility();
  const [showSetup, setShowSetup] = useState(false);
  const [showSetTypeHelp, setShowSetTypeHelp] = useState(false);
  const [editingSet, setEditingSet] = useState<string | null>(null);
  const distanceWholeRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const distanceDecimalRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const distanceWholeEntry = useNumberEntry(distanceWholeRef);
  const distanceDecimalEntry = useNumberEntry(distanceDecimalRef);
  const insets = useSafeAreaInsets();
  const isTabletLayout = Math.min(width, height) >= 600;
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [warmupTarget, setWarmupTarget] = useState<{ uid: string; exercise: Exercise; unit: WarmupUnit; barbell: boolean } | null>(null);
  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>("km");
  const [effortScale, setEffortScale] = useState<EffortScale>("rpe");
  const [displayChoice, setDisplayChoice] = useState<{ uid: string; kind: "weight" | "distance" | "effort"; exerciseId?: string } | null>(null);
  const [exerciseUnits, setExerciseUnits] = useState<Record<string, Unit>>({});
  const [favoriteExercises, setFavoriteExercises] = useState<string[]>([]);
  const [favoritesHydratedUid, setFavoritesHydratedUid] = useState<string | null>(null);
  const [freeDbCatalog, setFreeDbCatalog] = useState<ExerciseCatalogItem[]>([]);
  const [replaceTarget, setReplaceTarget] = useState<string | null>(null);
  const [replaceSearch, setReplaceSearch] = useState("");
  const [replacementPage, setReplacementPage] = useState({ key: "", limit: 24 });
  const [replaceGroup, setReplaceGroup] = useState<string>("all");
  const [recommendationFocus, setRecommendationFocus] = useState<RecommendationFocusId>("auto");
  const [showExerciseDemo, setShowExerciseDemo] = useState(false);
  const [activeDemoExercise, setActiveDemoExercise] = useState<ExerciseCatalogItem | null>(null);
  const [activeDemoImageUris, setActiveDemoImageUris] = useState<string[]>([]);
  const [exerciseImageMap, setExerciseImageMap] = useState<Record<string, string[]>>({});
  const [exerciseTargetsEditor, setExerciseTargetsEditor] = useState<{ uid: string; id: string } | null>(null);
  const [showExerciseActionsModal, setShowExerciseActionsModal] = useState(false);
  const [activeExerciseActionId, setActiveExerciseActionId] = useState<string | null>(null);
  const [availableWeightsTarget, setAvailableWeightsTarget] = useState<{ name: string; unit: "kg" | "lbs" } | null>(null);
  const [undoDeletedSet, setUndoDeletedSet] = useState<{
    exerciseId: string;
    setIndex: number;
    set: SetEntry;
  } | null>(null);
  const [showRestTimerModal, setShowRestTimerModal] = useState(false);
  const [activeRestTimerExerciseId, setActiveRestTimerExerciseId] = useState<string | null>(null);
  const [restPreferenceByName, setRestPreferenceByName] = useState<Record<string, number>>({});
  const [restPrefsHydratedUid, setRestPrefsHydratedUid] = useState<string | null>(null);
  const [restPreferenceByExercise, setRestPreferenceByExercise] = useState<Record<string, number>>({});
  const [restCustomInputByExercise, setRestCustomInputByExercise] = useState<Record<string, string>>({});
  const [restTimerByExercise, setRestTimerByExercise] = useState<
    Record<string, RestClock>
  >({});
  const [saving, setSaving] = useState(false);
  const [sessionTitle, setSessionTitle] = useState("");
  const {
    elapsedSeconds,
    getElapsedSeconds,
    running: workoutTimerRunning,
    startedAtMs: workoutTimerStartedAtMs,
    hasStarted: workoutTimerHasStarted,
    startIfNeverStarted: autoStartWorkoutTimer,
    restore: restoreElapsedTimer,
    start: startElapsedTimer,
    pause: pauseElapsedTimer,
    setDuration: setElapsedDuration,
    reset: resetElapsedTimer,
  } = useWorkoutElapsedTimer(0, false, isFocused, null);
  const [sessionDateText, setSessionDateText] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
  });
  const [showDatePickerModal, setShowDatePickerModal] = useState(false);
  const [datePickerMonth, setDatePickerMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [showDurationModal, setShowDurationModal] = useState(false);
  const [durationAdjustHoursText, setDurationAdjustHoursText] = useState("00");
  const [durationAdjustMinutesText, setDurationAdjustMinutesText] = useState("00");
  const [showCardioTimeModal, setShowCardioTimeModal] = useState(false);
  const [cardioTimeTarget, setCardioTimeTarget] = useState<{ exerciseId: string; setIndex: number } | null>(null);
  const [cardioTimeHoursText, setCardioTimeHoursText] = useState("00");
  const [cardioTimeMinutesText, setCardioTimeMinutesText] = useState("00");
  const [showCardioDistanceModal, setShowCardioDistanceModal] = useState(false);
  const [cardioDistanceTarget, setCardioDistanceTarget] = useState<{ exerciseId: string; setIndex: number } | null>(
    null
  );
  const [cardioDistanceWholeText, setCardioDistanceWholeText] = useState("0");
  const [cardioDistanceDecimalText, setCardioDistanceDecimalText] = useState("00");
  const [sessionPhase, setSessionPhase] = useState("Hypertrophy");
  const [phaseData, setPhaseData] = useState<Record<string, any>>({});
  const [recentExercises, setRecentExercises] = useState<string[]>([]);
  const [pastWorkouts, setPastWorkouts] = useState<PastWorkout[]>([]);
  const previousExerciseSetsByName = useMemo(() => indexPreviousExerciseSets(pastWorkouts), [pastWorkouts]);
  const [routineOwner, setRoutineOwner] = useState<string | null>(null);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [showRepeatPicker, setShowRepeatPicker] = useState(false);
  const [showMyRoutinesModal, setShowMyRoutinesModal] = useState(false);
  const [routinePreview, setRoutinePreview] = useState<Routine | null>(null);
  const [routinePreviewMessage, setRoutinePreviewMessage] = useState<string | null>(null);
  const [routineListInitialOffset, setRoutineListInitialOffset] = useState(0);
  const [startingRoutine, setStartingRoutine] = useState(false);
  const routineStartPending = useRef(false);
  const routineListOffset = useRef(0);
  const [showRoutineNameModal, setShowRoutineNameModal] = useState(false);
  const [showRoutineStartModal, setShowRoutineStartModal] = useState(false);
  const [showRoutineActionsModal, setShowRoutineActionsModal] = useState(false);
  const [showRoutineDeleteModal, setShowRoutineDeleteModal] = useState(false);
  const [showDeloadConfirmModal, setShowDeloadConfirmModal] = useState(false);
  const [showExerciseHistoryModal, setShowExerciseHistoryModal] = useState(false);
  const [historyExerciseName, setHistoryExerciseName] = useState<string | null>(null);
  const [showWorkoutSavedModal, setShowWorkoutSavedModal] = useState(false);
  const [showRoutineUpdateAfterFinishModal, setShowRoutineUpdateAfterFinishModal] = useState(false);
  const [showRoutineUpdatedConfirmationModal, setShowRoutineUpdatedConfirmationModal] = useState(false);
  const [completedRoutineId, setCompletedRoutineId] = useState<string | null>(null);
  const [completedRoutineSnapshot, setCompletedRoutineSnapshot] = useState<Exercise[] | null>(null);
  const [routineNameInput, setRoutineNameInput] = useState("");
  const [routineFormError, setRoutineFormError] = useState<string | null>(null);
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [selectedRoutine, setSelectedRoutine] = useState<Routine | null>(null);
  const [routineBuilderMode, setRoutineBuilderMode] = useState(false);
  const [routineSaving, setRoutineSaving] = useState(false);
  const [uiFeedback, setUiFeedback] = useState<string | null>(null);
  const [lastAppliedRoutineId, setLastAppliedRoutineId] = useState<string | null>(null);
  const [lastAppliedRoutineName, setLastAppliedRoutineName] = useState<string | null>(null);
  const [recommending, setRecommending] = useState(false);
  const [recommendationSummary, setRecommendationSummary] = useState<string[]>([]);
  const [showWorkoutLengthModal, setShowWorkoutLengthModal] = useState(false);
  const [recommendationLength, setRecommendationLength] = useState<RecommendationLengthId>("standard");
  const appGuide = useAppGuide();
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [showFinishTitleInput, setShowFinishTitleInput] = useState(false);
  const [showTempoEditorModal, setShowTempoEditorModal] = useState(false);
  const [activeTempoExerciseId, setActiveTempoExerciseId] = useState<string | null>(null);
  const [tempoDraftIndices, setTempoDraftIndices] = useState<number[]>([...DEFAULT_TEMPO_INDICES]);
  const [showDiscardConfirmModal, setShowDiscardConfirmModal] = useState(false);
  const [followedAnswer, setFollowedAnswer] = useState<FollowedAnswer | null>(null);
  const [helpfulAnswer, setHelpfulAnswer] = useState<HelpfulAnswer | null>(null);
  const [todayPlanHelpful, setTodayPlanHelpful] = useState<FeedbackAnswers["todayPlanHelpful"]>(null);
  const [recommendationUsage, setRecommendationUsage] = useState(() => parseRecommendationUsage());
  const feedbackAnswers: FeedbackAnswers = { followedRecommendation: followedAnswer, helpful: helpfulAnswer, todayPlanHelpful };
  const feedbackQuestions = recommendationQuestions(recommendationUsage);
  const [baselineDate, setBaselineDate] = useState<Date | null>(null);
  const [latestDecision, setLatestDecision] = useState<{
    decision?: Decision;
    adjustments?: { intensityPct?: number };
  } | null>(null);
  const [appliedGuidance, setAppliedGuidance] = useState<{
    plan: LastResultPayload;
    before: Exercise[];
    after: Exercise[];
    signature: string;
    deloadBackupBefore: {id:string;before:Exercise[];after:Exercise[]}|null;
  } | null>(null);
  const [activeSetMenu, setActiveSetMenu] = useState<{
    exerciseId: string;
    setIndex: number;
  } | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const routerParams = useLocalSearchParams<{
    resumeHome?: string;
    homeWorkout?: string;
    restAlert?: string;
    guideEntry?: string;
    sharedIntent?: string;
    showSharedRoutines?: string;
    savedAssistantDraftId?: string;
    trainingPhase?: string;
    programAction?: string;
    sharedProgramId?: string;
    createRoutine?: string;
    todayPlanApplied?: string;
    showTodayGuidance?: string;
  }>();
  const auth = getAuth();
  const [activeUid, setActiveUid] = useState<string | null>(auth.currentUser?.uid ?? null);
  const assistantDraftAvailable = useAssistantDraftAvailability(activeUid);
  const [parkedDraftSnapshot,setParkedDraftSnapshot]=useState<{uid:string;slots:DraftSlots}|null>(null);
  const [showSavedDrafts,setShowSavedDrafts]=useState(false);
  const [savedDraftPicker,setSavedDraftPicker]=useState<{uid:string;slots:DraftSlots|null;error:string|null;requestedSlot?:string}|null>(null);
  const savedDraftPickerRequest=useRef(0);
  useFocusEffect(useCallback(() => () => {
    savedDraftPickerRequest.current++;
    setShowSavedDrafts(false);
  }, [setShowSavedDrafts]));
  const [programManagerRequest,setProgramManagerRequest] = useState<{programId?:string;action?:"library"|"create"|"start"|"continue"|"standalone";runId?:string|null;token:number}|null>(null);
  const [workoutViewState, setWorkoutView] = useState<"choices" | "editor">("choices");
  const workoutView = routerParams.guideEntry ? "choices" : workoutViewState;
  const showAssistantDraftEntry = assistantDraftAvailable && !routineBuilderMode && workoutView === "choices";
  const assistantDraftWatchUid = showAssistantDraftEntry && isFocused ? activeUid : null;
  const [assistantDraftStatus, setAssistantDraftStatus] = useState({ uid: assistantDraftWatchUid, pending: false });
  if (assistantDraftStatus.uid !== assistantDraftWatchUid) {
    setAssistantDraftStatus({ uid: assistantDraftWatchUid, pending: false });
  }
  useEffect(() => {
    if (!assistantDraftWatchUid || auth.currentUser?.uid !== assistantDraftWatchUid) return;
    let current = true;
    const report = (pending: boolean) => {
      if (!current) return;
      setAssistantDraftStatus(status => status.uid === assistantDraftWatchUid && status.pending !== pending
        ? { ...status, pending }
        : status);
    };
    const stop = watchAssistantDraft(assistantDraftWatchUid, draft => report(draft?.status === "pending"), () => report(false));
    return () => { current = false; stop(); };
  }, [assistantDraftWatchUid, auth]);
  useEffect(() => {
    if (!routerParams.guideEntry) return;
    const task = scheduleAfterInteractions(() => {
      setWorkoutView("choices");
      router.setParams({ guideEntry: "" });
    });
    return () => task.cancel();
  }, [routerParams.guideEntry, router]);
  const [programLink, setProgramLink] = useState<ProgramLink | null>(null);
  const [completedProgramWorkoutId, setCompletedProgramWorkoutId] = useState<string | null>(null);
  const programCompletion = useProgramDraftCompletion(activeUid, programLink);
  const versionF2 = !!colors.pilot && workoutView === "editor" && !routineBuilderMode
    && !completedProgramWorkoutId && !programCompletion.workoutId;
  const styles = useMemo(() => createStyles(colors, versionF2), [colors, versionF2]);
  const freshSessionSlot = () => "session:" + doc(collection(db, "workouts")).id;
  const [workoutSlot, setWorkoutSlot] = useState(freshSessionSlot);
  const [deloadBackup,setDeloadBackup]=useState<{id:string;before:Exercise[];after:Exercise[]}|null>(null);
  const [workoutSaveId, setWorkoutSaveId] = useState<string | null>(null);
  const workoutSaveIdRef = useRef<string | null>(null);
  const [routineBuilderReturnSlot, setRoutineBuilderReturnSlot] = useState<string | null>(null);
  const [programRoutineAssignment, setProgramRoutineAssignment] = useState<{ programId: string; day: number; returnSlot: string; routineId: string } | null>(null);
  const [draftReload, setDraftReload] = useState(0);
  // Only a deliberate path switch should open the editor after hydration.
  const pendingEditorUid = useRef<string | null>(null);
  const programs = useWorkoutPrograms(activeUid);
  const { workouts: savedDrafts, routines: routineDrafts } = partitionDrafts(resumableProgramDrafts({...(parkedDraftSnapshot?.uid===activeUid?parkedDraftSnapshot.slots:{}),...(hasResumableWorkoutDraft({exercises,routineBuilderMode,sessionTitle})?{[workoutSlot]:{exercises,sessionTitle,workoutSlot,routineBuilderMode,programLink,completedProgramWorkoutId:completedProgramWorkoutId??programCompletion.workoutId}}:{})}));
  const routineEntries = Object.entries(routineDrafts);
  const workoutEntries = Object.values(savedDrafts);
  const resumeDetail = workoutEntries.length === 1
    ? String(workoutEntries[0].sessionTitle || "Continue your last workout")
    : "Choose a saved workout draft";
  const draftHydratedRef = useRef(false);
  const [draftReadyUid, setDraftReadyUid] = useState<string | null>(null);
  const scrollNativeGesture = useNativeGesture({});
  const draftSavedAtRef = useRef<Date | null>(null);
  const startupLoadTaskRef = useRef<{ cancel: () => void } | null>(null);
  const focusHydrationTaskRef = useRef<{ cancel: () => void } | null>(null);
  const focusRefreshTaskRef = useRef<{ cancel: () => void } | null>(null);
  const favoriteHydrationTaskRef = useRef<{ cancel: () => void } | null>(null);
  const lastFocusHydrationAtRef = useRef(0);
  const createRoutineParamHandledRef = useRef(false);
  const lastCompletedSetByExerciseRef = useRef<Record<string, number>>({});
  const lastSetToggleAtRef = useRef<Record<string, number>>({});
  const gongPlayerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const restTimerSnapshotRef = useRef<Record<string, { remainingSec: number; running: boolean; endsAtMs?: number }>>({});
  const appliedRestPreferencesRef = useRef<Record<string, number>>({});
  const getDraftKey = useCallback((uid: string) => `${DRAFT_KEY_PREFIX}:${uid}`, []);
  const workoutDraftPayload = useMemo(
    () => ({
      exercises,
      exerciseUnits,
      sessionTitle,
      sessionDateText,
      elapsedSeconds,
      workoutTimerRunning,
      workoutTimerStartedAtMs,
      workoutTimerHasStarted,
      restTimerByExercise,
      recommendationUsage,
      lastAppliedRoutineId,
      lastAppliedRoutineName, programLink, completedProgramWorkoutId, workoutSlot, workoutSaveId, routineBuilderMode, routineBuilderReturnSlot, programRoutineAssignment, deloadBackup,
    }),
    [exercises, exerciseUnits, sessionTitle, sessionDateText, elapsedSeconds, workoutTimerRunning, workoutTimerStartedAtMs, workoutTimerHasStarted, restTimerByExercise, recommendationUsage, lastAppliedRoutineId, lastAppliedRoutineName, programLink, completedProgramWorkoutId, workoutSlot, workoutSaveId, routineBuilderMode, routineBuilderReturnSlot, programRoutineAssignment, deloadBackup]
  );
  const availableWeightsPreferences = useAvailableWeights(activeUid);
  const progressionPreferences = useProgressionPreferences(activeUid);
  const [progressionTarget, setProgressionTarget] = useState<{name:string;unit:"kg"|"lbs"}|null>(null);
  // Guidance depends on prescriptions, not per-second timer display updates.
  const baseGuidanceWorkout = useMemo(() => withAvailableWeights(parseWorkoutDraftPlan(JSON.stringify({
    exercises, sessionTitle, sessionDateText, draftSavedAt: guidanceNowMs,
  }), new Date(guidanceNowMs)), availableWeightsPreferences.values) ?? {
    source: "none" as const, title: null, exerciseNames: [],
  }, [exercises, sessionTitle, sessionDateText, guidanceNowMs, availableWeightsPreferences.values]);
  const guidanceWorkout = useMemo(() => ({ ...baseGuidanceWorkout, exercises: baseGuidanceWorkout.exercises?.map(exercise => ({ ...exercise, ...(progressionPreferences.values[weightPreferenceKey(exercise.name)] ? {progression:progressionPreferences.values[weightPreferenceKey(exercise.name)]}:{}) })) }), [baseGuidanceWorkout, progressionPreferences.values]);
  const markPlanReviewed = useCallback(() => {
    setRecommendationUsage(previous => previous.todayPlanReviewed ? previous : { ...previous, todayPlanReviewed: true });
  }, []);
  const todayPlan = useWorkoutTodayPlan(activeUid, guidanceWorkout, markPlanReviewed);
  const todayGuidance = todayPlan.plan;
  const showTodayGuidance = todayPlan.visible;
  const setShowTodayGuidance = todayPlan.setVisible;
  const resetGuidance = todayPlan.reset;


  const workoutDraftStorageKey = auth.currentUser?.uid ? getDraftKey(auth.currentUser.uid) : null;
  const markWorkoutDraftSaved = useCallback(() => {
    draftSavedAtRef.current = new Date();
  }, []);
  const canPersistWorkoutDraft = useCallback(() => draftHydratedRef.current, []);
  useWorkoutDraftPersistence({
    draft: workoutDraftPayload,
    storageKey: workoutDraftStorageKey,
    canPersist: canPersistWorkoutDraft,
    onSaved: markWorkoutDraftSaved,
    serialize: serializeWorkoutDraft,
  });
  const displayedProgramDay = programs.active && programs.run ? programOccurrence(programs.active, programs.run, programContinueOrdinal(programs.active, programs.run, programDateKey(new Date(guidanceNowMs)))) : null;
  const routineBackRef=useRef<(()=>void)|null>(null);
  const handleGoBack = useCallback(() => {
    if(routineBuilderMode&&(programRoutineAssignment || inWorkoutBuilder(workoutSlot) || (routineBuilderReturnSlot && !hasResumableWorkoutDraft(workoutDraftPayload)))&&workoutView==="editor"){routineBackRef.current?.();return;}
    if (workoutView === "editor") setWorkoutView("choices");
    else router.replace("/home");
  }, [router, workoutView, setWorkoutView,routineBuilderMode,programRoutineAssignment,routineBuilderReturnSlot,workoutDraftPayload,workoutSlot]);


  const playGong = useCallback(async () => {
    try {
      if (!gongPlayerRef.current) {
        gongPlayerRef.current = createAudioPlayer(require("../../../assets/sounds/gong.wav"));
      }
      gongPlayerRef.current.seekTo(0);
      gongPlayerRef.current.play();
    } catch (error) {
      console.log("Failed to play rest gong", error);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      draftHydratedRef.current = false;
      pendingEditorUid.current = null;
      restTimerSnapshotRef.current = {};
      setActiveUid(user?.uid ?? null);
      setWorkoutView("choices"); setProgramLink(null); setCompletedProgramWorkoutId(null); setDeloadBackup(null); setRoutineBuilderMode(false); setRoutineBuilderReturnSlot(null); setWorkoutSlot(freshSessionSlot());
      setWorkoutSaveId(null); workoutSaveIdRef.current = null; setProgramRoutineAssignment(null);
      setDisplayChoice(null);
      setPhaseData({});
      setProgramManagerRequest(null);
      setRoutineOwner(null);
      setRoutines([]);
      setRoutinePreview(null);
      setRoutinePreviewMessage(null);
      setShowMyRoutinesModal(false);
      setRoutineListInitialOffset(0);
      routineListOffset.current = 0;
      setEffortScale("rpe"); setDistanceUnit("km");
      setSessionPhase("Hypertrophy");
      setLastAppliedRoutineId(null); setLastAppliedRoutineName(null);
      appliedRestPreferencesRef.current = {};
      setAppliedGuidance(null);
      setRecommendationUsage(parseRecommendationUsage());
      resetGuidance();
      setAvailableWeightsTarget(null);
      setWarmupTarget(null);
    });
    return unsubscribe;
  }, [auth, resetGuidance]);

  useEffect(() => {
    if (!activeUid) return;
    return onSnapshot(doc(db, "users", activeUid), (snapshot) => {
      const data = snapshot.data();
      if (!data) return;
      setEffortScale(resolveEffortScale(data.effortScale)); setDistanceUnit(resolveDistanceUnit(data.distanceUnit));
      setSessionPhase(data.trainingPhase === "Strength" || data.trainingPhase === "Power" ? data.trainingPhase : "Hypertrophy");
      setPhaseData(data);
    }, (error) => {
      if (!isExpectedOfflineError(error)) console.log("Failed to load workout profile preferences", error);
    });
  }, [activeUid]);

  useEffect(() => {
    let cancelled = false;
    if (!activeUid) {
      Promise.resolve().then(() => {
        if (!cancelled) setRecommendationLength("standard");
      });
      return () => {
        cancelled = true;
      };
    }

    AsyncStorage.getItem(`${RECOMMENDATION_LENGTH_KEY_PREFIX}:${activeUid}`)
      .then((savedLength) => {
        if (!cancelled && RECOMMENDATION_LENGTHS.some((option) => option.id === savedLength)) {
          setRecommendationLength(savedLength as RecommendationLengthId);
        }
      })
      .catch((error) => console.log("Failed to load recommendation length", error));

    return () => {
      cancelled = true;
    };
  }, [activeUid]);

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const convertWeight = (value: number, from: Unit, to: Unit) => {
    if (Number.isNaN(value)) return null;
    if (from === to) return value;
    return from === "kg" ? value * 2.20462 : value * 0.453592;
  };


  const formatDecisionLabel = (decision?: Decision) =>
    decision === "MAINTAIN" ? "Maintain" : decision === "PULL_BACK" ? "Pull back" : "Push";

  const formatIntensityPct = (value?: number) => {
    if (!value) return "no change in";
    const sign = value > 0 ? "+" : "";
    return `${sign}${value}%`;
  };

  const roundWeightKg = (weightKg: number, unit: Unit) => {
    if (!Number.isFinite(weightKg)) return weightKg;
    if (unit === "kg") {
      const step = 2.5;
      return Math.round(weightKg / step) * step;
    }
    const lbs = weightKg * 2.20462;
    const step = 5;
    const roundedLbs = Math.round(lbs / step) * step;
    return roundedLbs * 0.453592;
  };

  const getAdjustmentOptions = () => [-20, -10, 0, 10, 20];

  const parseSessionDate = (raw: string): Date | null => {
    const trimmed = raw.trim();
    const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day, 12, 0, 0, 0);
    if (
      date.getFullYear() !== year ||
      date.getMonth() + 1 !== month ||
      date.getDate() !== day
    ) {
      return null;
    }
    return date;
  };
  const parseDistanceKm = (raw: string, unit: Unit): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    if (unit === "km") return parsed;
    if (unit === "mi") return parsed * 1.60934;
    return parsed;
  };

  const parseDurationSecFromInput = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const hhmmss = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (hhmmss) {
      const minutes = Number(hhmmss[1]);
      const seconds = Number(hhmmss[2]);
      if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || seconds > 59) return null;
      return minutes * 60 + seconds;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.round(parsed);
  };


  const getSavedRestPreference = useCallback(
    (exerciseName: string) => {
      const key = exerciseName.trim().toLowerCase();
      return restPreferenceByName[key] ?? 90;
    },
    [restPreferenceByName]
  );

  const getExerciseModeByName = useCallback(
    (exerciseName: string): ExerciseMode => {
      const key = exerciseName.trim().toLowerCase();
      const found = [...EXERCISE_CATALOG, ...freeDbCatalog].find(
        (item) => item.name.trim().toLowerCase() === key
      );
      return found?.group === "cardio" ? "cardio" : "resistance";
    },
    [freeDbCatalog]
  );

  const buildExerciseDraft = useCallback(
    (name: string, id: string): Exercise => {
      const trimmed = name.trim();
      const mode = getExerciseModeByName(trimmed);
      const previousExercise =
        pastWorkouts
          .flatMap((workout) => workout.exercises)
          .find((exercise) => normalizeExerciseName(exercise.name) === normalizeExerciseName(trimmed));
      const previousSets = previousExercise?.sets ?? [];
      const sets = previousSets.length
        ? previousSets.map((set) => ({
            weightKg: mode === "cardio" ? null : set.weightKg ?? null,
            reps: mode === "cardio" ? "" : String(set.reps ?? ""),
            ...freshSetEffort(),
            targetRpe: set.targetRpe ?? null,
            distanceKm: mode === "cardio" ? set.distanceKm ?? null : null,
            durationSec: mode === "cardio" ? set.durationSec ?? null : null,
            zone: mode === "cardio" ? String(set.zone ?? "") : "",
            setType: toSetType(set.setType),
            done: false,
            baselineWeightKg: mode === "cardio" ? null : set.weightKg ?? null,
            baselineReps: mode === "cardio" ? "" : String(set.reps ?? ""),
          }))
        : [
            {
              weightKg: null,
              reps: "",
              rpe: "",
              distanceKm: null,
              durationSec: null,
              zone: "",
              setType: "normal" as SetType,
              done: false,
            },
          ];
      return {
        id,
        name: trimmed,
        targets: mode === "cardio" ? null : normalizeExerciseTargets(previousExercise?.targets),
        groupTargets: normalizeGroupTargets(previousExercise?.groupTargets),
        plannedRestSec: mode === "cardio" ? restPreferenceByName[trimmed.toLowerCase()] ?? previousExercise?.restSec ?? 0 : undefined,
        notes: "",
        tempo: mode === "cardio" ? String(previousSets.find((set) => set.zone)?.zone || "") : undefined,
        cardioSessionType: undefined,
        cardioEffortLevel: undefined,
        sets,
      };
    },
    [getExerciseModeByName, pastWorkouts, restPreferenceByName]
  );

  const addExercise = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const mode = getExerciseModeByName(trimmed);
      const draft = buildExerciseDraft(trimmed, id);
      const restSeconds = draft.plannedRestSec ?? getSavedRestPreference(trimmed);
      setExercises((prev) => {
        const exists = prev.some((e) => e.name.toLowerCase() === trimmed.toLowerCase());
        if (exists) return prev;
        return [...prev, draft];
      });
      // Cardio follows the Profile distance preference unless overridden per exercise.
      setExerciseUnits((prev) => ({ ...prev, [id]: mode === "cardio" ? distanceUnit : "kg" }));
      setRestPreferenceByExercise((prev) => ({ ...prev, [id]: restSeconds }));
      setRestCustomInputByExercise((prev) => ({ ...prev, [id]: "" }));
      setRestTimerByExercise((prev) => ({ ...prev, [id]: { remainingSec: restSeconds, running: false } }));
    },
    [buildExerciseDraft, getExerciseModeByName, getSavedRestPreference, distanceUnit]
  );

  const openAddExercise = useCallback(() => {
    router.push({
      pathname: "/(tabs)/workout/add-exercise",
      params: {
        recent: JSON.stringify(recentExercises.slice(0, 60)),
      },
    });
  }, [router, recentExercises]);

  const mergedCatalog = useMemo(() => {
    const map = new Map<string, ExerciseCatalogItem>();
    [...EXERCISE_CATALOG, ...freeDbCatalog].forEach((item) => {
      const key = item.name.trim().toLowerCase();
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, item);
      }
    });
    return Array.from(map.values());
  }, [freeDbCatalog]);

  const catalogByName = useMemo(() => new Map(mergedCatalog.map((item) => [
    item.name.trim().toLowerCase(), item,
  ])), [mergedCatalog]);

  const findCatalogExercise = useCallback(
    (name: string) => catalogByName.get(name.trim().toLowerCase()) ?? null,
    [catalogByName]
  );
  const getExerciseMode = useCallback(
    (exerciseName: string): ExerciseMode =>
      resolveExerciseMode(exercises.find(e => e.name === exerciseName)?.mode, findCatalogExercise(exerciseName)?.group),
    [findCatalogExercise, exercises]
  );
  const getExerciseZone = useCallback((exercise: Exercise) => {
    return resolveCardioZone(exercise);
  }, []);
  const formatLastSetSummary = useCallback(
    (set: {
      weightKg: number | null;
      reps: string;
      rpe?: string;
      distanceKm?: number | null;
      durationSec?: number | null;
      zone?: string;
    }, displayUnit: Unit = distanceUnit) => {
      const unit: Unit = "kg";
      const cardioUnit = resolveDistanceUnit(displayUnit);
      const distance = formatDistanceInput(set.distanceKm ?? null, cardioUnit);
      const duration = formatDurationInput(set.durationSec ?? null);
      const zone = String(set.zone || "").trim();
      if (distance || duration || zone) {
        const distText = distance ? `${distance} ${cardioUnit}` : "-";
        const timeText = formatDurationHoursMinutes(set.durationSec ?? null) || duration || "-";
        if (zone) {
          return `${distText} in ${timeText} · Z${zone}`;
        }
        return `${distText} in ${timeText}`;
      }
      const weight = formatWeightInput(set.weightKg, unit) || "-";
      const reps = String(set.reps || "").trim() || "-";
      const effort = formatEffort(set.rpe, effortScale);
      if (set.weightKg == null || set.weightKg <= 0) {
        return `${reps} reps${effort}`;
      }
      return `${weight} kg x ${reps}${effort}`;
    },
    [effortScale, distanceUnit]
  );

  const exerciseSearchIndex = useMemo(() => indexExerciseSearch(mergedCatalog), [mergedCatalog]);

  const getSubstitutionCandidates = useCallback(
    (exerciseName: string, limit = 16) => {
      const target = resolveReplacementTarget(exerciseSearchIndex, exerciseName);
      if (!target) return [];
      return getExerciseSubstitutions(mergedCatalog, target, limit);
    },
    [exerciseSearchIndex, mergedCatalog]
  );

  const replacementOptions = useMemo(() => {
    if (!replaceTarget) return [];
    const target = exercises.find((exercise) => exercise.id === replaceTarget);
    if (!target) return [];
    return replacementSearchOptions({
      index: exerciseSearchIndex,
      query: replaceSearch,
      group: replaceGroup === "all" ? "all" : (replaceGroup as ExerciseGroupKey),
      targetName: resolveReplacementTarget(exerciseSearchIndex, target.name)?.name ?? target.name,
      targetGroup: resolveReplacementTarget(exerciseSearchIndex, target.name)?.group,
      limit: Number.POSITIVE_INFINITY,
      suggestions: replaceSearch.trim() ? [] : getSubstitutionCandidates(target.name, Number.POSITIVE_INFINITY),
    });
  }, [replaceGroup, replaceSearch, replaceTarget, exercises, getSubstitutionCandidates, exerciseSearchIndex]);
  const replacementPageKey = JSON.stringify([replaceTarget, replaceSearch, replaceGroup]);
  const replacementLimit = replacementPage.key === replacementPageKey ? replacementPage.limit : 24;

  const loadPastWorkouts = useCallback(async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;
      const workoutsRef = collection(db, "users", user.uid, "workouts");
      const snap = await getDocs(query(workoutsRef, orderBy("date", "desc"), limit(20)));
      const names: string[] = [];
      const workouts: PastWorkout[] = [];
      snap.forEach((docSnap) => {
        const data: any = docSnap.data();
        const rawDate =
          data?.date?.toDate?.() ||
          data?.endedAt?.toDate?.() ||
          data?.createdAt?.toDate?.() ||
          null;
        if (rawDate) {
          workouts.push({
            id: docSnap.id,
            title: data?.title || "Workout",
            date: rawDate,
            durationMin:
              typeof data?.durationMin === "number" && Number.isFinite(data.durationMin)
                ? data.durationMin
                : null,
            exercises: (data?.exercises || []).map((ex: any) => ({
              name: ex?.name || "Exercise",
              targets: normalizeExerciseTargets(ex?.targets),
              groupTargets: normalizeGroupTargets(ex?.groupTargets),
              notes: typeof ex?.notes === "string" ? ex.notes : "",
              tempo: typeof ex?.tempo === "string" ? ex.tempo : "",
              zone: typeof ex?.zone === "string" ? ex.zone : "",
              mode: resolveExerciseMode(ex?.mode, EXERCISE_CATALOG.find(item => normalizeExerciseName(item.name) === normalizeExerciseName(ex?.name || ""))?.group),
              cardioSessionType:
                ex?.cardioSessionType === "steady" ||
                ex?.cardioSessionType === "intervals" ||
                ex?.cardioSessionType === "sprint" ||
                ex?.cardioSessionType === "recovery"
                  ? ex.cardioSessionType
                  : undefined,
              cardioEffortLevel:
                ex?.cardioEffortLevel === "easy" ||
                ex?.cardioEffortLevel === "moderate" ||
                ex?.cardioEffortLevel === "hard" ||
                ex?.cardioEffortLevel === "max"
                  ? ex.cardioEffortLevel
                  : undefined,
              sets: (ex?.sets || []).map((set: any) => ({
                weightKg: typeof set?.weightKg === "number" ? set.weightKg : null,
                    targetRpe: typeof set?.targetRpe === "number" ? set.targetRpe : null,
                reps: String(set?.reps ?? ""),
                rpe:
                  typeof set?.rpe === "number" || typeof set?.rpe === "string"
                    ? String(set.rpe)
                    : "",
                distanceKm: typeof set?.distanceKm === "number" ? set.distanceKm : null,
                durationSec: typeof set?.durationSec === "number" ? set.durationSec : null,
                zone: typeof set?.zone === "string" ? set.zone : "",
                setType: toSetType(set?.setType),
              })),
            })),
          });
        }
        (data.exercises || []).forEach((ex: any) => {
          if (ex?.name && !names.includes(ex.name)) names.push(ex.name);
        });
      });
      setRecentExercises(names);
      setPastWorkouts(workouts);
    } catch (e) {
      if (!isExpectedOfflineError(e)) {
        console.log("Failed to load recent exercises", e);
      }
    }
  }, [auth]);

  const loadRoutines = useCallback(async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;
      const routinesRef = collection(db, "users", user.uid, "routines");
      const snap = await getDocs(query(routinesRef, orderBy("updatedAt", "desc"), limit(50)));
      if (auth.currentUser?.uid !== user.uid) return;
      setRoutines(snap.docs.map(item => readSavedRoutine(item.id, item.data())));
      setRoutineOwner(user.uid);
    } catch (error) {
      if (!isExpectedOfflineError(error)) {
        console.log("Failed to load routines", error);
      }
    }
  }, [auth]);

  const loadLatestDecision = useCallback(async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;
      const snap = await getDoc(doc(db, "users", user.uid));
      if (auth.currentUser?.uid !== user.uid) return;
      if (!snap.exists()) { setLatestDecision(null); return; }
      const data: any = snap.data();
      const last = data?.usage?.decisions?.lastResult;
      const result = safeParseDecisionOutput(last?.result);
      if (result.success && last?.inputs && last?.createdAt instanceof Timestamp) {
        setLatestDecision({ decision: result.data.decision, adjustments: result.data.adjustments });
      } else {
        setLatestDecision(null);
      }
    } catch (e) {
      if (!isExpectedOfflineError(e)) {
        console.log("Failed to load latest decision", e);
      }
    }
  }, [auth]);

  useEffect(() => {
    draftHydratedRef.current = false;
    let active = true;
    const requestedUid = auth.currentUser?.uid;
    const loadDraft = async () => {
      setDraftReadyUid(null);
      let loadedSuccessfully = false;
      try {
        const user = auth.currentUser;
        if (!user) return;
        const {raw,slots} = await loadWorkoutDraftCache(AsyncStorage,getDraftKey(user.uid),`workout-draft-slots-v1:${user.uid}`);
        if (!active || auth.currentUser?.uid !== user.uid) return;
        setParkedDraftSnapshot({uid:user.uid,slots});
        // Refresh parked completion evidence without delaying offline draft hydration.
        void annotateCompletedProgramDrafts(user.uid, slots).then(checked => {
          if (!active || auth.currentUser?.uid !== user.uid) return;
          setParkedDraftSnapshot(previous => previous?.uid === user.uid && previous.slots === slots ? {uid:user.uid,slots:checked} : previous);
        }).catch(() => { /* Keep all local drafts when completion cannot be checked. */ });
        if (!raw) {
          pendingEditorUid.current = null;
          loadedSuccessfully = true;
          setRoutineBuilderReturnSlot(null);
          setProgramLink(null); setCompletedProgramWorkoutId(null);
          // No draft for this account: clear any in-memory state from previous account/session.
          setExercises([]);
          setLastAppliedRoutineId(null); setLastAppliedRoutineName(null);
          setRecommendationUsage(parseRecommendationUsage());
          setExerciseUnits({});
          setRestPreferenceByExercise({});
          setRestCustomInputByExercise({});
          setRestTimerByExercise({});
          setSessionTitle("");
          setSessionDateText(toLocalDateKey(new Date()));
          resetElapsedTimer();
          return;
        }
        if (raw) {
          const parsed = JSON.parse(raw);
          setProgramLink(normalizeProgramLink(parsed.programLink));
          setCompletedProgramWorkoutId(typeof parsed.completedProgramWorkoutId === "string" ? parsed.completedProgramWorkoutId : null);
          setDeloadBackup(parsed.deloadBackup&&typeof parsed.deloadBackup.id==="string"&&Array.isArray(parsed.deloadBackup.before)&&Array.isArray(parsed.deloadBackup.after)?parsed.deloadBackup:null);
          setWorkoutSlot(normalizeProgramLink(parsed.programLink)?programDraftSlot(parsed.programLink.runId,parsed.programLink.ordinal):typeof parsed.workoutSlot === "string"?parsed.workoutSlot:"single");
          setWorkoutSaveId(typeof parsed.workoutSaveId === "string" ? parsed.workoutSaveId : null);
          workoutSaveIdRef.current = typeof parsed.workoutSaveId === "string" ? parsed.workoutSaveId : null;
          setRoutineBuilderMode(parsed.routineBuilderMode === true);
          setProgramRoutineAssignment(parsed.programRoutineAssignment ?? null);
          setRoutineBuilderReturnSlot(typeof parsed.routineBuilderReturnSlot === "string" ? parsed.routineBuilderReturnSlot : null);
          setLastAppliedRoutineId(readWorkoutDraftRoutineId(parsed.lastAppliedRoutineId));
          setLastAppliedRoutineName(typeof parsed.lastAppliedRoutineName === "string" ? parsed.lastAppliedRoutineName : null);
          setRecommendationUsage(parseRecommendationUsage(parsed.recommendationUsage));
          const todayKey = toLocalDateKey(new Date());
          const savedAtDate =
            typeof parsed.draftSavedAt === "number" && Number.isFinite(parsed.draftSavedAt)
              ? new Date(parsed.draftSavedAt)
              : null;
          draftSavedAtRef.current = savedAtDate;
          if (parsed.exercises) {
            const hydratedExercises: Exercise[] = (parsed.exercises as any[]).map((exercise: any) => ({
              id: typeof exercise?.id === "string" ? exercise.id : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
              name: typeof exercise?.name === "string" ? exercise.name : "Exercise",
              deloadAppliedGroups: exercise?.deloadAppliedGroups ?? null,
              deloadAppliedId: typeof exercise?.deloadAppliedId === "string" ? exercise.deloadAppliedId : null,
              targets: normalizeExerciseTargets(exercise?.targets),
              groupTargets: normalizeGroupTargets(exercise?.groupTargets),
              mode: exercise?.mode === "cardio" ? "cardio" : exercise?.mode === "resistance" ? "resistance" : undefined,
              plannedRestSec: typeof exercise?.plannedRestSec === "number" && exercise.plannedRestSec >= 0 && exercise.plannedRestSec <= 3600 ? exercise.plannedRestSec : undefined,
              notes: typeof exercise?.notes === "string" ? exercise.notes : "",
              tempo: typeof exercise?.tempo === "string" ? exercise.tempo : "",
              cardioSessionType:
                exercise?.cardioSessionType === "steady" ||
                exercise?.cardioSessionType === "intervals" ||
                exercise?.cardioSessionType === "sprint" ||
                exercise?.cardioSessionType === "recovery"
                  ? exercise.cardioSessionType
                  : undefined,
              cardioEffortLevel:
                exercise?.cardioEffortLevel === "easy" ||
                exercise?.cardioEffortLevel === "moderate" ||
                exercise?.cardioEffortLevel === "hard" ||
                exercise?.cardioEffortLevel === "max"
                  ? exercise.cardioEffortLevel
                  : undefined,
              sets: Array.isArray(exercise?.sets)
                ? exercise.sets.map((set: any) => ({
                    weightKg: typeof set?.weightKg === "number" ? set.weightKg : null,
                    targetRpe: typeof set?.targetRpe === "number" ? set.targetRpe : null,
                    weightText: typeof set?.weightText === "string" ? set.weightText : undefined,
                    reps: String(set?.reps ?? ""),
                    rpe:
                      typeof set?.rpe === "number" || typeof set?.rpe === "string"
                        ? String(set.rpe)
                        : "",
                    effortInput: set?.effortInput?.scale === "rpe" || set?.effortInput?.scale === "rir"
                      ? { scale: set.effortInput.scale, value: String(set.effortInput.value ?? ""), canonicalRpe: String(set.effortInput.canonicalRpe ?? "") }
                      : undefined,
                    distanceKm: typeof set?.distanceKm === "number" ? set.distanceKm : null,
                    durationSec: typeof set?.durationSec === "number" ? set.durationSec : null,
                    zone: typeof set?.zone === "string" ? set.zone : "",
                    setType: toSetType(set?.setType),
                    done: Boolean(set?.done),
                    baselineWeightKg: typeof set?.baselineWeightKg === "number" ? set.baselineWeightKg : null,
                    baselineReps:
                      typeof set?.baselineReps === "string" ? set.baselineReps : String(set?.reps ?? ""),
                    baselineAdjusted: Boolean(set?.baselineAdjusted),
                  }))
                : [],
            }));
            setExercises(hydratedExercises);
            const initialRestPrefs: Record<string, number> = {};
            const initialRestTimers: Record<string, RestClock> = {};
            hydratedExercises.forEach((exercise: Exercise) => {
              initialRestPrefs[exercise.id] = exercise.plannedRestSec ?? 90;
              initialRestTimers[exercise.id] = { remainingSec: exercise.plannedRestSec ?? 90, running: false };
              const saved = parsed.restTimerByExercise?.[exercise.id];
              if (saved && typeof saved.remainingSec === "number" && Number.isFinite(saved.remainingSec) && saved.remainingSec >= 0 && saved.remainingSec <= 3600) {
                const endsAtMs = typeof saved.endsAtMs === "number" && Number.isFinite(saved.endsAtMs) ? saved.endsAtMs : undefined;
                initialRestTimers[exercise.id] = advanceRest({ remainingSec: saved.remainingSec, running: saved.running === true && endsAtMs != null, endsAtMs }, Date.now());
              }
            });
            setRestPreferenceByExercise(initialRestPrefs);
            setRestCustomInputByExercise({});
            setRestTimerByExercise(initialRestTimers);
          }
          if (parsed.exerciseUnits) setExerciseUnits(parsed.exerciseUnits);
          setSessionTitle(typeof parsed.sessionTitle === "string" ? parsed.sessionTitle : "");
          if (typeof parsed.sessionDateText === "string" && parseSessionDate(parsed.sessionDateText)) {
            const shouldRefreshDraftDate =
              !savedAtDate ||
              !isSameDateKey(toLocalDateKey(savedAtDate), todayKey);
            setSessionDateText(shouldRefreshDraftDate ? todayKey : parsed.sessionDateText);
          }
          restoreElapsedTimer(
            typeof parsed.elapsedSeconds === "number" && Number.isFinite(parsed.elapsedSeconds)
              ? Math.max(0, Math.round(parsed.elapsedSeconds))
              : 0,
            parsed.workoutTimerRunning === true && typeof parsed.workoutTimerStartedAtMs === "number" && Number.isFinite(parsed.workoutTimerStartedAtMs) && parsed.workoutTimerStartedAtMs <= Date.now()
              ? parsed.workoutTimerStartedAtMs : null,
            parsed.workoutTimerHasStarted === true || parsed.elapsedSeconds > 0 || parsed.workoutTimerRunning === true ||
              (parsed.workoutTimerHasStarted == null && parsed.exercises?.some((ex: Exercise) => ex.sets?.some(set => set.done)))
          );
        }
        loadedSuccessfully = true;
      } catch (e) {
        if (!active || auth.currentUser?.uid !== requestedUid) return;
        console.log("Failed to load draft; preserving cache", e);
        setLastAppliedRoutineId(null); setLastAppliedRoutineName(null);
        setUiFeedback("Couldn't read your saved workout draft. It has been preserved.");
        return;
      } finally {
        if (active && auth.currentUser?.uid === requestedUid) {
          if (pendingEditorUid.current === requestedUid) {
            pendingEditorUid.current = null;
            if (loadedSuccessfully) setWorkoutView("editor");
          }
          draftHydratedRef.current = loadedSuccessfully;
          setDraftReadyUid(requestedUid ?? null);
        }
      }
    };
    startupLoadTaskRef.current?.cancel();
    startupLoadTaskRef.current = scheduleAfterInteractions(async () => {
      await loadDraft();
      if (!active) return;
      startupLoadTaskRef.current = scheduleAfterPaint(async () => {
        await Promise.allSettled([loadPastWorkouts(), loadRoutines()]);
      });
    });
    return () => {
      active = false;
      startupLoadTaskRef.current?.cancel();
    };
  }, [
    auth.currentUser,
    loadPastWorkouts,
    loadRoutines,
    auth,
    getDraftKey,
    resetElapsedTimer,
    restoreElapsedTimer,
    routerParams.todayPlanApplied,
    draftReload,
  ]);

  useEffect(() => {
    const shouldCreateRoutine = String(routerParams.createRoutine ?? "") === "1";
    if (!shouldCreateRoutine) {
      createRoutineParamHandledRef.current = false;
      return;
    }
    if (createRoutineParamHandledRef.current) return;
    createRoutineParamHandledRef.current = true;
    setShowRoutineStartModal(true);
    setRoutineFormError(null);
    setRoutineNameInput("");
    router.replace("/(tabs)/workout/log");
  }, [router, routerParams.createRoutine]);

  const loadFavoriteExercises = useCallback(async () => {
    if (!activeUid) {
      setFavoriteExercises([]);
      setFavoritesHydratedUid(null);
      return;
    }
    try {
      const scopedKey = `${FAVORITES_KEY_PREFIX}:${activeUid}`;
      let raw = await AsyncStorage.getItem(scopedKey);
      // Backward compatibility with pre-scoped favorites key.
      if (!raw) {
        raw = await AsyncStorage.getItem(FAVORITES_KEY);
      }
      if (!raw) {
        setFavoriteExercises([]);
        return;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setFavoriteExercises(parsed.filter((value) => typeof value === "string"));
      } else {
        setFavoriteExercises([]);
      }
    } catch (error) {
      console.log("Failed to load favorite exercises", error);
      setFavoriteExercises([]);
    } finally {
      setFavoritesHydratedUid(activeUid);
    }
  }, [activeUid]);

  const pendingSelectionActions = useEventCallbacks({ addExercise });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        handleGoBack();
        return true;
      });
      focusHydrationTaskRef.current?.cancel();
      focusHydrationTaskRef.current = scheduleAfterInteractions(async () => {
        void routerParams.sharedIntent;
        const sharedPlan = activeUid && draftReadyUid === activeUid ? popSharedWorkout(activeUid) : null;
        if (active && sharedPlan) {
          const apply = (append: boolean) => {
            if (getAuth().currentUser?.uid !== activeUid) return;
            const imported = sharingPlanToExercises(sharedPlan, String(Date.now()));
            setLastAppliedRoutineId(null); setLastAppliedRoutineName(null);
            setExercises(old => append ? [...old, ...imported.exercises] : imported.exercises);
            setExerciseUnits(old => append ? { ...old, ...imported.units } : imported.units);
            setRestPreferenceByExercise(old => append ? { ...old, ...imported.rest } : imported.rest);
            if (!append) { setProgramLink(null); setCompletedProgramWorkoutId(null); setWorkoutSlot(freshSessionSlot()); setWorkoutSaveId(null); workoutSaveIdRef.current = null; setWorkoutView("editor"); setSessionTitle(sharedPlan.title); setSessionDateText(toLocalDateKey(new Date())); resetElapsedTimer(); setRestTimerByExercise({}); setLastAppliedRoutineId(null); setLastAppliedRoutineName(null); setRoutineBuilderMode(false); }
            setUiFeedback(append ? "Shared exercises added." : "Shared workout is ready to edit.");
          };
          if (exercises.length) showAppDialog({ title: "A workout is already open", message: "Keep your workout, add the shared exercises, or replace the current draft. Replacing discards the current unsaved workout.", buttonLayout: "vertical", buttons: [{ text: "Keep current workout", role: "cancel", variant: "secondary" }, { text: "Add shared exercises", variant: "primary", onPress: () => apply(true) }, { text: "Replace current workout", role: "destructive", variant: "secondary", onPress: () => apply(false) }] });
          else apply(false);
        }
        const pendingExerciseNames = await popPendingExerciseSelection(activeUid);
        if (!active || pendingExerciseNames.length === 0) return;
        pendingExerciseNames.forEach(pendingSelectionActions.addExercise);
        setUiFeedback(
          pendingExerciseNames.length === 1
            ? `Added ${pendingExerciseNames[0]}.`
            : `Added ${pendingExerciseNames.length} exercises.`
        );
      });
      const savedAt = draftSavedAtRef.current;
      const todayKey = toLocalDateKey(new Date());
      if (
        savedAt &&
        !isSameDateKey(toLocalDateKey(savedAt), todayKey) &&
        isSameDateKey(sessionDateText, toLocalDateKey(savedAt))
      ) {
        setSessionDateText(todayKey);
      }
      const decisionReadTask = scheduleAfterPaint(loadLatestDecision);
      const shouldHydrateFocus = Date.now() - lastFocusHydrationAtRef.current >= 30_000;
      if (shouldHydrateFocus) {
        focusRefreshTaskRef.current?.cancel();
        focusRefreshTaskRef.current = scheduleAfterInteractions(async () => {
          lastFocusHydrationAtRef.current = Date.now();
          await loadFavoriteExercises();
        });
      }
      return () => {
        active = false;
        decisionReadTask.cancel();
        focusHydrationTaskRef.current?.cancel();
        focusRefreshTaskRef.current?.cancel();
        subscription.remove();
      };
    }, [loadLatestDecision, loadFavoriteExercises, pendingSelectionActions, activeUid, handleGoBack, sessionDateText, draftReadyUid, routerParams.sharedIntent, exercises.length, resetElapsedTimer])
  );

  useEffect(() => {
    const uid = activeUid;
    const draftId = routerParams.savedAssistantDraftId;
    if (!routerParams.showSharedRoutines || !uid) return;
    let current = true;
    const task = scheduleAfterInteractions(async () => {
      if (!current || auth.currentUser?.uid !== uid) return;
      const refreshLibrary = loadRoutines();
      let routine: Routine | null = null;
      let message: string | null = null;
      if (draftId) {
        try {
          const matches = await getDocs(query(collection(db, "users", uid, "routines"), where("assistantDraftId", "==", draftId), limit(2)));
          const match = matches.docs[0];
          if (matches.size === 1 && match) routine = readSavedRoutine(match.id, match.data());
          else message = "Open your saved routine from the list.";
        } catch {
          message = "Couldn't open the saved routine directly. Try opening it from the list.";
        }
      }
      await refreshLibrary;
      if (!current || auth.currentUser?.uid !== uid) return;
      setRoutineListInitialOffset(0);
      routineListOffset.current = 0;
      setRoutinePreview(routine);
      setRoutinePreviewMessage(message);
      setShowMyRoutinesModal(true);
      router.setParams({ showSharedRoutines: "", savedAssistantDraftId: "" });
    });
    return () => { current = false; task.cancel(); };
  }, [routerParams.showSharedRoutines, routerParams.savedAssistantDraftId, activeUid, auth, loadRoutines, router]);
  useEffect(() => {
    if (!routerParams.sharedProgramId) return;
    const task = scheduleAfterInteractions(() => { void loadRoutines(); });
    return () => task.cancel();
  }, [routerParams.sharedProgramId, loadRoutines]);

  useEffect(() => {
    if (!uiFeedback) return;
    const timer = setTimeout(() => setUiFeedback(null), 2800);
    return () => clearTimeout(timer);
  }, [uiFeedback]);

  useEffect(() => {
    favoriteHydrationTaskRef.current?.cancel();
    favoriteHydrationTaskRef.current = scheduleAfterInteractions(async () => {
      await loadFavoriteExercises();
    });
    return () => {
      favoriteHydrationTaskRef.current?.cancel();
    };
  }, [loadFavoriteExercises]);

  useEffect(() => {
    let cancelled = false;
    const loadCatalog = async () => {
      const remote = await loadFreeExerciseDbCatalog();
      if (cancelled || !remote.length) return;
      setFreeDbCatalog(remote);
    };
    const task = scheduleAfterInteractions(loadCatalog);
    return () => {
      cancelled = true;
      task.cancel();
    };
  }, []);

  useEffect(() => {
    if (!activeUid || favoritesHydratedUid !== activeUid) return;
    const scopedKey = `${FAVORITES_KEY_PREFIX}:${activeUid}`;
    AsyncStorage.setItem(scopedKey, JSON.stringify(favoriteExercises)).catch((error) =>
      console.log("Failed to save favorite exercises", error)
    );
  }, [favoriteExercises, activeUid, favoritesHydratedUid]);

  useEffect(() => {
    if (!activeUid) {
      const task = scheduleAfterInteractions(() => {
        setRestPreferenceByName({});
        setRestPrefsHydratedUid(null);
      });
      return () => task.cancel();
    }
    const loadRestPreferences = async () => {
      try {
        const scopedKey = `${REST_PREFS_KEY_PREFIX}:${activeUid}`;
        let raw = await AsyncStorage.getItem(scopedKey);
        // Backward compatibility with pre-scoped rest prefs key.
        if (!raw) {
          raw = await AsyncStorage.getItem(REST_PREFS_KEY);
        }
        if (!raw) {
          setRestPreferenceByName({});
          return;
        }
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          const next: Record<string, number> = {};
          Object.entries(parsed).forEach(([key, value]) => {
            const parsedValue = Number(value);
            if (Number.isFinite(parsedValue) && parsedValue > 0) {
              next[key] = parsedValue;
            }
          });
          setRestPreferenceByName(next);
        } else {
          setRestPreferenceByName({});
        }
      } catch (error) {
        console.log("Failed to load rest preferences", error);
        setRestPreferenceByName({});
      } finally {
        setRestPrefsHydratedUid(activeUid);
      }
    };
    void loadRestPreferences();
  }, [activeUid]);

  useEffect(() => {
    if (!activeUid || restPrefsHydratedUid !== activeUid) return;
    const scopedKey = `${REST_PREFS_KEY_PREFIX}:${activeUid}`;
    AsyncStorage.setItem(scopedKey, JSON.stringify(restPreferenceByName)).catch((error) =>
      console.log("Failed to save rest preferences", error)
    );
  }, [restPreferenceByName, activeUid, restPrefsHydratedUid]);

  useEffect(() => {
    if (!exercises.length) return;
    const task = scheduleAfterInteractions(() => {
    const previousPreferences = appliedRestPreferencesRef.current;
    appliedRestPreferencesRef.current = Object.fromEntries(exercises.map((exercise) => [exercise.id, exercise.plannedRestSec ?? restPreferenceByName[exercise.name.trim().toLowerCase()] ?? 90]));
    setRestPreferenceByExercise((prev) => {
      const next: Record<string, number> = {};
      exercises.forEach((exercise) => {
        const key = exercise.name.trim().toLowerCase();
        next[exercise.id] = exercise.plannedRestSec ?? restPreferenceByName[key] ?? 90;
      });
      return next;
    });
    setRestTimerByExercise((prev) => {
      const next = { ...prev };
      exercises.forEach((exercise) => {
        const key = exercise.name.trim().toLowerCase();
        const restSeconds = exercise.plannedRestSec ?? restPreferenceByName[key] ?? 90;
        const current = next[exercise.id];
        if (!current) {
          next[exercise.id] = { remainingSec: restSeconds, running: false };
          return;
        }
        // Editing a set must not reset a paused or completed rest countdown.
        if (!current.running && previousPreferences[exercise.id] != null && previousPreferences[exercise.id] !== restSeconds) {
          next[exercise.id] = { remainingSec: restSeconds, running: false };
        }
      });
      return next;
    });
    });
    return () => task.cancel();
  }, [exercises, restPreferenceByName]);

  useEffect(() => {
    const delay = nextRestDeadlineDelay(restTimerByExercise, Date.now());
    if (delay === null) return;
    const refresh = () => {
      setRestTimerByExercise((prev) => {
        let mutated = false;
        const next: typeof prev = {};
        Object.entries(prev).forEach(([exerciseId, timer]) => {
          if (!timer.running) {
            next[exerciseId] = timer;
            return;
          }
          const updated = advanceRest(timer, Date.now());
          if (updated !== timer) mutated = true;
          next[exerciseId] = updated;
        });
        return mutated ? next : prev;
      });
    };
    const deadline = setTimeout(refresh, delay);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => { clearTimeout(deadline); subscription.remove(); };
  }, [restTimerByExercise]);

  const stopGong = useCallback(() => { gongPlayerRef.current?.pause(); }, []);
  const restAlerts = useRestAlerts(activeUid, workoutSlot, draftReadyUid === activeUid, restTimerByExercise, exercises, playGong, stopGong);
  const { reconcileProgramCompletion } = useEventCallbacks({ reconcileProgramCompletion: () => {
    if (!activeUid || auth.currentUser?.uid !== activeUid || draftReadyUid !== activeUid || !draftHydratedRef.current || !programCompletion.workoutId || saving) return;
    setCompletedProgramWorkoutId(programCompletion.workoutId);
    pauseElapsedTimer();
    setRestTimerByExercise(previous => Object.fromEntries(Object.entries(previous).map(([id, clock]) => [id, { ...clock, running: false, endsAtMs: undefined }])));
    restAlerts.clear();
    setWorkoutView("choices");
  } });
  useEffect(() => { reconcileProgramCompletion(); }, [reconcileProgramCompletion, programCompletion.key, programCompletion.workoutId, draftReadyUid, draftReload, saving]);
  const completeRestAlert = restAlerts.complete;
  useEffect(() => {
    const previous = restTimerSnapshotRef.current;
    Object.entries(restTimerByExercise).forEach(([exerciseId, timer]) => {
      const prior = previous[exerciseId];
      const completedNow =
        prior != null &&
        prior.running &&
        prior.remainingSec > 0 &&
        !timer.running &&
        timer.remainingSec === 0;
      if (completedNow) {
        void completeRestAlert(exerciseId, prior.endsAtMs);
      }
    });
    restTimerSnapshotRef.current = restTimerByExercise;
  }, [restTimerByExercise, completeRestAlert]);

  useEffect(() => {
    return () => {
      if (gongPlayerRef.current) {
        gongPlayerRef.current.release();
        gongPlayerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!undoDeletedSet) return;
    const timeout = setTimeout(() => setUndoDeletedSet(null), 5000);
    return () => clearTimeout(timeout);
  }, [undoDeletedSet]);

  useEffect(() => {
    const names = Array.from(
      new Set(
        exercises
          .map((exercise) => exercise.name.trim())
          .filter((name) => Boolean(name) && Boolean(findCatalogExercise(name)))
      )
    );
    if (!names.length) return;
    let cancelled = false;
    const loadImages = async () => {
      const resolved = await resolveFreeExerciseDbImagesForNames(names);
      if (cancelled) return;
      setExerciseImageMap((prev) => ({ ...prev, ...resolved }));
    };
    void loadImages();
    return () => {
      cancelled = true;
    };
  }, [exercises, findCatalogExercise]);

  useEffect(() => {
    if (!activeRestTimerExerciseId) return;
    const exists = exercises.some((exercise) => exercise.id === activeRestTimerExerciseId);
    if (!exists) {
      const task = scheduleAfterInteractions(() => {
        setShowRestTimerModal(false);
        setActiveRestTimerExerciseId(null);
      });
      return () => task.cancel();
    }
  }, [activeRestTimerExerciseId, exercises]);

  useEffect(() => {
    if (!activeExerciseActionId) return;
    const exists = exercises.some((exercise) => exercise.id === activeExerciseActionId);
    if (!exists) {
      const task = scheduleAfterInteractions(() => {
        setShowExerciseActionsModal(false);
        setActiveExerciseActionId(null);
      });
      return () => task.cancel();
    }
  }, [activeExerciseActionId, exercises]);

  const addEmptySet = (exerciseId: string) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exerciseId
          ? {
              ...ex,
              sets: [
                ...ex.sets,
                {
                  weightKg: null,
                  reps: "",
                  rpe: "",
                  distanceKm: null,
                  durationSec: null,
                  zone: getExerciseMode(ex.name) === "cardio" ? getExerciseZone(ex) : "",
                  setType: "normal",
                  done: false,
                },
              ],
            }
          : ex
      )
    );
  };

  const setSetDone = (exerciseId: string, setIndex: number, nextDone: boolean) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exerciseId
          ? {
              ...ex,
              sets: ex.sets.map((s, idx) => (idx === setIndex ? { ...s, done: nextDone } : s)),
            }
          : ex
      )
    );
  };

  const toggleSetDone = (exerciseId: string, setIndex: number) => {
    const toggleKey = `${exerciseId}:${setIndex}`;
    if (lastSetToggleAtRef.current[toggleKey]) return;
    lastSetToggleAtRef.current[toggleKey] = 1;
    setTimeout(() => {
      delete lastSetToggleAtRef.current[toggleKey];
    }, 120);

    const exercise = exercises.find((ex) => ex.id === exerciseId);
    const targetSet = exercise?.sets?.[setIndex];
    if (!targetSet) return;
    const nextDone = !targetSet.done;
    setSetDone(exerciseId, setIndex, nextDone);
    if (nextDone) {
      if (!routineBuilderMode) autoStartWorkoutTimer();
      lastCompletedSetByExerciseRef.current[exerciseId] = setIndex;
      startRestTimer(exerciseId);
      return;
    }
    resetRestTimer(exerciseId);
    delete lastCompletedSetByExerciseRef.current[exerciseId];
  };

  const updateSetWeight = (exerciseId: string, setIndex: number, unit: Unit, value: string) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exerciseId
          ? {
            ...ex,
            sets: ex.sets.map((s, idx) =>
              idx === setIndex
                ? getExerciseMode(ex.name) === "cardio"
                  ? { ...s, distanceKm: parseDistanceKm(value, unit) }
                  : {
                      ...s,
                      weightKg:
                        value.trim() === "" || Number.isNaN(parseFloat(value))
                          ? null
                          : unit === "kg"
                            ? parseFloat(value)
                            : convertWeight(parseFloat(value), "lbs", "kg"),
                      weightText: value,
                    }
                : s
            ),
          }
          : ex
      )
    );
  };

  const updateSetReps = (exerciseId: string, setIndex: number, value: string) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exerciseId
          ? {
            ...ex,
            sets: ex.sets.map((s, idx) =>
              idx === setIndex
                ? getExerciseMode(ex.name) === "cardio"
                  ? { ...s, durationSec: parseDurationSecFromInput(value) }
                  : { ...s, reps: value }
                : s
            ),
          }
          : ex
      )
    );
  };

  const updateSetRpe = (exerciseId: string, setIndex: number, value: string) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exerciseId
          ? {
              ...ex,
              sets: ex.sets.map((s, idx) =>
                idx === setIndex
                  ? getExerciseMode(ex.name) === "cardio"
                    ? { ...s, zone: value }
                    : { ...s, rpe: effortToRpe(value, effortScale), effortInput: { scale: effortScale, value, canonicalRpe: effortToRpe(value, effortScale) } }
                  : s
              ),
            }
          : ex
      )
    );
  };

  const copyLastSetToCurrent = (exerciseId: string, setIndex: number) => {
    const exercise = exercises.find((item) => item.id === exerciseId);
    if (!exercise) return;
    const previousSets = previousExerciseSetsByName.get(normalizeExerciseName(exercise.name)) ?? [];
    const previous = setRowPresentation(exercise.sets, previousSets)[setIndex]?.previous;
    if (!previous) {
      setUiFeedback("No previous set is available to copy.");
      return;
    }
    const mode = getExerciseMode(exercise.name);
    setExercises((prev) =>
      prev.map((item) =>
        item.id !== exerciseId
          ? item
          : {
              ...item,
              sets: item.sets.map((set, index) =>
                index !== setIndex
                  ? set
                  : copySetPrescription(set, previous, mode)
              ),
            }
      )
    );
  };

  const moveExercise = (exerciseId: string, direction: -1 | 1) => {
    setExercises((prev) => {
      const fromIndex = prev.findIndex((exercise) => exercise.id === exerciseId);
      const toIndex = fromIndex + direction;
      if (fromIndex < 0 || toIndex < 0 || toIndex >= prev.length) return prev;
      const next = [...prev];
      [next[fromIndex], next[toIndex]] = [next[toIndex], next[fromIndex]];
      return next;
    });
  };
  const updateSetType = (exerciseId: string, setIndex: number, setType: SetType) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exerciseId
          ? {
              ...ex,
              sets: ex.sets.map((s, idx) => (idx === setIndex ? { ...s, setType } : s)),
            }
          : ex
      )
    );
  };

  const updateExerciseNotes = (exerciseId: string, notes: string) => {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === exerciseId ? { ...ex, notes } : ex))
    );
  };

  const updateExerciseTempo = (exerciseId: string, tempo: string) => {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === exerciseId ? { ...ex, tempo } : ex))
    );
  };
  const updateCardioSessionType = (
    exerciseId: string,
    value: "steady" | "intervals" | "sprint" | "recovery"
  ) => {
    setExercises((prev) => prev.map((ex) => (ex.id === exerciseId ? { ...ex, cardioSessionType: toggleCardioChoice(ex.cardioSessionType, value) } : ex)));
  };
  const updateCardioEffortLevel = (
    exerciseId: string,
    value: "easy" | "moderate" | "hard" | "max"
  ) => {
    setExercises((prev) => prev.map((ex) => (ex.id === exerciseId ? { ...ex, cardioEffortLevel: toggleCardioChoice(ex.cardioEffortLevel, value) } : ex)));
  };
  const openCardioTimeModal = (exerciseId: string, setIndex: number, currentSec: number | null | undefined) => {
    Keyboard.dismiss();
    setEditingSet(`${exerciseId}:${setIndex}`);
    const sec = Math.max(0, currentSec ?? 0);
    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    setCardioTimeHoursText(String(hours).padStart(2, "0"));
    setCardioTimeMinutesText(String(minutes).padStart(2, "0"));
    setCardioTimeTarget({ exerciseId, setIndex });
    setShowCardioTimeModal(true);
  };
  const resetCardioTimeModal = () => {
    setCardioTimeHoursText("00");
    setCardioTimeMinutesText("00");
  };
  const applyCardioTimeModal = () => {
    if (!cardioTimeTarget) return;
    const h = Number(cardioTimeHoursText.trim());
    const m = Number(cardioTimeMinutesText.trim());
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || m < 0 || m > 59) {
      showAppAlert("Invalid time", "Use non-negative hours and minutes (minutes 0-59).");
      return;
    }
    const nextSec = Math.round(h) * 3600 + Math.round(m) * 60;
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === cardioTimeTarget.exerciseId
          ? {
              ...ex,
              sets: ex.sets.map((s, idx) => (idx === cardioTimeTarget.setIndex ? { ...s, durationSec: nextSec } : s)),
            }
          : ex
      )
    );
    setShowCardioTimeModal(false);
    setCardioTimeTarget(null);
  };
  const openCardioDistanceModal = (exerciseId: string, setIndex: number, currentKm: number | null, unit: Unit) => {
    Keyboard.dismiss();
    setEditingSet(`${exerciseId}:${setIndex}`);
    distanceWholeEntry.reset();
    distanceDecimalEntry.reset();
    const display = currentKm == null ? 0 : unit === "mi" ? currentKm / 1.60934 : currentKm;
    const normalized = Math.max(0, Math.round(display * 100) / 100);
    const whole = Math.floor(normalized);
    const decimal = Math.round((normalized - whole) * 100);
    setCardioDistanceWholeText(String(whole));
    setCardioDistanceDecimalText(String(decimal).padStart(2, "0"));
    setCardioDistanceTarget({ exerciseId, setIndex });
    setShowCardioDistanceModal(true);
  };
  const resetCardioDistanceModal = () => {
    setCardioDistanceWholeText("0");
    setCardioDistanceDecimalText("00");
  };
  const applyCardioDistanceModal = (unit: Unit) => {
    if (!cardioDistanceTarget) return;
    const whole = Number(cardioDistanceWholeText.trim());
    const decimalRaw = cardioDistanceDecimalText.trim();
    const decimal = Number(decimalRaw);
    if (!Number.isFinite(whole) || !Number.isFinite(decimal) || whole < 0 || decimal < 0 || decimal > 99) {
      showAppAlert("Invalid distance", "Use valid whole and decimal values (decimal 00-99).");
      return;
    }
    const decimalPart = decimalRaw.length <= 1 ? decimal / 10 : decimal / 100;
    const combined = whole + decimalPart;
    const km = unit === "mi" ? combined * 1.60934 : combined;
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === cardioDistanceTarget.exerciseId
          ? {
              ...ex,
              sets: ex.sets.map((s, idx) => (idx === cardioDistanceTarget.setIndex ? { ...s, distanceKm: km } : s)),
            }
          : ex
      )
    );
    setShowCardioDistanceModal(false);
    setCardioDistanceTarget(null);
  };

  const toggleFavoriteExercise = useCallback((exerciseName: string) => {
    const needle = exerciseName.trim().toLowerCase();
    if (!needle) return;
    setFavoriteExercises((prev) => {
      const exists = prev.some((entry) => entry.toLowerCase() === needle);
      if (exists) return prev.filter((entry) => entry.toLowerCase() !== needle);
      return [...prev, exerciseName.trim()];
    });
  }, []);

  const openExerciseDemo = async (exerciseName: string) => {
    const catalogExercise = findCatalogExercise(exerciseName);
    if (!catalogExercise) {
      showAppAlert("No demo available", "This custom exercise does not have a demo yet.");
      return;
    }
    const key = imageLookupKey(exerciseName);
    const resolved = await resolveFreeExerciseDbImagesForNames([exerciseName]);
    const next = resolved[key] ?? [];
    if (next.length) {
      setExerciseImageMap((prev) => ({ ...prev, ...resolved }));
    }
    const remoteImages = next.length ? next : exerciseImageMap[key] ?? [];
    if (!catalogExercise && !remoteImages.length) {
      setUiFeedback("No demo available for this exercise yet.");
      return;
    }
    setActiveDemoImageUris(remoteImages.slice(0, 2));
    setActiveDemoExercise(catalogExercise);
    setShowExerciseDemo(true);
  };

  const closeExerciseDemo = () => {
    setShowExerciseDemo(false);
    setActiveDemoExercise(null);
    setActiveDemoImageUris([]);
  };

  const openExerciseActions = (exerciseId: string) => {
    setActiveExerciseActionId(exerciseId);
    setShowExerciseActionsModal(true);
  };

  const closeExerciseActions = () => {
    setShowExerciseActionsModal(false);
    setActiveExerciseActionId(null);
  };

  const openRestTimerModal = (exerciseId: string) => {
    setActiveRestTimerExerciseId(exerciseId);
    setShowRestTimerModal(true);
  };

  const closeRestTimerModal = () => {
    setShowRestTimerModal(false);
    setActiveRestTimerExerciseId(null);
  };

  const removeSetWithUndo = (exerciseId: string, setIndex: number) => {
    setExercises((prev) => {
      const exercise = prev.find((item) => item.id === exerciseId);
      if (!exercise || !exercise.sets[setIndex]) return prev;
      const set = exercise.sets[setIndex];
      setUndoDeletedSet({ exerciseId, setIndex, set });
      return prev.map((item) =>
        item.id === exerciseId
          ? { ...item, sets: item.sets.filter((_, index) => index !== setIndex) }
          : item
      );
    });
  };

  const undoRemoveSet = () => {
    if (!undoDeletedSet) return;
    setExercises((prev) =>
      prev.map((exercise) => {
        if (exercise.id !== undoDeletedSet.exerciseId) return exercise;
        const nextSets = [...exercise.sets];
        const targetIndex = Math.min(undoDeletedSet.setIndex, nextSets.length);
        nextSets.splice(targetIndex, 0, undoDeletedSet.set);
        return { ...exercise, sets: nextSets };
      })
    );
    setUndoDeletedSet(null);
    setUiFeedback("Set restored.");
  };

  const setRestPreference = (exerciseId: string, seconds: number) => {
    if (seconds === 0) restAlerts.cancel(exerciseId);
    setExercises(all => all.map(e => e.id === exerciseId && e.plannedRestSec != null ? { ...e, plannedRestSec: seconds } : e));
    setRestPreferenceByExercise((prev) => ({ ...prev, [exerciseId]: seconds }));
    const exerciseName = exercises.find((exercise) => exercise.id === exerciseId)?.name;
    if (exerciseName) {
      setRestPreferenceByName((prev) => ({
        ...prev,
        [exerciseName.trim().toLowerCase()]: seconds,
      }));
    }
    setRestTimerByExercise((prev) => {
      const current = prev[exerciseId];
      if (current?.running && seconds > 0) return prev;
      return { ...prev, [exerciseId]: { remainingSec: seconds, running: false } };
    });
  };

  const applyCustomRestPreference = (exerciseId: string) => {
    const raw = (restCustomInputByExercise[exerciseId] ?? "").trim();
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setUiFeedback("Enter a valid custom rest time in seconds.");
      return;
    }
    const capped = Math.min(900, Math.max(15, Math.round(parsed)));
    setRestPreference(exerciseId, capped);
    setRestCustomInputByExercise((prev) => ({ ...prev, [exerciseId]: `${capped}` }));
  };

  const startRestTimer = (exerciseId: string) => {
    const fallback = restPreferenceByExercise[exerciseId] ?? 90;
    if (fallback <= 0) return;
    void restAlerts.request();
    const clock = startRest(restTimerByExercise[exerciseId], fallback, Date.now());
    restAlerts.start(exerciseId, exercises.find((exercise) => exercise.id === exerciseId)?.name ?? "Rest timer", clock.endsAtMs);
    setRestTimerByExercise((prev) => {
      return { ...prev, [exerciseId]: clock };
    });
  };

  const pauseRestTimer = (exerciseId: string) => {
    restAlerts.cancel(exerciseId);
    setRestTimerByExercise((prev) => {
      const current = prev[exerciseId];
      if (!current) return prev;
      return { ...prev, [exerciseId]: pauseRest(current, Date.now()) };
    });
  };

  const resetRestTimer = (exerciseId: string) => {
    restAlerts.cancel(exerciseId);
    const target = restPreferenceByExercise[exerciseId] ?? 90;
    setRestTimerByExercise((prev) => ({
      ...prev,
      [exerciseId]: { remainingSec: target, running: false },
    }));
  };

  const openSetMenu = (exerciseId: string, setIndex: number) => {
    setShowSetTypeHelp(false);
    setActiveSetMenu({ exerciseId, setIndex });
  };

  const closeSetMenu = () => {
    setActiveSetMenu(null);
  };

  const openTempoEditor = (exerciseId: string, currentTempo?: string) => {
    setActiveTempoExerciseId(exerciseId);
    setTempoDraftIndices(parseTempoToIndices(currentTempo));
    setShowTempoEditorModal(true);
  };

  const closeTempoEditor = () => {
    setShowTempoEditorModal(false);
    setActiveTempoExerciseId(null);
  };

  const setTempoDraftIndex = (segmentIndex: number, tokenIndex: number) => {
    setTempoDraftIndices((prev) =>
      prev.map((value, idx) => (idx === segmentIndex ? tokenIndex : value))
    );
  };

  const saveTempoDraft = () => {
    if (!activeTempoExerciseId) return;
    updateExerciseTempo(activeTempoExerciseId, formatTempoFromIndices(tempoDraftIndices));
    closeTempoEditor();
  };
  const openDatePicker = () => {
    const parsed = parseSessionDate(sessionDateText) ?? new Date();
    setDatePickerMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    setShowDatePickerModal(true);
  };
  const openDurationAdjustModal = () => {
    const currentSeconds = getElapsedSeconds();
    if (workoutTimerRunning) {
      pauseElapsedTimer();
    }
    const hours = Math.floor(currentSeconds / 3600);
    const minutes = Math.floor((currentSeconds % 3600) / 60);
    setDurationAdjustHoursText(String(hours).padStart(2, "0"));
    setDurationAdjustMinutesText(String(minutes).padStart(2, "0"));
    setShowDurationModal(true);
  };
  const startWorkoutTimer = () => {
    if (workoutTimerRunning) return;
    startElapsedTimer();
  };
  const applyDurationAdjustment = () => {
    const parsedHours = Number(durationAdjustHoursText.trim());
    const parsedMinutes = Number(durationAdjustMinutesText.trim());
    if (
      !Number.isFinite(parsedHours) ||
      !Number.isFinite(parsedMinutes) ||
      parsedHours < 0 ||
      parsedMinutes < 0 ||
      parsedMinutes > 59
    ) {
      showAppAlert("Invalid duration", "Use non-negative hours and minutes (minutes 0-59).");
      return;
    }
    const nextSeconds = Math.max(0, Math.round(parsedHours) * 3600 + Math.round(parsedMinutes) * 60);
    setElapsedDuration(nextSeconds);
    setShowDurationModal(false);
  };
  const resetDurationTimer = () => {
    resetElapsedTimer();
    setDurationAdjustHoursText("00");
    setDurationAdjustMinutesText("00");
  };

  const applySetAdjustment = (exerciseId: string, setIndex: number, unit: Unit, percent: number) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exerciseId
          ? {
              ...ex,
              sets: ex.sets.map((s, idx) => {
                if (idx !== setIndex) return s;
                if (getExerciseMode(ex.name) === "cardio") return s;
                if (s.weightKg === null || s.weightKg <= 0) return s;
                const baseline = s.baselineWeightKg ?? s.weightKg;
                const adjustedFlag = percent === 0 ? s.baselineAdjusted ?? false : true;
                if (percent === 0) {
                  return {
                    ...s,
                    baselineWeightKg: baseline,
                    baselineAdjusted: adjustedFlag,
                    weightKg: baseline,
                  };
                }
                const adjusted = baseline * (1 + percent / 100);
                return {
                  ...s,
                  baselineWeightKg: baseline,
                  baselineAdjusted: adjustedFlag,
                  weightKg: roundWeightKg(adjusted, unit),
                };
              }),
            }
          : ex
      )
    );
    closeSetMenu();
  };

  const replaceExercise = (exerciseId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const target = exercises.find((ex) => ex.id === exerciseId);
    const doReplace = () => {
      const draft = buildExerciseDraft(trimmed, exerciseId);
      setExercises((prev) => prev.map(ex => ex.id === exerciseId ? draft : ex));
      const mode = getExerciseModeByName(trimmed);
      const restSeconds = draft.plannedRestSec ?? getSavedRestPreference(trimmed);
      setExerciseUnits((prev) => ({ ...prev, [exerciseId]: mode === "cardio" ? distanceUnit : "kg" }));
      setRestPreferenceByExercise((prev) => ({ ...prev, [exerciseId]: restSeconds }));
      setRestCustomInputByExercise((prev) => ({ ...prev, [exerciseId]: "" }));
      setRestTimerByExercise((prev) => ({ ...prev, [exerciseId]: { remainingSec: restSeconds, running: false } }));
      setUiFeedback(`Replaced with ${trimmed}. Loaded its recent-set baseline when available.`);
      setReplaceTarget(null);
      setReplaceSearch("");
      setReplaceGroup("all");
    };
    if (target && target.sets.length > 0) {
      showAppDialog({
        title: "Replace exercise?",
        message: "This will reset the current sets and preload the new exercise from its recent history when available.",
        buttons: [
          { text: "Cancel", role: "cancel" },
          { text: "Replace", role: "destructive", onPress: doReplace },
        ],
      });
    } else {
      doReplace();
    }
  };

  const deleteExercise = (exerciseId: string) => {
    const target = exercises.find((ex) => ex.id === exerciseId);
    const doDelete = () => {
      restAlerts.cancel(exerciseId);
      setExercises((prev) => prev.filter((ex) => ex.id !== exerciseId));
      setExerciseUnits((prev) => {
        const copy = { ...prev };
        delete copy[exerciseId];
        return copy;
      });
      setRestPreferenceByExercise((prev) => {
        const copy = { ...prev };
        delete copy[exerciseId];
        return copy;
      });
      setRestCustomInputByExercise((prev) => {
        const copy = { ...prev };
        delete copy[exerciseId];
        return copy;
      });
      setRestTimerByExercise((prev) => {
        const copy = { ...prev };
        delete copy[exerciseId];
        return copy;
      });
      if (replaceTarget === exerciseId) {
        setReplaceTarget(null);
        setReplaceSearch("");
        setReplaceGroup("all");
      }
    };

    if (target && target.sets.length > 0) {
      showAppDialog({
        title: "Delete exercise?",
        message: "This will remove the exercise and all its sets.",
        buttons: [
          { text: "Cancel", role: "cancel" },
          { text: "Delete", role: "destructive", onPress: doDelete },
        ],
      });
    } else {
      doDelete();
    }
  };

  // A generated plan can arrive after navigation or an edit. Only the original editor can accept it.
  const changeSource = useMemo(() => ({ activeUid, exercises, workoutSlot, sessionTitle, sessionDateText, isFocused, workoutView, routineBuilderMode, saving, workoutTimerHasStarted }),
    [activeUid, exercises, workoutSlot, sessionTitle, sessionDateText, isFocused, workoutView, routineBuilderMode, saving, workoutTimerHasStarted]);
  const latestSource = useRef<typeof changeSource | null>(null);
  useLayoutEffect(() => {
    latestSource.current = changeSource;
    return () => { latestSource.current = null; };
  }, [changeSource]);

  const reviewChange = (title: string, incoming: { name: string; sets: readonly unknown[] }[], replace: () => void, append?: () => void) => {
    const current = () => activeUid && auth.currentUser?.uid === activeUid && draftHydratedRef.current &&
      latestSource.current === changeSource && isFocused && !saving && workoutView === "editor" && !routineBuilderMode;
    if (!current()) {
      if (latestSource.current?.isFocused && auth.currentUser?.uid === activeUid) showAppAlert("Workout changed", "Open the workout and try again.");
      return;
    }
    const apply = (add: boolean) => {
      if (!current()) return;
      if (add && append) { append(); return; }
      restAlerts.clear();
      setUndoDeletedSet(null);
      setDeloadBackup(null);
      setBaselineDate(null);
      replace();
    };
    if (!exercises.length && !sessionTitle.trim() && !workoutTimerHasStarted && !workoutTimerRunning && !programLink) {
      apply(false);
      return;
    }
    showAppDialog(workoutChangeDialog({ title: sessionTitle, exercises }, title, incoming,
      () => apply(false), append && exercises.length ? () => apply(true) : undefined));
  };

  const applyPastWorkout = (workout: PastWorkout) => {
      const nextExercises: Exercise[] = workout.exercises.map((ex) => ({
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        name: ex.name,
        mode: resolveExerciseMode(ex.mode, findCatalogExercise(ex.name)?.group),
        targets: normalizeExerciseTargets(ex.targets),
        groupTargets: normalizeGroupTargets(ex.groupTargets),
        notes: ex.notes ?? "",
        tempo: (ex.mode === "cardio" ? ex.zone : ex.tempo) ?? "",
        cardioSessionType: ex.cardioSessionType,
        cardioEffortLevel: ex.cardioEffortLevel,
        sets: ex.sets.map((s) => ({
          weightKg: s.weightKg ?? null,
          reps: s.reps,
          rpe: "",
          targetRpe: s.targetRpe ?? null,
          distanceKm: s.distanceKm ?? null,
          durationSec: s.durationSec ?? null,
          zone: s.zone ?? "",
          setType: toSetType(s.setType),
          done: false,
          baselineWeightKg: s.weightKg ?? null,
          baselineReps: s.reps,
        })),
      }));
    setRecommendationUsage(parseRecommendationUsage());
    resetGuidance();
    setAppliedGuidance(null);
    setExercises(nextExercises);
    setLastAppliedRoutineId(null); setLastAppliedRoutineName(null);
    setSessionTitle(workout.title || "Workout");
    setSessionDateText(toLocalDateKey(new Date()));
    resetElapsedTimer();
    setBaselineDate(workout.date);
    setRecommendationSummary([]);
    setExerciseUnits(() => {
      const next: Record<string, Unit> = {};
      nextExercises.forEach((ex) => {
        next[ex.id] = resolveExerciseMode(ex.mode, findCatalogExercise(ex.name)?.group) === "cardio" ? distanceUnit : "kg";
      });
      return next;
    });
    setRestPreferenceByExercise(() => {
      const next: Record<string, number> = {};
      nextExercises.forEach((ex) => {
        next[ex.id] = getSavedRestPreference(ex.name);
      });
      return next;
    });
    setRestCustomInputByExercise({});
    setRestTimerByExercise(() => {
      const next: Record<string, { remainingSec: number; running: boolean }> = {};
      nextExercises.forEach((ex) => {
        const restSeconds = getSavedRestPreference(ex.name);
        next[ex.id] = { remainingSec: restSeconds, running: false };
      });
      return next;
    });
  };

  const [reviewSkipped, setReviewSkipped] = useState(false);
  const finish = useMemo(() => showFinishModal ? finishSummary(exercises, name => getExerciseMode(name) === "cardio") : null,
    [showFinishModal, exercises, getExerciseMode]);
  const finishWorkout = () => {
    setReviewSkipped(false);
    if (!exercises.length) return;
    setFollowedAnswer(null);
    setHelpfulAnswer(null);
    setTodayPlanHelpful(null);
    setShowFinishTitleInput(!sessionTitle.trim());
    setShowFinishModal(true);
  };

  const discardWorkout = () => {
    if (!exercises.length && !sessionTitle.trim()) return;
    setShowDiscardConfirmModal(true);
  };

  const confirmDiscardWorkout = async () => {
    const uid = auth.currentUser?.uid;
    if (uid) {
      try { await removeParkedDraft(uid,workoutSlot); }
      catch { setUiFeedback("Couldn't discard the workout. Please try again."); return; }
    }
    setProgramLink(null);setCompletedProgramWorkoutId(null);setDeloadBackup(null);setWorkoutSaveId(null);workoutSaveIdRef.current=null;setWorkoutSlot(freshSessionSlot());setWorkoutView("choices");
    restAlerts.clear();
    setRecommendationUsage(parseRecommendationUsage());
    resetGuidance();
    setAppliedGuidance(null);
    setExercises([]);
    setExerciseUnits({});
    setRestPreferenceByExercise({});
    setRestCustomInputByExercise({});
    setRestTimerByExercise({});
    setSessionTitle("");
    setSessionDateText(toLocalDateKey(new Date()));
    resetElapsedTimer();
    setBaselineDate(null);
    setFollowedAnswer(null);
    setHelpfulAnswer(null);
    setTodayPlanHelpful(null);
    setShowFinishTitleInput(false);
    setShowFinishModal(false);
    setShowDiscardConfirmModal(false);
    setRecommendationSummary([]);
    setLastAppliedRoutineId(null); setLastAppliedRoutineName(null);
    const user = auth.currentUser;
    if (user) {
      AsyncStorage.removeItem(getDraftKey(user.uid)).catch(() => {});
    }
  };

  const saveWorkout = async () => {
    if (saving) return;
    const user = auth.currentUser;
    if (!user) {
      showAppAlert("Not signed in", "Please sign in again to save your workout.");
      return;
    }
    try {
      setSaving(true);
      const parsedSessionDate = parseSessionDate(sessionDateText);
      if (!parsedSessionDate) {
        showAppAlert("Invalid date", "Use YYYY-MM-DD format.");
        setSaving(false);
        return;
      }
      const sanitizedExercises = exercises
        .map((ex) => {
        const mode = getExerciseMode(ex.name);
        const cleanedSets = ex.sets.filter(set => includeInWorkout(set, mode === "cardio"));
          return cleanedSets.length
            ? {
                ...ex,
                mode,
                notes: String(ex.notes || "").trim(),
                tempo: mode === "cardio" ? "" : String(ex.tempo || "").trim(),
                zone: mode === "cardio" ? String(getExerciseZone(ex) || "").trim() : "",
                cardioSessionType: ex.cardioSessionType,
                cardioEffortLevel: ex.cardioEffortLevel,
                sets: cleanedSets.map((set) => ({
                  ...set,
                  rpe: mode === "cardio" ? "" : String(set.rpe || "").trim(),
                  targetRpe: set.targetRpe ?? null,
                  zone: String(set.zone || "").trim(),
                  setType: toSetType(set.setType),
                })),
              }
            : null;
        })
        .filter(Boolean) as (Exercise & { mode: ExerciseMode; zone?: string })[];

      const invalidTempoExercise = sanitizedExercises.find(
        (exercise) => exercise.mode !== "cardio" && !isValidTempo(exercise.tempo || "")
      );
      if (invalidTempoExercise) {
        showAppAlert("Invalid tempo", `${invalidTempoExercise.name}: ${TEMPO_FORMAT_HINT}`);
        setSaving(false);
        return;
      }

      const invalidRpe = sanitizedExercises.find((exercise) =>
        exercise.mode !== "cardio" &&
        exercise.sets.some((set) => !isValidWorkoutEffort(set.rpe))
      );
      if (invalidRpe) {
        showAppAlert(`Invalid ${effortLabel(effortScale)}`, effortScale === "rir" ? "RIR must be a number between 0 and 4." : "RPE must be a number between 6 and 10.");
        setSaving(false);
        return;
      }

      const totalCleanSets = sanitizedExercises.reduce((sum, ex) => sum + ex.sets.length, 0);
      if (totalCleanSets === 0) {
        showAppAlert("No completed sets", "Mark at least one set Done before saving your workout.");
        setSaving(false);
        return;
      }

      const payload = {
        title: sessionTitle || "Workout",
        date: Timestamp.fromDate(parsedSessionDate),
        durationMin: Math.floor(getElapsedSeconds() / 60),
        trainingPhase: sessionPhase,
        exercises: sanitizedExercises.map((ex) => ({
          name: ex.name,
          targets: ex.mode === "cardio" ? null : normalizeExerciseTargets(ex.targets),
          groupTargets: normalizeGroupTargets(ex.groupTargets),
          mode: ex.mode,
          notes: String(ex.notes || "").trim(),
          tempo: ex.mode === "cardio" ? "" : String(ex.tempo || "").trim(),
          zone: ex.mode === "cardio" ? String(ex.zone || "").trim() : "",
          cardioSessionType: ex.mode === "cardio" ? ex.cardioSessionType ?? null : null,
          cardioEffortLevel: ex.mode === "cardio" ? ex.cardioEffortLevel ?? null : null,
          sets: ex.sets.map((s) => ({
            weightKg: ex.mode === "cardio" ? null : s.weightKg,
            reps: ex.mode === "cardio" ? "" : s.reps,
            distanceKm: ex.mode === "cardio" ? s.distanceKm ?? null : null,
            durationSec: ex.mode === "cardio" ? s.durationSec ?? null : null,
            zone: ex.mode === "cardio" ? String(s.zone || "").trim() : null,
            setType: toSetType(s.setType),
            targetRpe: s.targetRpe ?? null,
            rpe:
              ex.mode === "cardio" || String(s.rpe || "").trim() === ""
                ? null
                : Number.isFinite(Number(s.rpe))
                ? Number(String(s.rpe).trim())
                : null,
          })),
        })),
        ...recommendationFeedback(recommendationUsage, feedbackAnswers),
        createdAt: Timestamp.now(),
      };
      const saveId = workoutSaveIdRef.current ?? doc(collection(db, "users", user.uid, "workouts")).id;
      workoutSaveIdRef.current = saveId; setWorkoutSaveId(saveId);
      await AsyncStorage.setItem(getDraftKey(user.uid), serializeWorkoutDraft({ ...workoutDraftPayload, workoutSaveId: saveId }));
      try {
        await saveLinkedWorkout(user.uid, saveId, payload, programLink);
      } catch (error) {
        if (!(error instanceof ProgramScheduleChangedError)) throw error;
        const saveSeparately = await confirmAppDialog(
          "Program schedule changed",
          "This workout’s original assignment changed. You can save what you logged as a separate workout and leave the program schedule as it is.",
          "Save separately",
        );
        if (!saveSeparately || auth.currentUser?.uid !== user.uid) return;
        await saveLinkedWorkout(user.uid, saveId, payload, null);
      }
      appGuide?.event("workout-saved");
      await removeParkedDraft(user.uid, workoutSlot);
      setProgramLink(null); setCompletedProgramWorkoutId(null); setDeloadBackup(null); setWorkoutSaveId(null); workoutSaveIdRef.current = null; setWorkoutSlot(freshSessionSlot());
      setWorkoutView("choices");
      restAlerts.clear();
      setRecommendationUsage(parseRecommendationUsage());
      resetGuidance();
      setAppliedGuidance(null);
      const appliedRoutineId = lastAppliedRoutineId;
      const routineSnapshot = sanitizedExercises as Exercise[];
      setExercises([]);
      setExerciseUnits({});
      setRestPreferenceByExercise({});
      setRestCustomInputByExercise({});
      setRestTimerByExercise({});
      setSessionTitle("");
      setSessionDateText(toLocalDateKey(new Date()));
      resetElapsedTimer();
      setRecommendationSummary([]);
      setLastAppliedRoutineId(null); setLastAppliedRoutineName(null);
      setBaselineDate(null);
      AsyncStorage.removeItem(getDraftKey(user.uid)).catch(() => { });
      setShowFinishModal(false);
      setShowFinishTitleInput(false);
      await loadPastWorkouts();
      if (appliedRoutineId) {
        setCompletedRoutineId(appliedRoutineId);
        setCompletedRoutineSnapshot(routineSnapshot);
      }
      setShowWorkoutSavedModal(true);
    } catch (e) {
      console.log("Error saving workout", e);
      showAppAlert("Save failed", "We couldn't save your workout. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const toggleExerciseUnit = (exerciseId: string, next: Unit) => {
    setExerciseUnits((prev) => {
      const current = prev[exerciseId] || "kg";
      if (current === next) return prev;
      return { ...prev, [exerciseId]: next };
    });
    setExercises((prev) =>
      prev.map((exercise) =>
        exercise.id === exerciseId
          ? { ...exercise, sets: exercise.sets.map((set) => ({ ...set, weightText: undefined })) }
          : exercise
      )
    );
  };

  const duplicateLastSet = (exerciseId: string) => {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        if (!ex.sets.length) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [...ex.sets, duplicateSetPrescription(last)],
        };
      })
    );
  };

  const buildRoutineExercisesFromEditor = (source: Exercise[] = exercises) =>
    source.map((exercise) => ({
      name: exercise.name,
      targets: getExerciseMode(exercise.name) === "cardio" ? null : normalizeExerciseTargets(exercise.targets),
      groupTargets: normalizeGroupTargets(exercise.groupTargets),
      notes: String(exercise.notes || "").trim(),
      tempo: getExerciseMode(exercise.name) === "cardio" ? "" : String(exercise.tempo || "").trim(),
      zone: getExerciseMode(exercise.name) === "cardio" ? String(getExerciseZone(exercise) || "").trim() : "",
      mode: getExerciseMode(exercise.name),
      unit: exerciseDisplayUnit(getExerciseMode(exercise.name), exerciseUnits[exercise.id], distanceUnit),
      restSec: restPreferenceByExercise[exercise.id] ?? 90,
      cardioSessionType:
        getExerciseMode(exercise.name) === "cardio" ? exercise.cardioSessionType ?? null : null,
      cardioEffortLevel:
        getExerciseMode(exercise.name) === "cardio" ? exercise.cardioEffortLevel ?? null : null,
      sets: exercise.sets.map((set) => ({
        reps: String(set.reps || "").trim(),
        defaultWeightKg: typeof set.weightKg === "number" ? set.weightKg : null,
        targetRpe: set.targetRpe ?? null,
        defaultDistanceKm: typeof set.distanceKm === "number" ? set.distanceKm : null,
        defaultDurationSec: typeof set.durationSec === "number" ? set.durationSec : null,
        defaultZone: String(set.zone || "").trim(),
        setType: toSetType(set.setType),
      })),
    }));

  const startRoutineBuilder = async (copy: boolean) => {
    if (!draftHydratedRef.current || !activeUid || auth.currentUser?.uid !== activeUid) return;
    try {
      const slot = "builder:workout:" + doc(collection(db, "users", activeUid, "routines")).id;
      await switchWorkoutPath(slot, {
        exercises: copy ? exercises.map(ex => ({ ...ex, sets: ex.sets.map(set => ({ ...set, done: false })) })) : [],
        exerciseUnits: copy ? exerciseUnits : {},
        sessionTitle: copy ? sessionTitle : "",
        sessionDateText: toLocalDateKey(new Date()), elapsedSeconds: 0,
        routineBuilderMode: true, routineBuilderReturnSlot: workoutSlot, programLink: null,
      });
      if (auth.currentUser?.uid === activeUid) setShowRoutineStartModal(false);
    } catch {
      showAppAlert("Couldn't open routine", "Your workout is still here. Try again.");
    }
  };

  const beginCreateRoutine = () => {
    if (!exercises.length && !sessionTitle.trim()) {
      void startRoutineBuilder(false);
      return;
    }
    setShowRoutineStartModal(true);
  };

  const openCreateRoutineModal = () => {
    setEditingRoutineId(null);
    setRoutineNameInput(sessionTitle.trim() || "New routine");
    setRoutineFormError(null);
    setShowRoutineNameModal(true);
  };

  const openEditRoutineModal = (routine: Routine) => {
    setEditingRoutineId(routine.id);
    setRoutineNameInput(routine.name);
    setRoutineFormError(null);
    setRoutineBuilderMode(true);
    setShowRoutineNameModal(true);
  };

  const saveRoutine = async () => {
    const user = auth.currentUser;
    if (!user || routineSaving) return;
    const name = routineNameInput.trim();
    if (!name) {
      setRoutineFormError("Please enter a routine name.");
      return;
    }
    const routineExercises = buildRoutineExercisesFromEditor();
    if (!routineExercises.length) {
      setRoutineFormError("Add at least one exercise before saving a routine.");
      return;
    }
    setRoutineFormError(null);
    setRoutineSaving(true);
    try {
      const payload = {
        name,
        exercises: routineExercises,
        updatedAt: Timestamp.now(),
        ...(editingRoutineId ? {} : { createdAt: Timestamp.now() }),
      };
      const targetRoutineId = programRoutineAssignment?.routineId ?? editingRoutineId;
      if (targetRoutineId) {
        await setDoc(doc(db, "users", user.uid, "routines", targetRoutineId), payload, { merge: true });
      } else {
        const created = await addDoc(collection(db, "users", user.uid, "routines"), payload);
        // A restore failure can be retried without creating a second template.
        if (routineBuilderReturnSlot && auth.currentUser?.uid === user.uid) setEditingRoutineId(created.id);
      }
      if (auth.currentUser?.uid !== user.uid) return;
      if (programRoutineAssignment) {
        const assignment = programRoutineAssignment;
        const programSnapshot = await getDoc(doc(db, "users", user.uid, "workoutPrograms", assignment.programId));
        if (!programSnapshot.exists()) throw new Error("The program was removed. Your routine is saved.");
        const program = { ...programSnapshot.data(), id: assignment.programId } as ProgramRecord;
        await saveProgram(user.uid, { ...program, days: program.days.map((day,index) => index === assignment.day ? { type: "workout", routineId: assignment.routineId, title: name } : day) });
        await switchWorkoutPath(assignment.returnSlot, { exercises: [], exerciseUnits: {}, sessionTitle: "", programLink: null });
        await removeParkedDraft(user.uid, workoutSlot);
        setProgramManagerRequest({programId:assignment.programId,token:guidanceNowMs});
      }
      if (routineBuilderReturnSlot) await returnFromStandaloneRoutine();
      setShowRoutineNameModal(false);
      setRoutineNameInput("");
      setEditingRoutineId(null);
      setRoutineBuilderMode(false);
      await loadRoutines();
      appGuide?.event("routine-saved");
      setUiFeedback(editingRoutineId ? "Routine updated." : "Routine saved.");
    } catch (error) {
      console.log("Failed to save routine", error);
      setRoutineFormError("Couldn't save routine right now. Please try again.");
    } finally {
      setRoutineSaving(false);
    }
  };

  const deleteRoutineById = async (routine: Routine) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      await deleteDoc(doc(db, "users", user.uid, "routines", routine.id));
      await loadRoutines();
      setUiFeedback("Routine deleted.");
    } catch (error) {
      console.log("Failed to delete routine", error);
      setUiFeedback("Couldn't delete routine right now.");
    }
  };

  const closeRoutineUpdateAfterFinish = () => {
    setShowWorkoutSavedModal(false);
    setShowRoutineUpdateAfterFinishModal(false);
    setShowRoutineUpdatedConfirmationModal(false);
    setCompletedRoutineId(null);
    setCompletedRoutineSnapshot(null);
    router.replace("/(tabs)/home");
  };

  const continueAfterWorkoutSaved = () => {
    setShowWorkoutSavedModal(false);
    if (completedRoutineId && completedRoutineSnapshot) {
      setShowRoutineUpdateAfterFinishModal(true);
      return;
    }
    router.replace("/(tabs)/home");
  };

  const updateAppliedRoutineAfterFinish = async () => {
    const user = auth.currentUser;
    const routine = completedRoutineId
      ? routines.find((item) => item.id === completedRoutineId)
      : null;
    const snapshot = completedRoutineSnapshot;
    if (!user || !routine || !snapshot) {
      closeRoutineUpdateAfterFinish();
      return;
    }
    try {
      await setDoc(
        doc(db, "users", user.uid, "routines", routine.id),
        { exercises: buildRoutineExercisesFromEditor(snapshot), updatedAt: Timestamp.now() },
        { merge: true }
      );
      await loadRoutines();
      setShowRoutineUpdateAfterFinishModal(false);
      setShowRoutineUpdatedConfirmationModal(true);
    } catch (error) {
      console.log("Failed to update routine after workout", error);
      showAppAlert("Routine not updated", "Your workout was saved, but the routine could not be updated.");
      closeRoutineUpdateAfterFinish();
    }
  };

  const applyRoutineToEditor = (
    routine: Routine,
    mode: "replace" | "append",
    options: { deload?: boolean } = {}
  ) => {
    setRecommendationSummary([]);
    const mapped: Exercise[] = routine.exercises.map((exercise) => {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const latestSets = previousExerciseSetsByName.get(normalizeExerciseName(exercise.name)) ?? [];
      const sets = latestSets.length && !routine.sharedSnapshotId && comparableRoutineRoles(exercise.sets, latestSets)
        ? routineSetTargets(latestSets, exercise.sets).map((set) => ({
            weightKg: exercise.mode === "cardio" ? null : set.weightKg ?? null,
            reps: exercise.mode === "cardio" ? "" : String(set.reps ?? ""),
            targetRpe: set.targetRpe ?? null,
            rpe: "",
            distanceKm: exercise.mode === "cardio" ? set.distanceKm ?? null : null,
            durationSec: exercise.mode === "cardio" ? set.durationSec ?? null : null,
            zone: exercise.mode === "cardio" ? String(set.zone ?? "") : "",
            setType: toSetType(set.setType),
            done: false,
            baselineWeightKg: exercise.mode === "cardio" ? null : set.weightKg ?? null,
            baselineReps: exercise.mode === "cardio" ? "" : String(set.reps ?? ""),
          }))
        : exercise.sets.map((set) => ({
            weightKg: typeof set.defaultWeightKg === "number" ? set.defaultWeightKg : null,
            targetRpe: set.targetRpe ?? null,
            reps: set.reps,
            rpe: "",
            distanceKm: typeof set.defaultDistanceKm === "number" ? set.defaultDistanceKm : null,
            durationSec: typeof set.defaultDurationSec === "number" ? set.defaultDurationSec : null,
            zone: set.defaultZone ?? "",
            setType: toSetType(set.setType),
            done: false,
            baselineWeightKg: typeof set.defaultWeightKg === "number" ? set.defaultWeightKg : null,
            baselineReps: set.reps,
          }));
      return {
        id,
        plannedRestSec: exercise.restSec,
        targets: normalizeExerciseTargets(exercise.targets),
        groupTargets: normalizeGroupTargets(exercise.groupTargets),
        mode: exercise.mode,
        name: exercise.name,
        notes: exercise.notes ?? "",
        tempo: (exercise.mode === "cardio" ? exercise.zone : exercise.tempo) ?? "",
        cardioSessionType: exercise.cardioSessionType,
        cardioEffortLevel: exercise.cardioEffortLevel,
        sets,
      };
    });
    const workoutExercises = options.deload
      ? mapped.map((exercise, index) => {
          const plannedSetCount = routine.exercises[index]?.sets.length ?? exercise.sets.length;
          const deloadSetCount = Math.max(1, Math.ceil(plannedSetCount * 0.6));
          const isCardio = getExerciseMode(exercise.name) === "cardio";
          return {
            ...exercise,
            sets: exercise.sets.slice(0, deloadSetCount).map((set) => ({
              ...set,
              weightKg:
                !isCardio && typeof set.weightKg === "number"
                  ? Math.round(set.weightKg * 0.85 * 2) / 2
                  : set.weightKg,
              baselineWeightKg:
                !isCardio && typeof set.baselineWeightKg === "number"
                  ? Math.round(set.baselineWeightKg * 0.85 * 2) / 2
                  : set.baselineWeightKg,
              durationSec:
                isCardio && typeof set.durationSec === "number" ? Math.round(set.durationSec * 0.8) : set.durationSec,
            })),
          };
        })
      : mapped;
    if (mode === "replace") {
      setRecommendationUsage(parseRecommendationUsage());
      resetGuidance();
      setAppliedGuidance(null);
    }
    setExercises((prev) => (mode === "append" ? [...prev, ...workoutExercises] : workoutExercises));
    setExerciseUnits((prev) => {
      const next = { ...prev };
      workoutExercises.forEach((exercise, index) => {
        next[exercise.id] = routine.exercises[index]?.unit ?? ((exercise.mode ?? getExerciseMode(exercise.name)) === "cardio" ? "km" : "kg");
      });
      return next;
    });
    setRestPreferenceByExercise((prev) => {
      const next = mode === "append" ? { ...prev } : {};
      workoutExercises.forEach((exercise) => {
        next[exercise.id] = exercise.plannedRestSec ?? getSavedRestPreference(exercise.name);
      });
      return next;
    });
    setRestCustomInputByExercise((prev) => {
      const next = mode === "append" ? { ...prev } : {};
      workoutExercises.forEach((exercise) => {
        next[exercise.id] = "";
      });
      return next;
    });
    setRestTimerByExercise((prev) => {
      const next = mode === "append" ? { ...prev } : {};
      workoutExercises.forEach((exercise) => {
        const restSeconds = exercise.plannedRestSec ?? getSavedRestPreference(exercise.name);
        next[exercise.id] = { remainingSec: restSeconds, running: false };
      });
      return next;
    });
    if (mode === "replace") setSessionTitle(options.deload ? `${routine.name} (Deload)` : routine.name);
    if (mode === "replace") {
      setSessionDateText(toLocalDateKey(new Date()));
      resetElapsedTimer();
      setLastAppliedRoutineId(options.deload ? null : routine.id);
      setLastAppliedRoutineName(options.deload ? null : routine.name);
      setUiFeedback(options.deload ? `Applied deload for "${routine.name}".` : `Applied "${routine.name}".`);
    } else {
      setUiFeedback(`Added "${routine.name}" to this workout.`);
      setLastAppliedRoutineId(null); setLastAppliedRoutineName(null);
    }
  };

  const handleApplyRoutine = (routine: Routine) => {
    const apply = (mode: "replace" | "append") => {
      applyRoutineToEditor(routine, mode);
      appGuide?.event("routine-loaded");
    };
    reviewChange(routine.name, routine.exercises, () => apply("replace"), () => apply("append"));
  };

  const openDeloadConfirm = (routine: Routine) => {
    setSelectedRoutine(routine);
    setShowRoutineActionsModal(false);
    setShowDeloadConfirmModal(true);
  };

  const applySelectedRoutineDeload = () => {
    if (!selectedRoutine) return;
    reviewChange(selectedRoutine.name + " (Deload)", selectedRoutine.exercises.map(ex => ({
      ...ex, sets: ex.sets.slice(0, Math.max(1, Math.ceil(ex.sets.length * 0.6))),
    })), () => applyRoutineToEditor(selectedRoutine, "replace", { deload: true }));
    setShowDeloadConfirmModal(false);
    setShowMyRoutinesModal(false);
    setSelectedRoutine(null);
  };

  const openExerciseHistory = (exerciseName: string) => {
    setHistoryExerciseName(exerciseName);
    setShowExerciseHistoryModal(true);
  };

  const exerciseHistory = useMemo(() => {
    const normalizedName = normalizeExerciseName(historyExerciseName ?? "");
    if (!normalizedName) return [] as { date: Date; sets: PastWorkout["exercises"][number]["sets"] }[];
    return pastWorkouts
      .flatMap((workout) =>
        workout.exercises
          .filter((exercise) => normalizeExerciseName(exercise.name) === normalizedName)
          .map((exercise) => ({ date: workout.date, sets: exercise.sets }))
      )
      .sort((left, right) => right.date.getTime() - left.date.getTime());
  }, [historyExerciseName, pastWorkouts]);

  const exerciseProgressInsights = useMemo(
    () =>
      buildExerciseProgressInsights(
        exerciseHistory.map((entry) => ({ date: entry.date, sets: entry.sets }))
      ),
    [exerciseHistory]
  );

  const exerciseProgressByDate = useMemo(
    () =>
      new Map(
        exerciseProgressInsights.sessions.map((session) => [session.date.getTime(), session])
      ),
    [exerciseProgressInsights.sessions]
  );
  const shouldShowStrengthProgress =
    historyExerciseName != null && getExerciseMode(historyExerciseName) === "resistance";

  const handleRepeatPastWorkoutPress = () => {
    if (pastWorkouts.length === 0) {
      setUiFeedback("No previous workouts yet. Finish one workout to enable repeat.");
      return;
    }
    setShowRepeatPicker(true);
  };

  const openRoutineActions = (routine: Routine) => {
    setSelectedRoutine(routine);
    setShowRoutineActionsModal(true);
  };

  const closeRoutineActions = () => {
    setShowRoutineActionsModal(false);
    setSelectedRoutine(null);
  };

  const handleUpdateSelectedRoutine = () => {
    if (!selectedRoutine) return;
    setShowRoutineActionsModal(false);
    openEditRoutineModal(selectedRoutine);
  };

  const handleAskDeleteSelectedRoutine = () => {
    setShowRoutineActionsModal(false);
    setShowRoutineDeleteModal(true);
  };

  const handleConfirmDeleteSelectedRoutine = async () => {
    if (!selectedRoutine) {
      setShowRoutineDeleteModal(false);
      return;
    }
    await deleteRoutineById(selectedRoutine);
    setShowRoutineDeleteModal(false);
    setSelectedRoutine(null);
  };

  const recommendWorkout = async (lengthId: RecommendationLengthId = recommendationLength) => {
    if (recommending) return;
    setRecommending(true);
    try {
      const user = auth.currentUser;
      const userSnap = user ? await getDoc(doc(db, "users", user.uid)) : null;
      const userData: any = userSnap?.data?.() ?? {};
      const goal = String(userData?.goal || "");
      const trainingPhase =
        typeof userData?.trainingPhase === "string" ? userData.trainingPhase : sessionPhase;
      const dietPhase = typeof userData?.dietPhase === "string" ? userData.dietPhase : "Maintain";

      const latestWorkout = pastWorkouts[0] ?? null;
      const latestWorkoutForHeuristics: WorkoutLike | null = latestWorkout
        ? {
            exercises: latestWorkout.exercises.map((exercise) => ({
              name: exercise.name,
              sets: exercise.sets.map((set) => ({ rpe: set.rpe })),
            })),
          }
        : null;
      const yesterdayGroup = getDominantGroup(latestWorkoutForHeuristics);
      const avgRpe = getAverageRpe(latestWorkoutForHeuristics);
      const highFatigue = avgRpe != null && avgRpe >= 9;
      const selectedFocus = RECOMMENDATION_FOCUSES.find((item) => item.id === recommendationFocus);
      const pickedTemplate =
        selectedFocus?.template ??
        pickTemplate(
          DEFAULT_WORKOUT_TEMPLATES,
          yesterdayGroup,
          Number(sessionDateText.replace(/-/g, "")) || 0
        );
      const targets = resolveRecommendationTargets(
        trainingPhase,
        goal,
        dietPhase,
        latestDecision?.adjustments?.intensityPct ?? 0,
        highFatigue
      );
      const selectedLength = RECOMMENDATION_LENGTHS.find((option) => option.id === lengthId) ?? RECOMMENDATION_LENGTHS[1];
      const { intensityPct, tempo } = targets;
      const selection = selectRecommendedExercises({
        focusId: selectedFocus?.id ?? "auto",
        primaryGroup: pickedTemplate.primaryGroup,
        templateExercises: pickedTemplate.exercises,
        exerciseCount: selectedLength.exerciseCount,
        catalog: mergedCatalog,
        completedExerciseNames: pastWorkouts.flatMap((workout) => workout.exercises.map((exercise) => exercise.name)),
        recentlyTrainedExerciseNames: pastWorkouts.slice(0, 3).flatMap((workout) => workout.exercises.map((exercise) => exercise.name)),
        trainingPhase,
        dietPhase,
        highFatigue,
      });
      const exerciseNames = selection.exerciseNames;
      // High recent effort calls for a modest volume reduction across the session.
      const contextualSetBudget = highFatigue
        ? Math.max(exerciseNames.length * 2, Math.round(selectedLength.targetHardSets * 0.8))
        : selectedLength.targetHardSets;
      const baseSetsPerExercise = Math.floor(contextualSetBudget / Math.max(1, exerciseNames.length));
      const extraSets = contextualSetBudget % Math.max(1, exerciseNames.length);

      const recommendedExercises: Exercise[] = exerciseNames.map((name, index) => {
        const normalizedName = normalizeExerciseName(name);
        const sessions: ExercisePerformanceSession[] = pastWorkouts
          .map((workout) => workout.exercises.find((exercise) => normalizeExerciseName(exercise.name) === normalizedName))
          .filter((exercise): exercise is PastWorkout["exercises"][number] => Boolean(exercise))
          .map((exercise) => ({ sets: exercise.sets }));
        const targets = normalizeExerciseTargets(pastWorkouts.flatMap(workout => workout.exercises).find(exercise => normalizeExerciseName(exercise.name) === normalizedName)?.targets);
        const progression = recommendExerciseProgression({
          targets,
          exerciseName: name,
          sessions,
          phase: (trainingPhase === "Strength" || trainingPhase === "Power" ? trainingPhase : "Hypertrophy") as ProgressionPhase,
          baseSets: baseSetsPerExercise + (index < extraSets ? 1 : 0),
          decisionIntensityPct: intensityPct,
          dietPhase: dietPhase === "Cut" || dietPhase === "Bulk" ? dietPhase : "Maintain",
          highFatigue,
          availableWeights: availableWeightsPreferences.values[weightPreferenceKey(name)],
        });
        return {
          id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          name,
          targets,
          notes: "",
          tempo,
          sets: Array.from({ length: progression.sets }, () => ({
            weightKg: progression.weightKg,
            reps: progression.reps,
            rpe: "",
            distanceKm: null,
            durationSec: null,
            zone: "",
            setType: "normal" as SetType,
            done: false,
            baselineWeightKg: progression.weightKg,
            baselineReps: progression.reps,
          })),
        };
      });
      reviewChange(pickedTemplate.name, recommendedExercises, () => {
        setRecommendationUsage({ recommendedWorkout: true, todayPlanReviewed: false });
        resetGuidance();
        setAppliedGuidance(null);
        setExercises(recommendedExercises);
        setExerciseUnits(() => {
          const next: Record<string, Unit> = {};
          recommendedExercises.forEach((exercise) => {
            next[exercise.id] = availableWeightsPreferences.values[weightPreferenceKey(exercise.name)]?.unit ?? "kg";
          });
          return next;
        });
        setRestPreferenceByExercise(() => {
          const next: Record<string, number> = {};
          recommendedExercises.forEach((exercise) => {
            next[exercise.id] = getSavedRestPreference(exercise.name);
          });
          return next;
        });
        setRestCustomInputByExercise(() => {
          const next: Record<string, string> = {};
          recommendedExercises.forEach((exercise) => {
            next[exercise.id] = "";
          });
          return next;
        });
        setRestTimerByExercise(() => {
          const next: Record<string, { remainingSec: number; running: boolean }> = {};
          recommendedExercises.forEach((exercise) => {
            const restSeconds = getSavedRestPreference(exercise.name);
            next[exercise.id] = { remainingSec: restSeconds, running: false };
          });
          return next;
        });
        setSessionTitle(`${pickedTemplate.name} (Recommended)`);
        setSessionDateText(toLocalDateKey(new Date()));
        resetElapsedTimer();
        const plannedHardSetCount = recommendedExercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
        setRecommendationSummary([
          `${selectedFocus?.label ?? pickedTemplate.name} | ${selectedLength.title} | ${plannedHardSetCount} planned hard sets.`,
          selection.addedRoles.length
            ? `Added ${selection.addedRoles.join(" and ")} coverage to complete the session.`
            : null,
          `Sets, reps, and loads use your training phase, diet phase, latest performance, effort ratings, and today's decision. New exercises start without a load.`,
          highFatigue
            ? "Recent effort was high, so volume and intensity were reduced from the selected plan."
            : null,
        ].filter((line): line is string => Boolean(line)));
        setUiFeedback("Recommended workout applied.");
        setLastAppliedRoutineId(null); setLastAppliedRoutineName(null);
      });
    } catch (error) {
      console.log("Failed to recommend workout", error);
      showAppAlert("Recommendation unavailable", "Please try again in a moment.");
    } finally {
      setRecommending(false);
    }
  };

  const selectRecommendationLength = (lengthId: RecommendationLengthId) => {
    setRecommendationLength(lengthId);
    setShowWorkoutLengthModal(false);
    if (activeUid) {
      AsyncStorage.setItem(`${RECOMMENDATION_LENGTH_KEY_PREFIX}:${activeUid}`, lengthId).catch((error) =>
        console.log("Failed to save recommendation length", error)
      );
    }
    void recommendWorkout(lengthId);
  };

  const runningRest = exercises.find((exercise) => { const clock = restTimerByExercise[exercise.id]; return clock?.running || clock && clock.remainingSec > 0 && clock.remainingSec < (restPreferenceByExercise[exercise.id] ?? 90); });
  const plannedTotals = useMemo(() => plannedWorkoutTotals(exercises, getExerciseMode), [exercises, getExerciseMode]);
  const plannedVolumeUnit = exercises.filter(exercise => getExerciseMode(exercise.name) !== "cardio").map(exercise => exerciseUnits[exercise.id]).find(unit => unit === "kg" || unit === "lbs") ?? "kg";
  const plannedVolume = Math.round(plannedTotals.volumeKg * (plannedVolumeUnit === "lbs" ? 2.2046226218 : 1)).toLocaleString();
  const plannedSummary = plannedTotals.sets ? `${plannedTotals.sets} ${plannedTotals.sets === 1 ? "set" : "sets"} \u00b7 ${plannedVolume} ${plannedVolumeUnit}` : "";
  const totalSets = useMemo(
    () => exercises.reduce((sum, ex) => sum + ex.sets.length, 0),
    [exercises]
  );
  const completedSets = versionF2 ? exercises.reduce((sum, ex) => sum + ex.sets.filter(set => set.done).length, 0) : 0;
  const started = workoutTimerHasStarted || workoutTimerRunning || completedSets > 0;
  const progress = totalSets ? `${completedSets} of ${totalSets} ${totalSets === 1 ? "set" : "sets"}` : "";
  const f2Summary = plannedTotals.volumeKg > 0 ? `${progress} \u00b7 ${plannedVolume} ${plannedVolumeUnit} planned` : progress;
  const activeRestExercise = useMemo(
    () =>
      activeRestTimerExerciseId
        ? exercises.find((exercise) => exercise.id === activeRestTimerExerciseId) ?? null
        : null,
    [activeRestTimerExerciseId, exercises]
  );
  const activeRestPreference = activeRestTimerExerciseId
    ? restPreferenceByExercise[activeRestTimerExerciseId] ?? 90
    : 90;
  const activeRestTimerState = activeRestTimerExerciseId
    ? restTimerByExercise[activeRestTimerExerciseId] ?? { remainingSec: activeRestPreference, running: false }
    : { remainingSec: activeRestPreference, running: false };
  const activeActionExercise = useMemo(
    () =>
      activeExerciseActionId
        ? exercises.find((exercise) => exercise.id === activeExerciseActionId) ?? null
        : null,
    [activeExerciseActionId, exercises]
  );
  const activeActionIsFavorite = useMemo(() => {
    if (!activeActionExercise) return false;
    const needle = activeActionExercise.name.trim().toLowerCase();
    return favoriteExercises.some((entry) => entry.toLowerCase() === needle);
  }, [activeActionExercise, favoriteExercises]);
  const activeActionMode =
    activeActionExercise && getExerciseMode(activeActionExercise.name) === "cardio" ? "cardio" : "resistance";
  const activeActionUnit = activeExerciseActionId
    ? exerciseDisplayUnit(activeActionMode, exerciseUnits[activeExerciseActionId], distanceUnit)
    : "kg";
  const activeActionIndex = activeExerciseActionId
    ? exercises.findIndex((exercise) => exercise.id === activeExerciseActionId)
    : -1;
  const activeSetExercise = useMemo(() => {
    if (!activeSetMenu) return null;
    return exercises.find((exercise) => exercise.id === activeSetMenu.exerciseId) ?? null;
  }, [activeSetMenu, exercises]);
  const activeSet = useMemo(() => {
    if (!activeSetMenu || !activeSetExercise) return null;
    return activeSetExercise.sets[activeSetMenu.setIndex] ?? null;
  }, [activeSetExercise, activeSetMenu]);

  const currentGuidanceSignature = useMemo(() => workoutGuidanceSignature(guidanceWorkout), [guidanceWorkout]);
  const guidanceApplied = Boolean(appliedGuidance && todayGuidance &&
    appliedGuidance.plan.createdAt.isEqual(todayGuidance.createdAt) &&
    appliedGuidance.signature === currentGuidanceSignature);
  const guidanceStale = todayPlan.inputsChanged || Boolean(todayGuidance && (
    toLocalDateKey(todayGuidance.createdAt.toDate()) !== toLocalDateKey(new Date()) ||
    sessionDateText !== toLocalDateKey(new Date()) ||
    (!guidanceApplied && workoutGuidanceSignature(todayGuidance.inputs.plannedWorkout) !== currentGuidanceSignature)
  ));
  const applyWorkoutGuidance = (selected: string[]) => {
    if (!auth.currentUser || !todayGuidance || todayPlan.busy || todayPlan.error || guidanceStale || guidanceApplied || saving) return;
    try {
      const applied = applyTodayPlanToWorkoutDraft(serializeWorkoutDraft(workoutDraftPayload), (todayGuidance.result.exerciseAdjustments ?? []).flatMap(item => {
        if (!item.groupAdjustments) return selected.includes(item.exerciseName) ? [item] : [];
        const groupAdjustments = item.groupAdjustments.filter(group => selected.includes(adjustmentSelectionKey(group)));
        return groupAdjustments.length ? [{...item,groupAdjustments}] : [];
      }));
      const deloadId=todayGuidance.inputs.deload?.id;
      const next = (JSON.parse(applied.raw).exercises as Exercise[]).map(exercise => {
        if (!deloadId) return exercise;
        const groups = todayGuidance.result.exerciseAdjustments?.find(item => item.exerciseName === exercise.name)?.groupAdjustments;
        if (groups) return {...exercise,deloadAppliedGroups:{...exercise.deloadAppliedGroups,...Object.fromEntries(groups.filter(group => selected.includes(adjustmentSelectionKey(group))).map(group => [group.role,deloadId]))}};
        return selected.includes(exercise.name) ? {...exercise,deloadAppliedId:deloadId} : exercise;
      });
      const backup=deloadId?extendDeloadBackup(deloadId,exercises,next,deloadBackup):deloadBackup;
      const appliedRaw=JSON.stringify({...JSON.parse(applied.raw),exercises:next,deloadBackup:backup});
      if (!applied.changedExercises) {
        showAppAlert("No changes applied", "The suggested changes do not affect any unfinished working sets.");
        return;
      }
      setDeloadBackup(backup);
      setAppliedGuidance({
        plan: todayGuidance,
        deloadBackupBefore: deloadBackup,
        before: exercises,
        after: next,
        signature: workoutGuidanceSignature({ ...guidanceWorkout, exercises: guidanceWorkout.exercises?.map(exercise => { const after = parseWorkoutDraftPlan(appliedRaw)?.exercises?.find(item => item.name === exercise.name); return after ? { ...exercise, sets: after.sets,deloadAppliedId:after.deloadAppliedId??null,deloadAppliedGroups:after.deloadAppliedGroups??null } : exercise; }) }),
      });
      setExercises(next);
      void AsyncStorage.setItem(getDraftKey(auth.currentUser!.uid), appliedRaw)
        .catch((error) => console.log("Failed to save applied workout guidance", error));
      setShowTodayGuidance(false);
    } catch (error) {
      console.log("Failed to apply today's plan", error);
      showAppAlert("Plan not applied", "Please try again.");
    }
  };

  const openWarmup = (id: string) => {
    const uid = auth.currentUser?.uid, exercise = exercises.find(item => item.id === id);
    if (!uid || !exercise || getExerciseMode(exercise.name) === "cardio") return;
    Keyboard.dismiss(); setEditingSet(null);
    const unit = exerciseUnits[id] === "lbs" ? "lbs" : "kg";
    setWarmupTarget({ uid, exercise, unit, barbell: !!findCatalogExercise(exercise.name)?.equipment.some(value => value.toLowerCase().includes("barbell")) });
  };
  const applyWarmups = (rows: WarmupRow[], pattern: WarmupPattern): string | null => {
    if (!warmupTarget || auth.currentUser?.uid !== warmupTarget.uid) return "Your account changed. Close this popup and try again.";
    const current = exercises.find(item => item.id === warmupTarget.exercise.id);
    if (!current || JSON.stringify(current.sets) !== JSON.stringify(warmupTarget.exercise.sets)) return "Your sets changed. Close this popup and reopen the helper.";
    if (!rows.length) return "These warm-up sets are already in your workout.";
    const sets = insertWarmupSets(current.sets, rows, warmupTarget.unit) as SetEntry[];
    setExercises(previous => previous.map(exercise => exercise.id === current.id ? { ...exercise, sets } : exercise));
    setEditingSet(null); setWarmupTarget(null); Keyboard.dismiss();
    setUiFeedback(`${rows.length} warm-up set${rows.length === 1 ? "" : "s"} added.`);
    void AsyncStorage.setItem(warmupKey(warmupTarget.uid, current.name), JSON.stringify(pattern)).catch(() => setUiFeedback("Warm-up sets added. Couldn't remember this setup on this device."));
    return null;
  };

  const changeExerciseUnit = (id: string) => {
    const uid = activeUid;
    if (!uid || auth.currentUser?.uid !== uid) return;
    Keyboard.dismiss(); setEditingSet(null);
    setDisplayChoice({ uid, kind: getExerciseMode(exercises.find(exercise => exercise.id === id)?.name ?? "") === "cardio" ? "distance" : "weight", exerciseId: id });
  };
  const changeEffortScale = () => {
    const uid = activeUid;
    if (!uid || auth.currentUser?.uid !== uid) return;
    Keyboard.dismiss(); setEditingSet(null);
    setDisplayChoice({ uid, kind: "effort" });
  };
  const chooseDisplayValue = async (value: string) => {
    const choice = displayChoice;
    if (!choice || auth.currentUser?.uid !== choice.uid) throw Error("Account changed");
    if (choice.kind !== "effort") {
      if (!choice.exerciseId || !exercises.some(exercise => exercise.id === choice.exerciseId) || !(choice.kind === "distance" ? value === "km" || value === "mi" : value === "kg" || value === "lbs")) throw Error("Exercise changed");
      toggleExerciseUnit(choice.exerciseId, value as Unit);
    } else {
      if (value !== "RPE" && value !== "RIR") throw Error("Invalid effort scale");
      const next = value === "RIR" ? "rir" : "rpe";
      await updateDoc(doc(db, "users", choice.uid), { effortScale: next });
      if (auth.currentUser?.uid === choice.uid) setEffortScale(next);
    }
  };
  const openExerciseTargets = (id: string) => { if (activeUid) { Keyboard.dismiss(); setEditingSet(null); setExerciseTargetsEditor({ uid: activeUid, id }); } };
  const targetsExercise = exerciseTargetsEditor?.uid === activeUid ? exercises.find(exercise => exercise.id === exerciseTargetsEditor.id) : null;
  const cardActions = useEventCallbacks({ changeExerciseUnit, changeEffortScale, openExerciseTargets, openWarmup, revealNote: revealNote, openExerciseDemo, openExerciseHistory, openExerciseActions, setReplaceSearch, setReplaceGroup, closeReplacement: () => setReplaceTarget(null), replaceExercise, updateExerciseNotes, openTempoEditor, openRestTimerModal, updateSetWeight, updateSetReps, updateSetRpe, toggleSetDone, removeSetWithUndo, openSetMenu, copyLastSetToCurrent, openCardioTimeModal, openCardioDistanceModal, setExercises, updateCardioSessionType, updateCardioEffortLevel, addEmptySet, duplicateLastSet, undoRemoveSet });
  // Cache unchanged card JSX so navigation and background context updates don't rebuild every row.
  const exerciseCards = useWorkoutExerciseCards({ versionF2, targetsEditorOpen: !!targetsExercise || displayChoice?.uid === activeUid, exercises, exerciseUnits, getExerciseMode, distanceUnit, effortScale, previousExerciseSetsByName, findCatalogExercise, restTimerByExercise, replaceTarget, replaceSearch, replaceGroup, replacementOptions, replacementLimit, replacementPageKey, isTabletLayout, formatLastSetSummary, scrollNativeGesture, getExerciseZone, undoDeletedSet, cardActions, styles, colors, fontScale, editingSet, warmupTarget, cardioTimeTarget, cardioDistanceTarget, showCardioTimeModal, showCardioDistanceModal, setEditingSet, setReplacementPage });

  const { returnFromStandaloneRoutine, cancelProgramRoutine, switchWorkoutPath, removeParkedDraft, openSavedDrafts, openRestAlertWorkout } = useEventCallbacks({
  openRestAlertWorkout: async (token: string, uid: string) => {
    const target = takeRestAlertWorkout(token, uid);
    if (auth.currentUser?.uid !== uid) return;
    const request = ++savedDraftPickerRequest.current;
    const stillCurrent = () => auth.currentUser?.uid === uid && savedDraftPickerRequest.current === request;
    setShowSavedDrafts(false);
    if (target && draftHydratedRef.current && !saving) {
      try {
        // Keep the current editor's live timers and edits when the alert belongs to it.
        if (target.slot === workoutSlot &&
            !programCompletion.workoutId && matchesRestAlertExercise(workoutDraftPayload, target.exerciseId)) {
          const checked = await annotateCompletedProgramDrafts(uid, { [workoutSlot]: workoutDraftPayload });
          if (!stillCurrent()) return;
          if (matchesRestAlertExercise(checked[workoutSlot], target.exerciseId)) {
            setWorkoutView("editor");
            return;
          }
        } else if (target.slot !== workoutSlot) {
          await switchWorkoutPath(target.slot, {}, "editor", target.exerciseId);
          return;
        }
      } catch {
        // A stale alert or unreadable draft leaves its data alone.
        if (auth.currentUser?.uid !== uid) return;
      }
    }
    if (stillCurrent() && !saving) setWorkoutView("choices");
  },
  openSavedDrafts: async (requestedSlot?: string) => {
    const uid=activeUid;if(!uid)return;
    const request=++savedDraftPickerRequest.current;
    // Returning to today's active standalone workout should preserve its live timer and edits.
    if (requestedSlot === workoutSlot && draftHydratedRef.current && !routineBuilderMode &&
        !programLink && !completedProgramWorkoutId && !programCompletion.workoutId &&
        sessionDateText === toLocalDateKey(new Date()) && hasResumableWorkoutDraft(workoutDraftPayload)) {
      setShowSavedDrafts(false);
      setWorkoutView("editor");
      return;
    }
    setSavedDraftPicker({uid,slots:null,error:null});
    const showLoading = setTimeout(() => {
      if (auth.currentUser?.uid === uid && savedDraftPickerRequest.current === request) setShowSavedDrafts(true);
    }, 350);
    if (requestedSlot === undefined && workoutEntries.length > 1) setShowSavedDrafts(true);
    try {
      const {raw,slots}=await loadWorkoutDraftCache(AsyncStorage,getDraftKey(uid),`workout-draft-slots-v1:${uid}`);
      const current=raw?JSON.parse(raw):null;
      const all={...slots};
      if(current&&hasResumableWorkoutDraft(current)){
        const link=normalizeProgramLink(current.programLink);
        all[link?programDraftSlot(link.runId,link.ordinal):current.workoutSlot??"single"]=current;
      }
      if(draftHydratedRef.current&&hasResumableWorkoutDraft(workoutDraftPayload))all[workoutSlot]=workoutDraftPayload;
      const checked = await annotateCompletedProgramDrafts(uid, all);
      if (auth.currentUser?.uid !== uid || savedDraftPickerRequest.current !== request) return;
      setParkedDraftSnapshot({uid, slots: checked});
      const { workouts } = partitionDrafts(resumableProgramDrafts(checked));
      const destination = directResumeSlot(workouts, requestedSlot);
      if (destination !== null) {
        try {
          await switchWorkoutPath(destination, {});
        } catch (error) {
          if (auth.currentUser?.uid === uid) showAppAlert("Couldn't resume workout", error instanceof Error ? error.message : "Try again.");
        }
        setShowSavedDrafts(false);
        return;
      }
      setSavedDraftPicker({uid, slots: workouts, error: null});
      setShowSavedDrafts(true);
    } catch {
      if (auth.currentUser?.uid !== uid || savedDraftPickerRequest.current !== request) return;
      setSavedDraftPicker({uid, requestedSlot, slots:null, error:"Couldn't load saved workouts. Your drafts are preserved."});
      setShowSavedDrafts(true);
    } finally {
      clearTimeout(showLoading);
    }
  },
  returnFromStandaloneRoutine: async () => {
    const uid=activeUid, slot=workoutSlot, destination=routineBuilderReturnSlot;
    if (!uid || !destination) return;
    await switchWorkoutPath(destination, { exercises: [], exerciseUnits: {}, sessionTitle: "", routineBuilderMode: false }, inWorkoutBuilder(slot) ? "editor" : "choices");
    if (auth.currentUser?.uid !== uid) return;
    await removeParkedDraft(uid,slot);
  },
  cancelProgramRoutine: async () => {
    const assignment=programRoutineAssignment,uid=activeUid,slot=workoutSlot;
    if(!assignment||!uid)return;
    try {
      await switchWorkoutPath(assignment.returnSlot,{exercises:[],exerciseUnits:{},sessionTitle:""});
      if(auth.currentUser?.uid!==uid)return;
      await removeParkedDraft(uid,slot);
      setProgramManagerRequest({programId:assignment.programId,token:guidanceNowMs});
    }catch{setUiFeedback("Couldn't restore your workout. Your drafts are preserved; try again.");}
  },
  switchWorkoutPath: async (destination: string, seed: Record<string, unknown>, nextView: "choices" | "editor" = "editor", restExerciseId?: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || uid !== activeUid || !draftHydratedRef.current) throw new Error("Wait for your workout draft to load.");
    const request = ++savedDraftPickerRequest.current;
    draftHydratedRef.current = false;
    let reloading = false;
    try {
      const key = `workout-draft-slots-v1:${uid}`;
      const slots = readDraftSlots(await AsyncStorage.getItem(key));
      if (restExerciseId && !matchesRestAlertExercise(slots[destination], restExerciseId)) throw new Error("This draft is no longer available.");
      const result = switchDraftSlot(slots, workoutDraftPayload, destination, seed, freshSessionSlot);
      if (!Array.isArray(result.draft.exercises)) throw new Error("This draft is no longer available.");
      const checked = await annotateCompletedProgramDrafts(uid, { [destination]: result.draft });
      if (checked[destination].completedProgramWorkoutId) throw new Error("This program workout is already finished. Open it from workout history instead.");
      if (auth.currentUser?.uid !== uid || savedDraftPickerRequest.current !== request) return;
      // Park first: failure must never replace the only copy of an unfinished workout.
      await AsyncStorage.setItem(key, JSON.stringify(result.slots));
      await AsyncStorage.setItem(getDraftKey(uid), serializeDraftSlot(inWorkoutBuilder(workoutSlot) && destination === routineBuilderReturnSlot ? result.draft : refreshResumedWorkoutDate(result.draft, toLocalDateKey(new Date()))));
      if (auth.currentUser?.uid !== uid) return;
      setParkedDraftSnapshot({uid,slots:result.slots});
      if (result.preservedDraft) setUiFeedback("The previous draft is saved separately under Resume workout.");
      resetGuidance(); setAppliedGuidance(null); restAlerts.clear();
      pendingEditorUid.current = nextView === "editor" ? uid : null;
      if (nextView === "choices") setWorkoutView("choices");
      reloading = true;
      setDraftReload(value => value + 1);
    } catch (error) {
      if (!restExerciseId) throw error;
      if (auth.currentUser?.uid === uid && savedDraftPickerRequest.current === request) setWorkoutView("choices");
    } finally {
      if (!reloading && auth.currentUser?.uid === uid) draftHydratedRef.current = true;
    }
  },
  removeParkedDraft: async (uid: string, slot: string) => {
    const key = `workout-draft-slots-v1:${uid}`;
    const slots = readDraftSlots(await AsyncStorage.getItem(key));
    delete slots[slot]; await AsyncStorage.setItem(key, JSON.stringify(slots));
    if(auth.currentUser?.uid===uid)setParkedDraftSnapshot({uid,slots});
  }
  });
  useEffect(() => {
    const token = routerParams.restAlert;
    if (!isFocused || !token || !activeUid || draftReadyUid !== activeUid) return;
    router.setParams({ restAlert: "" });
    void openRestAlertWorkout(token, activeUid);
  }, [activeUid, draftReadyUid, isFocused, openRestAlertWorkout, router, routerParams.restAlert]);
  useEffect(() => {
    const token = routerParams.resumeHome;
    if (!isFocused || !token || !activeUid || activeUid !== draftReadyUid || auth.currentUser?.uid !== activeUid) return;
    const slot = takeHomeResume(token, activeUid);
    router.setParams({ resumeHome: "" });
    if (slot !== null && draftHydratedRef.current) void openSavedDrafts(slot);
  }, [activeUid, auth, draftReadyUid, isFocused, openSavedDrafts, router, routerParams.resumeHome]);

  useEffect(() => {
    const token = routerParams.homeWorkout;
    if (!token || !isFocused || !activeUid || activeUid !== draftReadyUid || activeUid !== auth.currentUser?.uid) return;
    const task = scheduleAfterInteractions(() => {
      if (auth.currentUser?.uid !== activeUid) return;
      const action = takeHomeWorkout(token, activeUid);
      router.setParams({ homeWorkout: "" });
      if (!action) return;
      setWorkoutView("choices");
      setProgramManagerRequest({ action: action.runId ? "continue" : "standalone",
        runId: action.runId, token: Number(token) });
    });
    return () => task.cancel();
  }, [activeUid, auth, draftReadyUid, isFocused, router, routerParams.homeWorkout]);

  useEffect(() => {
    const action = programManagerRequest?.action;
    if (action !== "continue" && action !== "standalone") return;
    const timeout = setTimeout(() => {
      setProgramManagerRequest(null);
      if (isFocused) showAppAlert("Workout unavailable", "Check your connection and try again from Workout.");
    }, isFocused && workoutView === "choices" ? 10000 : 0);
    return () => clearTimeout(timeout);
  }, [programManagerRequest, isFocused, workoutView]);

  const openRoutineLibrary = () => {
    setRoutineListInitialOffset(0);
    routineListOffset.current = 0;
    setShowMyRoutinesModal(true);
    void loadRoutines();
  };

  const closeRoutineLibrary = () => {
    if (routineStartPending.current) return;
    setRoutinePreview(null);
    setRoutinePreviewMessage(null);
    setShowMyRoutinesModal(false);
  };

  const closeSavedDrafts = () => {
    savedDraftPickerRequest.current++;
    setShowSavedDrafts(false);
  };

  const startNewRoutine = async () => {
    await switchWorkoutPath("builder:routine:" + doc(collection(db, "routines")).id, {
      exercises: [], exerciseUnits: {}, sessionTitle: "", sessionDateText: toLocalDateKey(new Date()),
      elapsedSeconds: 0, routineBuilderMode: true, programLink: null,
      routineBuilderReturnSlot: routineBuilderReturnSlot ?? (routineBuilderMode ? freshSessionSlot() : workoutSlot),
    });
  };
  const openRoutineBuilder = async (slot?: string) => {
    if (routineStartPending.current) return;
    if (!slot && workoutView === "editor") {
      closeRoutineLibrary();
      beginCreateRoutine();
      return;
    }
    routineStartPending.current = true;
    try {
      if (slot) await switchWorkoutPath(slot, {});
      else await startNewRoutine();
      setShowMyRoutinesModal(false);
    } catch (error) {
      setRoutinePreviewMessage(error instanceof Error ? error.message : "Couldn't open routine. Try again.");
    } finally {
      routineStartPending.current = false;
    }
  };

  const backFromRoutinePreview = () => {
    if (routineStartPending.current) return;
    setRoutinePreview(null);
    setRoutinePreviewMessage(null);
  };

  const startFromRoutinePreview = async () => {
    const uid = activeUid;
    if (!uid || auth.currentUser?.uid !== uid || !routinePreview?.exercises.length || routineStartPending.current) return;
    routineStartPending.current = true;
    setStartingRoutine(true);
    setRoutinePreviewMessage(null);
    try {
      const id = () => doc(collection(db, "users", uid, "workouts")).id;
      await switchWorkoutPath(`routine:${id()}`, programRoutineDraft(routinePreview, null, id));
      if (auth.currentUser?.uid !== uid) return;
      setRoutinePreview(null);
      setShowMyRoutinesModal(false);
      appGuide?.event("routine-loaded");
    } catch {
      if (auth.currentUser?.uid === uid) setRoutinePreviewMessage("Couldn't start the workout. Try again.");
    } finally {
      routineStartPending.current = false;
      setStartingRoutine(false);
    }
  };

  useLayoutEffect(()=>{
    routineBackRef.current=()=>{
      const discard = () => (programRoutineAssignment ? cancelProgramRoutine() : routineBuilderReturnSlot ? returnFromStandaloneRoutine() : Promise.resolve(setRoutineBuilderMode(false))).catch(()=>setUiFeedback("Couldn't restore your workout. Try again."));
      if (!hasResumableWorkoutDraft(workoutDraftPayload)) { void discard(); return; }
      showAppDialog({title:"Discard routine draft?",message:programRoutineAssignment ? "Restore your previous workout and return to program setup. The assigned routine stays unchanged." : "Return to Workout without saving this routine. Your previous workout stays saved.",buttons:[{text:"Keep editing",role:"cancel"},{text:"Discard draft",role:"destructive",onPress:()=>void discard()}]});
    };
    return()=>{routineBackRef.current=null;};
  },[cancelProgramRoutine,returnFromStandaloneRoutine,programRoutineAssignment,routineBuilderReturnSlot,workoutDraftPayload]);



  return (
    <NotebookPalette colors={colors}>
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
      >
        <View style={styles.scrollShell}>
        {versionF2 ? <VersionF2Header colors={colors} back={handleGoBack}
          label={started ? "Finish" : "Start"} action={exercises.length ? (started ? finishWorkout : startWorkoutTimer) : undefined} disabled={saving} />
          : <NotebookHeader compact={keyboardHeight > 0 && width > height} title={routineBuilderMode && workoutView === "editor" ? "Routine builder" : "Workout"} onBack={handleGoBack} right={!routineBuilderMode || workoutView === "choices" ? <SharingInboxButton /> : undefined} disabled={saving} />}
      <AppGuideNavigation />
        <GestureDetector gesture={scrollNativeGesture}>
          <ScrollView
            key={workoutView}
            ref={noteScrollRef}
            onLayout={revealNoteOnLayout}
            onScroll={trackNoteScroll}
            style={styles.container}
            contentContainerStyle={[styles.content, { paddingBottom: workoutView === "choices" ? 32 : 140 + keyboardHeight }]}
            keyboardShouldPersistTaps="handled"
            // Native set inputs manage keyboard visibility without ReactScrollView's focus traversal.
            scrollsChildToFocus={Platform.OS !== "android"}
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            scrollEventThrottle={16}
          >
      <WorkoutGuideNotes facts={{ programCompleted: displayedProgramDay?.status === "completed", programRest: displayedProgramDay?.type === "rest", hasCompletedSet: exercises.some(exercise => exercise.sets.some(set => set.done)), hasDraft: Object.keys(savedDrafts).length > 0, hasProgram: Boolean(programs.active), choices: workoutView === "choices", hasExercises: exercises.length > 0, builder: routineBuilderMode, routineLoaded: Boolean(lastAppliedRoutineId), workoutSaved: Boolean(appGuide?.state.events.includes("workout-saved")), routineSaved: Boolean(appGuide?.state.events.includes("routine-saved")), planApplied: guidanceApplied, planReady: Boolean(todayGuidance) && !guidanceStale }} />
      {activeUid ? <WorkoutProgramPanel routinesReady={routineOwner === activeUid} draftsReady={draftReadyUid === activeUid || parkedDraftSnapshot?.uid === activeUid} effortScale={effortScale} key={activeUid} managerRequest={programManagerRequest ?? (routerParams.programAction ? {action:routerParams.programAction === "create" ? "create" : routerParams.programAction === "start" ? "start" : "library",programId:routerParams.sharedProgramId,token:0} : null)} onManagerOpened={() => { setProgramManagerRequest(null); if(routerParams.programAction)router.setParams({programAction:"",sharedProgramId:""}); }} uid={activeUid} data={workoutView === "choices" || programLink?.programId === programs.activeId ? programs : { ...programs, active: null, run: null }} routines={routines} choices={workoutView === "choices"} hasDraft={workoutEntries.length > 0} resumeDetail={resumeDetail} hasRoutineDraft={routineEntries.length > 0}
        onStandaloneRoutine={async () => { if (routineEntries.length) openRoutineLibrary(); else await startNewRoutine(); }}
        onResume={() => void openSavedDrafts()}
        onRestDay={() => setWorkoutView("choices")}
        onStandalone={() => switchWorkoutPath(freshSessionSlot(), { exercises: [], exerciseUnits: {}, sessionTitle: "", sessionDateText: toLocalDateKey(new Date()), elapsedSeconds: 0, programLink: null })}
        onRoutines={openRoutineLibrary}
        onAssistantDraft={showAssistantDraftEntry ? () => router.push("/workout/assistant-draft") : undefined}
        assistantDraftPending={assistantDraftStatus.uid === assistantDraftWatchUid && assistantDraftStatus.pending}
        onHistory={() => router.navigate({ pathname: "/(tabs)/home", params: { openWorkoutHistory: "1" } })}
        onWorkout={(routine, link, reviewedDraft) => switchWorkoutPath(programDraftSlot(link.runId,link.ordinal), reviewedDraft??programRoutineDraft(routine, link, () => `${Date.now()}-${Math.random().toString(16).slice(2)}`))}
        onCreateRoutine={async (program, day) => {
          await switchWorkoutPath(`builder:${program.id}:${day}`, { exercises: [], exerciseUnits: {}, sessionTitle: "", sessionDateText: toLocalDateKey(new Date()), elapsedSeconds: 0,
            routineBuilderMode: true, programLink: null, programRoutineAssignment: { programId: program.id, day, returnSlot: workoutSlot, routineId: doc(collection(db, "users", activeUid, "routines")).id } });
        }} /> : null}
      {workoutView === "editor" && !completedProgramWorkoutId && !programCompletion.workoutId ? <>
      {exercises.length > 0 || routineBuilderMode ? <WorkoutSessionCard
        routine={routineBuilderMode}
        title={sessionTitle}
        dateLabel={
          parseSessionDate(sessionDateText)?.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          }) ?? sessionDateText
        }
        elapsedSeconds={elapsedSeconds}
        startedAtMs={workoutTimerStartedAtMs}
        timerRunning={workoutTimerRunning}
        timerStarted={workoutTimerHasStarted}
        trainingPhase={`${phaseName(phaseData, "trainingPhase")}${currentPhaseWeek(phaseData, "trainingPhase", guidanceNowMs) == null ? "" : ` / Week ${currentPhaseWeek(phaseData, "trainingPhase", guidanceNowMs)}`}`}
        versionF2={versionF2}
        plannedSummary={versionF2 ? f2Summary : plannedSummary}
        onTitleChange={setSessionTitle}
        onDatePress={openDatePicker}
        onTimerPress={workoutTimerRunning ? openDurationAdjustModal : startWorkoutTimer}
        onChangePhase={() => router.push({ pathname: "/profile", params: { from: "/(tabs)/workout/log", openTraining: String(Date.now()), openHealth: "" } })}
      /> : <View style={styles.emptyHeading}><Text style={styles.sessionTitle}>Your next session</Text><Text style={styles.muted}>Choose a routine or add your first exercise.</Text></View>}


      {!routineBuilderMode && sessionDateText === toLocalDateKey(new Date()) ? (
        <WorkoutTodayPlan
          versionF2={versionF2}
          recoveryContent={todayPlan.contextVisible && activeUid ? <RecoveryCheckInSheet embedded uid={activeUid} plan={guidanceWorkout} requiredForReview
        onClose={() => { todayPlan.setContextVisible(false); setShowTodayGuidance(Boolean(todayGuidance)); }}
        onSaved={async () => { todayPlan.setContextVisible(false); await todayPlan.review(); }} /> : null}
          effortScale={effortScale}
          hasDeloadBackup={Boolean(deloadBackup)}
          onStartDeload={()=>showAppDialog({title:"Plan a deload week?",message:"Use a lighter plan for seven days. Review the exercises before applying it. Normal routine prescriptions and phase dates stay saved.",buttons:[{text:"Cancel",role:"cancel"},{text:"Start deload",onPress:()=>void todayPlan.changeDeload(true).catch(()=>showAppAlert("Deload not saved","Please try again."))}]})}
          onEndDeload={()=>showAppDialog({title:"Return to normal plan?",message:"End the deload period and restore unchanged planned sets. Recorded or edited sets stay untouched.",buttons:[{text:"Cancel",role:"cancel"},{text:"Return to normal",onPress:()=>{
            void todayPlan.changeDeload(false).then(()=>{
              if(deloadBackup){const restored=restoreDeloadExercises(exercises,deloadBackup);setExercises(restored.exercises);if(restored.manual.length)showAppAlert("Recorded sets kept",`${restored.manual.join(", ")}: recorded or edited sets stayed unchanged. Review these prescriptions manually.`);}
              setDeloadBackup(null);setAppliedGuidance(null);setShowTodayGuidance(false);
            }).catch(()=>showAppAlert("Couldn't end deload","Please try again."));
          }}]})}
          plan={todayGuidance}
          busy={todayPlan.busy || !availableWeightsPreferences.loaded || !progressionPreferences.loaded}
          error={todayPlan.error}
          recovery={todayPlan.recovery}
          contextSummary={getDailyContextSummary(todayGuidance?.inputs.dailyContext ?? null)}
          onRecoveryChange={todayPlan.changeRecovery}
          onEditContext={() => { setShowTodayGuidance(false); todayPlan.setContextVisible(true); }}
          visible={showTodayGuidance}
          stale={guidanceStale}
          applied={guidanceApplied}
          canUndo={guidanceApplied && appliedGuidance?.after === exercises}
          unitForExercise={(name) => {
            const exercise = exercises.find((item) => normalizeExerciseName(item.name) === normalizeExerciseName(name));
            return exercise && exerciseUnits[exercise.id] === "lbs" ? "lbs" : "kg";
          }}
          onOpen={() => { if (guidanceApplied && !guidanceStale) setShowTodayGuidance(true); else void todayPlan.review(); }}
          onClose={() => { if(todayPlan.contextVisible){todayPlan.setContextVisible(false);setShowTodayGuidance(Boolean(todayGuidance));}else setShowTodayGuidance(false); }}
          onApply={applyWorkoutGuidance}
          onUndo={() => {
            if (appliedGuidance?.after !== exercises) return;
            setExercises(appliedGuidance.before);
            setDeloadBackup(appliedGuidance.deloadBackupBefore);
            if (auth.currentUser) {
              void AsyncStorage.setItem(getDraftKey(auth.currentUser.uid), serializeWorkoutDraft({
                ...workoutDraftPayload, exercises: appliedGuidance.before,deloadBackup:appliedGuidance.deloadBackupBefore,
              })).catch((error) => console.log("Failed to save guidance undo", error));
            }
            setAppliedGuidance(null);
          }}
          onUpdate={() => void todayPlan.review()}
        />
      ) : null}

      {baselineDate && !routineBuilderMode ? (
        <View style={styles.baselineBanner}>
          <Text style={styles.baselineText}>
            Repeated from{" "}
            {baselineDate.toLocaleDateString(undefined, { year: "numeric", month: "2-digit", day: "2-digit" })}
          </Text>
          <Text style={styles.baselineSub}>
            Today’s plan ·{" "}
            {latestDecision?.decision
              ? `${formatDecisionLabel(latestDecision.decision)} (${formatIntensityPct(latestDecision.adjustments?.intensityPct)} weight)`
              : "Review your workout for suggestions."}
          </Text>
        </View>
      ) : null}

      {uiFeedback ? (
        <View style={styles.feedbackBanner}>
          <Text style={styles.feedbackBannerText}>{uiFeedback}</Text>
          {undoDeletedSet ? (
            <TouchableOpacity onPress={undoRemoveSet} style={styles.feedbackBannerAction}>
              <Text style={styles.feedbackBannerActionText}>Undo</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {!routineBuilderMode ? <WorkoutActionGrid
        versionF2={versionF2}
        hasWorkout={exercises.length > 0}
        onRoutines={openRoutineLibrary}
        onCreate={beginCreateRoutine}
        onRepeat={handleRepeatPastWorkoutPress}
        onRecommend={() => setShowSetup(true)}
        onShare={() => { try { sharing.open(workoutToSharingPlan(sessionTitle, exercises, exerciseUnits, getExerciseMode, restPreferenceByExercise, effortScale)); } catch (e) { setUiFeedback(e instanceof Error ? e.message : "Complete the planned sets before sharing."); } }}
        onDiscard={discardWorkout}
      /> : null}
      {routineBuilderMode ? <TouchableOpacity style={styles.textAction} onPress={() => {
        if(programRoutineAssignment || routineBuilderReturnSlot)routineBackRef.current?.();else setRoutineBuilderMode(false);
      }}><Text style={[styles.linkText, { color: colors.danger }]}>Discard routine draft</Text></TouchableOpacity> : null}

      {exerciseCards}

      <TouchableOpacity
        style={[styles.secondaryButton, { marginTop: 12 }]}
        onPress={openAddExercise}
      >
        <Text style={styles.secondaryText}>Add exercise</Text>
      </TouchableOpacity>

      {!versionF2 && !routineBuilderMode && exercises.length ? <TouchableOpacity accessibilityRole="button" disabled={saving} style={[styles.primaryButton, { marginTop: 16 }]} onPress={finishWorkout}><Text style={styles.primaryText}>Finish</Text></TouchableOpacity> : null}
      {exercises.length || routineBuilderMode ? <TouchableOpacity disabled={!exercises.length || routineSaving} style={[routineBuilderMode ? styles.primaryButton : styles.secondaryButton, { marginTop: 12 },!exercises.length&&{opacity:0.5}]} onPress={openCreateRoutineModal}><Text style={routineBuilderMode ? styles.primaryText : styles.secondaryText}>{routineBuilderMode ? "Save routine" : "Save as routine"}</Text></TouchableOpacity> : null}
      </> : null}
      <WorkoutModalShell visible={showSavedDrafts} onRequestClose={closeSavedDrafts} backdropStyle={styles.modalBackdrop} cardStyle={styles.modalCard}>
        <Text style={styles.modalTitle}>Resume workout</Text>
        {savedDraftPicker?.uid!==activeUid||!savedDraftPicker.slots ? <View style={{paddingVertical:16,gap:12}}>
          <Text style={styles.muted}>{savedDraftPicker?.error??"Loading saved workouts..."}</Text>
          {savedDraftPicker?.error?<TouchableOpacity style={styles.textAction} onPress={()=>void openSavedDrafts(savedDraftPicker.requestedSlot)}><Text style={styles.linkText}>Try again</Text></TouchableOpacity>:null}
        </View> : !Object.keys(savedDraftPicker.slots).length ? <Text style={[styles.muted,{paddingVertical:16}]}>No unfinished workouts.</Text> : Object.entries(savedDraftPicker.slots).map(([slot,draft])=><TouchableOpacity key={slot} style={[styles.exerciseOptionRow,{paddingVertical:16}]} onPress={()=>{
          void switchWorkoutPath(slot,{}).then(()=>setShowSavedDrafts(false)).catch(error=>showAppAlert("Couldn't resume workout",error instanceof Error?error.message:"Your draft is preserved. Try again."));
        }}><View style={{flex:1,gap:6}}><Text style={styles.exerciseOptionText}>{String(draft.sessionTitle || (draft.routineBuilderMode?"Routine draft":"Untitled workout"))}</Text><Text style={styles.muted}>{workoutDraftContext(draft,programs.programs)}</Text></View><Ionicons name="chevron-forward" size={20} color={colors.muted}/></TouchableOpacity>)}
        <TouchableOpacity style={styles.textAction} onPress={closeSavedDrafts}><Text style={styles.linkText}>Cancel</Text></TouchableOpacity>
      </WorkoutModalShell>
      <WorkoutModalShell visible={showSetup} onRequestClose={() => setShowSetup(false)} backdropStyle={styles.modalBackdrop} cardStyle={styles.modalCard}>
        <WorkoutRecommendationSection styles={styles} focuses={RECOMMENDATION_FOCUSES} selectedFocus={recommendationFocus} recommending={recommending} summary={recommendationSummary} onSelectFocus={setRecommendationFocus} onOpenLengthPicker={() => { setShowSetup(false); setShowWorkoutLengthModal(true); }} />
        <TouchableOpacity style={styles.secondaryButton} onPress={() => setShowSetup(false)}><Text style={styles.secondaryText}>Back to workout</Text></TouchableOpacity>
      </WorkoutModalShell>
      <Modal visible={showRepeatPicker} transparent animationType="fade" onRequestClose={() => setShowRepeatPicker(false)}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Repeat a past workout</Text>
            <ScrollView style={{ maxHeight: 280 }}>
              {pastWorkouts.map((w) => (
                <TouchableOpacity
                  key={w.id}
                  style={styles.pickerRow}
                  onPress={() => { setShowRepeatPicker(false); reviewChange(w.title || "Repeat workout", w.exercises, () => applyPastWorkout(w)); }}
                >
                  <Ionicons name="repeat-outline" size={18} color={colors.accent} />
                  <View>
                    <Text style={styles.pickerText}>{w.title}</Text>
                    <Text style={styles.muted}>
                      {w.date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}

          </ScrollView>
            <TouchableOpacity
              style={[styles.secondaryButton, { marginTop: 10 }]}
              onPress={() => setShowRepeatPicker(false)}
            >
              <Text style={styles.secondaryText}>Close</Text>
            </TouchableOpacity>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <WorkoutModalShell
        visible={showMyRoutinesModal}
        onRequestClose={routinePreview ? backFromRoutinePreview : closeRoutineLibrary}
        backdropStyle={styles.modalBackdrop}
        cardStyle={styles.modalCard}
        compactLandscape
        footer={routinePreview ? (
          <View style={{ gap: 8 }}>
            {routinePreviewMessage ? <Text accessibilityRole="alert" style={styles.modalText}>{routinePreviewMessage}</Text> : null}
            <TouchableOpacity accessibilityRole="button" disabled={startingRoutine || !routinePreview.exercises.length}
              style={[styles.primaryButton, (startingRoutine || !routinePreview.exercises.length) && styles.disabled]}
              onPress={() => void startFromRoutinePreview()}>
              <Text style={styles.primaryText}>{startingRoutine ? "Starting..." : "Start workout"}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" disabled={startingRoutine} style={styles.secondaryButton} onPress={backFromRoutinePreview}>
              <Text style={styles.secondaryText}>Back to My routines</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity accessibilityRole="button" style={styles.secondaryButton} onPress={closeRoutineLibrary}>
            <Text style={styles.secondaryText}>Close</Text>
          </TouchableOpacity>
        )}
      >
        {routinePreview ? (
          <View>
            <Text accessibilityRole="header" style={styles.modalTitle}>{routinePreview.name}</Text>
            {routinePreview.exercises.length
              ? <WorkoutRoutinePreview routine={routinePreview} effortScale={effortScale} restPreference={getSavedRestPreference} weightUnit={phaseData.weightUnit === "lbs" ? "lbs" : "kg"} />
              : <Text style={styles.modalText}>This routine has no exercises.</Text>}
          </View>
        ) : (
          <>
            <Text style={styles.modalTitle}>My routines</Text>
            <AppGuideTip inDialog topic="routines" id="routine-list" title="Templates for future workouts">Tap a routine to see its exercises and sets. Start a workout from the preview, or use Create routine on the Workout page to build a template.</AppGuideTip>
            {routinePreviewMessage ? <Text accessibilityRole="alert" style={styles.modalText}>{routinePreviewMessage}</Text> : null}
            {!routines.length && !routineEntries.length ? <Text style={styles.modalText}>No routines saved yet.</Text> : null}
            {!routines.length || routineEntries.length ? (
              <TouchableOpacity accessibilityRole="button" style={[styles.secondaryButton, { marginVertical: 12 }]} onPress={() => void openRoutineBuilder()}>
                <Text style={styles.linkText}>{routineEntries.length ? "Create new routine" : "Create routine"}</Text>
              </TouchableOpacity>
            ) : null}
            {routines.length || routineEntries.length ? (
              <ScrollView style={{ maxHeight: 320 }} contentOffset={{ x: 0, y: routineListInitialOffset }}
                onScroll={event => { routineListOffset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={32}>
                {routineEntries.map(([slot, draft]) => (
                  <TouchableOpacity key={slot} accessibilityRole="button" style={styles.routineCard} onPress={() => void openRoutineBuilder(slot)}>
                    <Text style={styles.linkText}>{String(draft.sessionTitle || "Untitled routine")}</Text>
                    <Text style={styles.muted}>Resume routine draft</Text>
                  </TouchableOpacity>
                ))}
                {routines.map((routine) => (
                  <View key={`my-routine-${routine.id}`} style={styles.routineCard}>
                    <View style={styles.routineCardHeader}>
                      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Preview ${routine.name}`}
                        style={{ flex: 1, minHeight: 44 }} onPress={() => {
                          setRoutineListInitialOffset(routineListOffset.current);
                          setRoutinePreviewMessage(null);
                          setRoutinePreview(routine);
                        }}>
                        <Text style={styles.pickerText}>{routine.name}</Text>
                        <Text style={styles.muted}>
                          {routine.exercises.map((exercise) => exercise.name).slice(0, 4).join(" | ")}
                          {routine.exercises.length > 4 ? " | ..." : ""}
                        </Text>
                      </TouchableOpacity>
                      {workoutView === "editor" ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Actions for ${routine.name}`}
                        style={styles.iconButton} onPress={() => openRoutineActions(routine)}>
                        <Ionicons name="ellipsis-horizontal" size={16} color={colors.muted} />
                      </TouchableOpacity> : null}
                    </View>
                    {workoutView === "editor" ? <TouchableOpacity accessibilityRole="button"
                      style={styles.routineUseButton}
                      onPress={() => {
                        handleApplyRoutine(routine);
                        closeRoutineLibrary();
                      }}
                    >
                      <Text style={styles.primaryText}>Apply routine</Text>
                    </TouchableOpacity> : null}
                  </View>
                ))}
              </ScrollView>
            ) : null}
          </>
        )}
      </WorkoutModalShell>

      <Modal visible={showExerciseDemo} transparent animationType="fade" onRequestClose={closeExerciseDemo}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <WorkoutExerciseDemo styles={styles} activeDemoExercise={activeDemoExercise} activeDemoImageUris={activeDemoImageUris} closeExerciseDemo={closeExerciseDemo} />
          </AdaptiveModalCard>
        </View>
      </Modal>

      <Modal visible={showExerciseActionsModal} transparent animationType="fade" onRequestClose={closeExerciseActions}>
        <TouchableWithoutFeedback onPress={closeExerciseActions}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <AdaptiveModalCard style={styles.modalCard}>
                <WorkoutExerciseActions openHistory={openExerciseHistory} openProgressionSettings={(name,unit) => setProgressionTarget({name,unit})} openExerciseTargets={openExerciseTargets} effortScale={effortScale} styles={styles} colors={colors} activeActionExercise={activeActionExercise} activeActionMode={activeActionMode} activeActionUnit={activeActionUnit} activeExerciseActionId={activeExerciseActionId} activeActionIndex={activeActionIndex} exercises={exercises} availableWeightsPreferences={availableWeightsPreferences} setAvailableWeightsTarget={setAvailableWeightsTarget} closeExerciseActions={closeExerciseActions} moveExercise={moveExercise} setReplaceTarget={setReplaceTarget} setReplaceSearch={setReplaceSearch} setReplaceGroup={setReplaceGroup} toggleFavoriteExercise={toggleFavoriteExercise} activeActionIsFavorite={activeActionIsFavorite} deleteExercise={deleteExercise} />
              </AdaptiveModalCard>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {showRestTimerModal && activeRestTimerExerciseId ? <RestTimerSheet
        name={activeRestExercise?.name ?? "Exercise"} clock={activeRestTimerState} preference={activeRestPreference}
        custom={restCustomInputByExercise[activeRestTimerExerciseId] ?? ""}
        onCustomChange={value => setRestCustomInputByExercise(previous => ({ ...previous, [activeRestTimerExerciseId]: value }))}
        onPreset={seconds => setRestPreference(activeRestTimerExerciseId, seconds)}
        onCustomApply={() => applyCustomRestPreference(activeRestTimerExerciseId)}
        onReset={() => resetRestTimer(activeRestTimerExerciseId)}
        onToggle={() => {
          if (activeRestTimerState.running) { pauseRestTimer(activeRestTimerExerciseId); return; }
          startRestTimer(activeRestTimerExerciseId);
          closeRestTimerModal();
        }}
        onClose={closeRestTimerModal} needsPermission={restAlerts.available && restAlerts.enabled && !restAlerts.ready}
        onEnableAlerts={() => void restAlerts.request(true)}
      /> : null}

      <Modal visible={showRoutineStartModal} transparent animationType="fade" onRequestClose={() => setShowRoutineStartModal(false)}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create routine</Text>
            <Text style={styles.modalText}>
              Start empty or copy your workout. You’ll return to this workout when you save or discard the routine.
            </Text>
            <TouchableOpacity
              style={[styles.primaryButton, { marginTop: 12 }]}
              onPress={() => void startRoutineBuilder(true)}
            >
              <Text style={styles.primaryText}>Copy current workout</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.secondaryButton, { marginTop: 10 }]}
              onPress={() => void startRoutineBuilder(false)}
            >
              <Text style={styles.secondaryText}>Start empty</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.secondaryButton, { marginTop: 10 }]}
              onPress={() => setShowRoutineStartModal(false)}
            >
              <Text style={styles.secondaryText}>Cancel</Text>
            </TouchableOpacity>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <Modal visible={showRoutineActionsModal} transparent animationType="fade" onRequestClose={closeRoutineActions}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {selectedRoutine ? selectedRoutine.name : "Routine actions"}
            </Text>
            <TouchableOpacity
              style={styles.routineMenuRow}
              onPress={handleUpdateSelectedRoutine}
              disabled={!selectedRoutine}
            >
              <Text style={styles.linkText}>Update from current workout</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.routineMenuRow}
              onPress={() => selectedRoutine && openDeloadConfirm(selectedRoutine)}
              disabled={!selectedRoutine}
            >
              <Text style={styles.linkText}>Apply deload</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.routineMenuRow}
              onPress={handleAskDeleteSelectedRoutine}
              disabled={!selectedRoutine}
            >
              <Text style={[styles.linkText, { color: colors.danger }]}>Delete routine</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.routineMenuRow}
              onPress={closeRoutineActions}
            >
              <Text style={styles.linkText}>Close</Text>
            </TouchableOpacity>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <WorkoutModalShell
        visible={showWorkoutLengthModal}
        backdropStyle={styles.modalBackdrop}
        cardStyle={styles.modalCard}
        onRequestClose={() => setShowWorkoutLengthModal(false)}
      >
            <Text style={styles.modalTitle}>Build workout</Text>
            <Text style={styles.modalText}>{exercises.length ? "Choose a length to preview a workout." : "Choose how much you want to do today."}</Text>
            <View style={styles.recommendationLengthList}>
              {RECOMMENDATION_LENGTHS.map((option) => {
                const selected = option.id === recommendationLength;
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[styles.recommendationLengthOption, selected && styles.recommendationLengthOptionActive]}
                    onPress={() => selectRecommendationLength(option.id)}
                    disabled={recommending}
                  >
                    <View>
                      <Text style={[styles.recommendationLengthTitle, selected && styles.recommendationLengthTitleActive]}>
                        {option.title}
                      </Text>
                      <Text style={[styles.recommendationLengthDetail, selected && styles.recommendationLengthDetailActive]}>
                        {option.detail}
                      </Text>
                    </View>
                    {selected ? <Ionicons name="checkmark-circle" size={22} color={colors.accent} /> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity
              style={[styles.secondaryButton, { marginTop: 12 }]}
              onPress={() => setShowWorkoutLengthModal(false)}
              disabled={recommending}
            >
              <Text style={styles.secondaryText}>Cancel</Text>
            </TouchableOpacity>
      </WorkoutModalShell>

      <Modal visible={showDeloadConfirmModal} transparent animationType="fade" onRequestClose={() => setShowDeloadConfirmModal(false)}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Apply deload?</Text>
            <Text style={styles.modalText}>
              This creates a lighter session with 15% less weight and about 40% fewer sets. Your saved routine will not be changed.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={() => setShowDeloadConfirmModal(false)}
              >
                <Text style={styles.secondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionButton, styles.modalPrimaryButton]}
                onPress={applySelectedRoutineDeload}
              >
                <Text style={styles.primaryText}>Apply deload</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <Modal visible={showExerciseHistoryModal} transparent animationType="fade" onRequestClose={() => setShowExerciseHistoryModal(false)}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>{historyExerciseName ?? "Exercise"} history</Text>
            {exerciseHistory.length ? (
              <ScrollView style={styles.exerciseHistoryList}>
                {shouldShowStrengthProgress ? (
                  <ExerciseProgressSummary insights={exerciseProgressInsights} effortScale={effortScale} />
                ) : null}
                {exerciseHistory.map((entry, index) => (
                  <View key={`${entry.date.getTime()}-${entry.sets.length}-${index}`} style={styles.exerciseHistoryRow}>
                    <View style={styles.exerciseHistoryDateRow}>
                      <Text style={styles.exerciseHistoryDate}>
                        {entry.date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                      </Text>
                      {exerciseProgressByDate.get(entry.date.getTime())?.isStrengthPr ? (
                        <Text style={styles.exerciseHistoryPrBadge}>PR</Text>
                      ) : null}
                    </View>
                    <View style={styles.exerciseHistorySetList}>
                      {entry.sets.map((set, setIndex) => (
                        <Text key={`${entry.date.getTime()}-${index}-${setIndex}`} style={styles.exerciseHistorySets}>
                          Set {setIndex + 1}: {formatLastSetSummary(set)}
                        </Text>
                      ))}
                    </View>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <Text style={styles.modalText}>No completed records yet.</Text>
            )}
            <TouchableOpacity
              style={[styles.secondaryButton, { marginTop: 12 }]}
              onPress={() => setShowExerciseHistoryModal(false)}
            >
              <Text style={styles.secondaryText}>Close</Text>
            </TouchableOpacity>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <Modal visible={showRoutineDeleteModal} transparent animationType="fade" onRequestClose={() => { setShowRoutineDeleteModal(false); setSelectedRoutine(null); }}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete this routine?</Text>
            <Text style={styles.modalText}>
              {selectedRoutine
                ? `This will permanently remove "${selectedRoutine.name}".`
                : "This will permanently remove this routine."}
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={() => {
                  setShowRoutineDeleteModal(false);
                  setSelectedRoutine(null);
                }}
              >
                <Text style={styles.secondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dangerButton, styles.modalActionButton]}
                onPress={handleConfirmDeleteSelectedRoutine}
              >
                <Text style={styles.primaryText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <Modal visible={showWorkoutSavedModal} transparent animationType="fade" onRequestClose={closeRoutineUpdateAfterFinish}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Workout saved</Text>
            <Text style={styles.modalText}>Your workout has been saved.</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionButton, styles.modalPrimaryButton]}
                onPress={continueAfterWorkoutSaved}
              >
                <Text style={styles.primaryText}>Continue</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <Modal visible={showRoutineUpdateAfterFinishModal} transparent animationType="fade" onRequestClose={closeRoutineUpdateAfterFinish}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Update routine?</Text>
            <Text style={styles.modalText}>
              Use this workout&apos;s exercise order, sets, and weights as the new routine baseline? Effort ratings are not saved to routines.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={closeRoutineUpdateAfterFinish}
              >
                <Text style={styles.secondaryText}>Not now</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionButton, styles.modalPrimaryButton]}
                onPress={() => void updateAppliedRoutineAfterFinish()}
              >
                <Text style={styles.primaryText}>Update routine</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <Modal visible={showRoutineUpdatedConfirmationModal} transparent animationType="fade" onRequestClose={closeRoutineUpdateAfterFinish}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Routine updated</Text>
            <Text style={styles.modalText}>
              Your routine now uses this workout&apos;s exercise order, sets, and weights. Effort ratings were not saved.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionButton, styles.modalPrimaryButton]}
                onPress={closeRoutineUpdateAfterFinish}
              >
                <Text style={styles.primaryText}>Done</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <Modal visible={showRoutineNameModal} transparent animationType="fade" onRequestClose={() => { setShowRoutineNameModal(false); setEditingRoutineId(null); setRoutineFormError(null); }}>
        <KeyboardAwareModalFrame style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>{editingRoutineId ? "Update routine" : "Save routine"}</Text>
            <NotebookTextInput disableFullscreenUI
              placeholder="Routine name"
              placeholderTextColor={colors.muted}
              value={routineNameInput}
              onChangeText={setRoutineNameInput}
              style={styles.input}
            />
            {routineFormError ? <Text style={styles.modalErrorText}>{routineFormError}</Text> : null}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={() => {
                  setShowRoutineNameModal(false);
                  setEditingRoutineId(null);
                  setRoutineFormError(null);
                }}
              >
                <Text style={styles.secondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionButton, styles.modalPrimaryButton]}
                onPress={saveRoutine}
                disabled={routineSaving}
              >
                <Text style={styles.primaryText}>{routineSaving ? "Saving..." : "Save"}</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </KeyboardAwareModalFrame>
      </Modal>

      <Modal visible={showDatePickerModal} transparent animationType="fade" onRequestClose={() => setShowDatePickerModal(false)}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() =>
                  setDatePickerMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                  )
                }
              >
                <Ionicons name="chevron-back" size={16} color={colors.muted} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>
                {MONTH_LABELS[datePickerMonth.getMonth()]} {datePickerMonth.getFullYear()}
              </Text>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() =>
                  setDatePickerMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                  )
                }
              >
                <Ionicons name="chevron-forward" size={16} color={colors.muted} />
              </TouchableOpacity>
            </View>
            <View style={styles.calendarWeekRow}>
              {WEEKDAY_LABELS.map((label, index) => (
                <Text key={`wk-${label}-${index}`} style={styles.calendarWeekdayText}>
                  {label}
                </Text>
              ))}
            </View>
            {getCalendarMatrix(datePickerMonth).map((week, weekIndex) => (
              <View key={`wk-row-${weekIndex}`} style={styles.calendarWeekRow}>
                {week.map((day) => {
                  const dayKey = toLocalDateKey(day);
                  const isActiveMonth = day.getMonth() === datePickerMonth.getMonth();
                  const selected = dayKey === sessionDateText;
                  return (
                    <TouchableOpacity
                      key={`day-${dayKey}`}
                      style={[
                        styles.calendarDayButton,
                        !isActiveMonth && styles.calendarDayOutside,
                        selected && styles.calendarDaySelected,
                      ]}
                      onPress={() => {
                        setSessionDateText(dayKey);
                        setShowDatePickerModal(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.calendarDayText,
                          !isActiveMonth && styles.calendarDayTextOutside,
                          selected && styles.calendarDayTextSelected,
                        ]}
                      >
                        {day.getDate()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
            <TouchableOpacity
              style={[styles.secondaryButton, { marginTop: 10 }]}
              onPress={() => setShowDatePickerModal(false)}
            >
              <Text style={styles.secondaryText}>Close</Text>
            </TouchableOpacity>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <Modal visible={showDurationModal} transparent animationType="fade" onRequestClose={() => setShowDurationModal(false)}>
        <KeyboardAwareModalFrame style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Adjust duration</Text>
            <Text style={styles.modalText}>Set workout duration (hours and minutes).</Text>
            <View style={styles.durationFieldRow}>
              <NotebookTextInput selectTextOnFocus disableFullscreenUI
                placeholder="00"
                placeholderTextColor={colors.muted}
                value={durationAdjustHoursText}
                onChangeText={setDurationAdjustHoursText}
                keyboardType="numeric"
                maxLength={2}
                style={styles.durationFieldInput}
              />
              <Text style={styles.durationFieldColon}>:</Text>
              <NotebookTextInput selectTextOnFocus disableFullscreenUI
                placeholder="00"
                placeholderTextColor={colors.muted}
                value={durationAdjustMinutesText}
                onChangeText={setDurationAdjustMinutesText}
                keyboardType="numeric"
                maxLength={2}
                style={styles.durationFieldInput}
              />
            </View>
            <View style={styles.durationFieldLabelRow}>
              <Text style={styles.durationFieldLabel}>Hours</Text>
              <Text style={styles.durationFieldLabel}>Minutes</Text>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={() => setShowDurationModal(false)}
              >
                <Text style={styles.secondaryText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={resetDurationTimer}
              >
                <Text style={styles.secondaryText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionButton, styles.modalPrimaryButton]}
                onPress={applyDurationAdjustment}
              >
                <Text style={styles.primaryText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </KeyboardAwareModalFrame>
      </Modal>

      {displayChoice?.uid === activeUid && (displayChoice.kind === "effort" || exercises.some(exercise => exercise.id === displayChoice.exerciseId)) ? <WorkoutDisplayChoiceSheet key={`${displayChoice.uid}:${displayChoice.kind}:${displayChoice.exerciseId ?? ""}`} kind={displayChoice.kind}
        selected={displayChoice.kind === "effort" ? effortScale.toUpperCase() : exerciseDisplayUnit(displayChoice.kind === "distance" ? "cardio" : "resistance", exerciseUnits[displayChoice.exerciseId!], distanceUnit)}
        onSelect={chooseDisplayValue} onClose={() => setDisplayChoice(null)} /> : null}
      {targetsExercise && exerciseTargetsEditor ? <GroupedTargetsSheet key={`${exerciseTargetsEditor.uid}:${targetsExercise.id}:${effortScale}`} name={targetsExercise.name} targets={targetsExercise.targets} groupTargets={targetsExercise.groupTargets} sets={targetsExercise.sets} effortScale={effortScale} onClose={() => setExerciseTargetsEditor(null)} onApply={values => { if (auth.currentUser?.uid !== exerciseTargetsEditor.uid) return; setExercises(before => before.map(exercise => exercise.id === targetsExercise.id ? { ...exercise, ...values } : exercise)); }} /> : null}
      {warmupTarget && activeUid === warmupTarget.uid ? <WarmupSetsSheet key={`${warmupTarget.uid}:${warmupTarget.exercise.id}`} uid={warmupTarget.uid} name={warmupTarget.exercise.name} sets={warmupTarget.exercise.sets} unit={warmupTarget.unit} barbell={warmupTarget.barbell} settings={availableWeightsPreferences.values[weightPreferenceKey(warmupTarget.exercise.name)]} onClose={() => { Keyboard.dismiss(); setWarmupTarget(null); }} onApply={applyWarmups} /> : null}

      <Modal visible={showCardioTimeModal} transparent animationType="fade" onRequestClose={() => { setShowCardioTimeModal(false); setCardioTimeTarget(null); }}>
        <KeyboardAwareModalFrame style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Set Cardio Time</Text>
            <View style={styles.durationFieldRow}>
              <NotebookTextInput selectTextOnFocus disableFullscreenUI
                placeholder="00"
                placeholderTextColor={colors.muted}
                value={cardioTimeHoursText}
                onChangeText={setCardioTimeHoursText}
                keyboardType="numeric"
                maxLength={2}
                style={styles.durationFieldInput}
              />
              <Text style={styles.durationFieldColon}>:</Text>
              <NotebookTextInput selectTextOnFocus disableFullscreenUI
                placeholder="00"
                placeholderTextColor={colors.muted}
                value={cardioTimeMinutesText}
                onChangeText={setCardioTimeMinutesText}
                keyboardType="numeric"
                maxLength={2}
                style={styles.durationFieldInput}
              />
            </View>
            <View style={styles.durationFieldLabelRow}>
              <Text style={styles.durationFieldLabel}>Hours</Text>
              <Text style={styles.durationFieldLabel}>Minutes</Text>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={() => {
                  setShowCardioTimeModal(false);
                  setCardioTimeTarget(null);
                }}
              >
                <Text style={styles.secondaryText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={resetCardioTimeModal}
              >
                <Text style={styles.secondaryText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionButton, styles.modalPrimaryButton]}
                onPress={applyCardioTimeModal}
              >
                <Text style={styles.primaryText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </KeyboardAwareModalFrame>
      </Modal>

      <Modal visible={showCardioDistanceModal} transparent animationType="fade" onRequestClose={() => { setShowCardioDistanceModal(false); setCardioDistanceTarget(null); }}>
        <KeyboardAwareModalFrame style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Set Distance</Text>
            <Text style={styles.modalText}>Whole and decimal values.</Text>
            <View style={styles.durationFieldRow}>
              <NotebookTextInput selectTextOnFocus={false} disableFullscreenUI
                placeholder="0"
                placeholderTextColor={colors.muted}
                value={cardioDistanceWholeText}
                ref={distanceWholeRef}
                onFocus={() => distanceWholeEntry.selectInitial(cardioDistanceWholeText)}
                onChangeText={(value) => { distanceWholeEntry.changed(); setCardioDistanceWholeText(value); }}
                keyboardType="numeric"
                maxLength={3}
                style={styles.durationFieldInput}
              />
              <Text style={styles.durationFieldColon}>.</Text>
              <NotebookTextInput selectTextOnFocus={false} disableFullscreenUI
                placeholder="00"
                placeholderTextColor={colors.muted}
                value={cardioDistanceDecimalText}
                ref={distanceDecimalRef}
                onFocus={() => distanceDecimalEntry.selectInitial(cardioDistanceDecimalText)}
                onChangeText={(value) => { distanceDecimalEntry.changed(); setCardioDistanceDecimalText(value); }}
                keyboardType="numeric"
                maxLength={2}
                style={styles.durationFieldInput}
              />
              <Text style={styles.distanceUnitSuffix}>
                {cardioDistanceTarget ? String(exerciseDisplayUnit("cardio", exerciseUnits[cardioDistanceTarget.exerciseId], distanceUnit)) : "km"}
              </Text>
            </View>
            <View style={styles.durationFieldLabelRow}>
              <Text style={styles.durationFieldLabel}>Whole</Text>
              <Text style={styles.durationFieldLabel}>Decimal</Text>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={() => {
                  setShowCardioDistanceModal(false);
                  setCardioDistanceTarget(null);
                }}
              >
                <Text style={styles.secondaryText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={resetCardioDistanceModal}
              >
                <Text style={styles.secondaryText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionButton, styles.modalPrimaryButton]}
                onPress={() => {
                  if (!cardioDistanceTarget) return;
                  const exerciseUnit = exerciseDisplayUnit("cardio", exerciseUnits[cardioDistanceTarget.exerciseId], distanceUnit);
                  applyCardioDistanceModal(exerciseUnit);
                }}
              >
                <Text style={styles.primaryText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </KeyboardAwareModalFrame>
      </Modal>

      <Modal visible={showFinishModal} transparent animationType="fade" onRequestClose={() => setShowFinishModal(false)}>
        <KeyboardAwareModalFrame style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Finish workout</Text>
            <AppGuideTip inDialog topic="workout" id="finish-real" title="Review before saving">Only completed sets will be saved to your account. Feedback is optional. Tap Save workout when ready. Cancel returns to your session without finishing it.</AppGuideTip>
            {finish && <>
              <Text style={styles.modalText}>{finish.saved} of {totalSets} {totalSets === 1 ? "set" : "sets"} will be saved.</Text>
              {!!finish.skipped.length && <>
                <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: reviewSkipped }}
                  style={{ minHeight: 44, justifyContent: "center" }} onPress={() => setReviewSkipped(value => !value)}>
                  <Text style={styles.linkText}>{reviewSkipped ? "Hide skipped sets" : "Review skipped sets"}</Text>
                </TouchableOpacity>
                {reviewSkipped && <Text style={styles.modalText}>{finish.skipped.join("\n")}</Text>}
              </>}
              {!finish.saved && <Text style={styles.modalText}>Complete at least one set with its details before saving.</Text>}
            </>}
            {feedbackQuestions.map(question => <View key={question.id}>
              <Text style={[styles.modalText, { marginTop: 12 }]}>{question.label} (optional)</Text>
              <View style={styles.answerRow}>
                {question.options.map(option => <TouchableOpacity
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityLabel={`${question.label} ${option.label}`}
                  accessibilityState={{ selected: feedbackAnswers[question.id] === option.value }}
                  style={[styles.answerChip, feedbackAnswers[question.id] === option.value && styles.answerChipActive]}
                  onPress={() => {
                    if (question.id === "followedRecommendation") setFollowedAnswer(option.value as FollowedAnswer);
                    else if (question.id === "helpful") setHelpfulAnswer(option.value as HelpfulAnswer);
                    else setTodayPlanHelpful(option.value as FeedbackAnswers["todayPlanHelpful"]);
                  }}>
                  <Text style={[styles.answerText, feedbackAnswers[question.id] === option.value && styles.answerTextActive]}>{option.label}</Text>
                </TouchableOpacity>)}
              </View>
            </View>)}
            {showFinishTitleInput ? (
              <>
                <Text style={[styles.modalText, { marginTop: 12 }]}>Optional session title</Text>
                <NotebookTextInput disableFullscreenUI
                  placeholder="e.g., Upper body"
                  placeholderTextColor={colors.muted}
                  value={sessionTitle}
                  onChangeText={setSessionTitle}
                  style={styles.input}
                />
              </>
            ) : null}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={() => {
                  setShowFinishModal(false);
                  setShowFinishTitleInput(false);
                }}
              >
                <Text style={styles.secondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionButton, styles.modalPrimaryButton, !finish?.saved && styles.disabled]}
                onPress={saveWorkout}
                disabled={saving || !finish?.saved}
                accessibilityState={{ disabled: saving || !finish?.saved }}
              >
                <Text style={styles.primaryText}>{saving ? "Saving..." : "Save workout"}</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </KeyboardAwareModalFrame>
      </Modal>

      <Modal visible={showTempoEditorModal} transparent animationType="fade" onRequestClose={closeTempoEditor}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Adjust Tempo</Text>
            <Text style={styles.modalText}>
              Eccentric - Hold - Concentric - Hold
            </Text>
            <Text style={[styles.modalText, { marginBottom: 8 }]}>
              Values: X, 0, 1, 2, 3
            </Text>

            {[
              { label: "Eccentric", idx: 0 },
              { label: "Hold", idx: 1 },
              { label: "Concentric", idx: 2 },
              { label: "Hold", idx: 3 },
            ].map((segment) => (
              <View key={`tempo-segment-${segment.idx}`} style={styles.tempoSliderRow}>
                <Text style={styles.tempoSliderLabel}>{segment.label}</Text>
                <Slider
                  style={styles.tempoSlider}
                  minimumValue={0}
                  maximumValue={4}
                  step={1}
                  minimumTrackTintColor={colors.primary}
                  maximumTrackTintColor={colors.rule}
                  thumbTintColor={colors.muted}
                  value={tempoDraftIndices[segment.idx] ?? DEFAULT_TEMPO_INDICES[segment.idx]}
                  onValueChange={(value) => setTempoDraftIndex(segment.idx, Number(value))}
                />
                <Text style={styles.tempoSliderValue}>
                  {TEMPO_TOKENS[tempoDraftIndices[segment.idx] ?? DEFAULT_TEMPO_INDICES[segment.idx]]}
                </Text>
              </View>
            ))}

            <Text style={[styles.modalText, { marginTop: 6 }]}>
              Tempo: {formatTempoFromIndices(tempoDraftIndices)}
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={closeTempoEditor}
              >
                <Text style={styles.secondaryText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, styles.modalActionButton, styles.modalPrimaryButton]}
                onPress={saveTempoDraft}
              >
                <Text style={styles.primaryText}>Save</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <Modal visible={showDiscardConfirmModal} transparent animationType="fade" onRequestClose={() => setShowDiscardConfirmModal(false)}>
        <View style={styles.modalBackdrop}>
          <AdaptiveModalCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Discard this workout?</Text>
            <Text style={styles.modalText}>
              This will clear your current workout draft. You can&apos;t undo it.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryButton, styles.modalActionButton]}
                onPress={() => setShowDiscardConfirmModal(false)}
              >
                <Text style={styles.secondaryText}>Keep editing</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dangerButton, styles.modalActionButton]}
                onPress={confirmDiscardWorkout}
              >
                <Text style={styles.primaryText}>Discard</Text>
              </TouchableOpacity>
            </View>
          </AdaptiveModalCard>
        </View>
      </Modal>

      <WorkoutModalShell visible={showSetTypeHelp} onRequestClose={() => setShowSetTypeHelp(false)} backdropStyle={styles.modalBackdrop} cardStyle={styles.modalCard}>
        <Text style={styles.modalTitle}>Set types</Text>
        <Text style={styles.modalText}>Warm-up: lighter preparation set.</Text><Text style={styles.modalText}>Normal: standard working set.</Text><Text style={styles.modalText}>Failure: pushed to failure.</Text><Text style={styles.modalText}>Drop: reduce load and continue.</Text>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => setShowSetTypeHelp(false)}><Text style={styles.secondaryText}>Close</Text></TouchableOpacity>
      </WorkoutModalShell>
      <Modal visible={Boolean(activeSetMenu) && !showSetTypeHelp} transparent animationType="fade" onRequestClose={closeSetMenu}>
        <View style={[styles.sheetBackdrop, { paddingBottom: insets.bottom + 16, paddingTop: insets.top + 16 }]}>
          <TouchableWithoutFeedback onPress={closeSetMenu} accessibilityLabel="Dismiss set options">
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <AdaptiveModalCard contentSized style={[styles.sheetCard, { maxHeight: Math.max(120, (height - insets.top - insets.bottom - 32) * 0.65) }]}>
            <View style={styles.sheetTitleRow}>
              <Text style={styles.modalTitle}>Set options</Text>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => setShowSetTypeHelp(true)}
                accessibilityLabel="Explain set types"
              >
                <Ionicons name="help-circle-outline" size={18} color={colors.muted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalText}>Set type</Text>
            <View style={styles.answerRow}>
              {SET_TYPE_LABELS.filter(option => activeSetExercise && getExerciseMode(activeSetExercise.name) === "cardio" ? option.value !== "top" && option.value !== "backoff" : true).map((typeOption) => (
                <TouchableOpacity
                  key={`set-type-${typeOption.value}`}
                  style={[
                    styles.answerChip,
                    toSetType(activeSet?.setType) === typeOption.value && styles.answerChipActive,
                  ]}
                  onPress={() => {
                    if (!activeSetMenu) return;
                    updateSetType(activeSetMenu.exerciseId, activeSetMenu.setIndex, typeOption.value);
                    closeSetMenu();
                  }}
                >
                  <Text
                    style={[
                      styles.answerText,
                      toSetType(activeSet?.setType) === typeOption.value && styles.answerTextActive,
                    ]}
                  >
                    {typeOption.title}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {activeSetExercise && getExerciseMode(activeSetExercise.name) !== "cardio" ? (
              <>
                <Text style={[styles.modalText, { marginTop: 10 }]}>
                  Apply percentage to this set&apos;s baseline weight.
                </Text>
                <View style={styles.answerRow}>
                  {getAdjustmentOptions().map((pct) => (
                    <TouchableOpacity
                      key={`adj-${pct}`}
                      style={styles.answerChip}
                      onPress={() => {
                        if (!activeSetMenu) return;
                        const unit = exerciseUnits[activeSetMenu.exerciseId] || "kg";
                        applySetAdjustment(activeSetMenu.exerciseId, activeSetMenu.setIndex, unit, pct);
                      }}
                    >
                      <Text style={styles.answerText}>{pct >= 0 ? `+${pct}%` : `${pct}%`}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}
            <TouchableOpacity
              style={[styles.secondaryButton, { marginTop: 12 }]}
              onPress={closeSetMenu}
            >
              <Text style={styles.secondaryText}>Close</Text>
            </TouchableOpacity>
          </AdaptiveModalCard>
        </View>
      </Modal>

          </ScrollView>
        </GestureDetector>
        {runningRest && keyboardHeight === 0 ? <View style={[styles.sourceRow, { borderTopWidth: 1, borderTopColor: colors.rule, paddingHorizontal: 20, paddingVertical: 8 }]}><View style={{ flex: 1 }}><Text style={styles.muted}>{runningRest.name}</Text><RestTimerText style={styles.sectionTitle} clock={restTimerByExercise[runningRest.id]} prefix="Rest " /></View><TouchableOpacity style={styles.textAction} onPress={() => restTimerByExercise[runningRest.id]?.running ? pauseRestTimer(runningRest.id) : startRestTimer(runningRest.id)}><Text style={styles.linkText}>{restTimerByExercise[runningRest.id]?.running ? "Pause" : "Resume"}</Text></TouchableOpacity><TouchableOpacity style={styles.textAction} onPress={() => resetRestTimer(runningRest.id)}><Text style={styles.linkText}>Skip</Text></TouchableOpacity></View> : null}
        </View>
      </KeyboardAvoidingView>

      {availableWeightsTarget ? (
        <AvailableWeightsModal
          key={`${activeUid}:${availableWeightsTarget.name}`}
          name={availableWeightsTarget.name}
          defaultUnit={availableWeightsTarget.unit}
          settings={availableWeightsPreferences.values[weightPreferenceKey(availableWeightsTarget.name)] ?? null}
          onClose={() => setAvailableWeightsTarget(null)}
          onSave={(settings) => availableWeightsPreferences.save(availableWeightsTarget.name, settings)}
        />
      ) : null}
      {progressionTarget ? <ProgressionSettingsSheet name={progressionTarget.name} unit={progressionTarget.unit} initial={normalizeProgressionPreferences(progressionPreferences.values[weightPreferenceKey(progressionTarget.name)])} onClose={() => setProgressionTarget(null)} onSave={value => progressionPreferences.save(progressionTarget.name,value)} /> : null}

    </SafeAreaView>
    </NotebookPalette>
  );
}
