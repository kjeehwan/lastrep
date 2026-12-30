import { NotebookGuidanceChip } from "../../ui/notebook/NotebookGuidanceChip";
import { exerciseDisplayUnit, type DistanceUnit } from "./exercisePresentation";
import { AndroidSetDeleteAction } from "./AndroidSetDeleteAction";
import { CardioZoneControl } from "./CardioZoneControl";
import { Ionicons } from "@expo/vector-icons";
import { Check, Clock3, Gauge, Play, StickyNote, X } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import type { useNativeGesture } from "react-native-gesture-handler";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import WorkoutGestureTextInput from "../../components/WorkoutGestureTextInput";
import { NotebookTextInput } from "../../ui/notebook/NotebookTextInput";
import { notebookRowHeight } from "../../ui/notebook/tokens";
import {
  effortInputValue,
  effortLabel,
  type EffortScale,
} from "../effortScale";
import { EXERCISE_GROUPS, type ExerciseCatalogItem } from "../exerciseCatalog";
import { clockLabel, RestTimerText } from "./TimerText";
import { WorkoutNativeSetRows } from "./WorkoutNativeSetRows";
import { nextWorkoutSet, setPalette } from "./workoutAppearance";
import { applyCardioZone } from "./cardioZone";
import { exerciseTargetSummaries } from "../exerciseTargets";
import { lastResistanceSet, setRowPresentation } from "./setPresentation";
import type { RestClock } from "./timerClock";
import type { WarmupUnit } from "./warmupSets";
import {
  CARDIO_EFFORT_LEVELS,
  CARDIO_SESSION_TYPES,
  Exercise,
  ExerciseMode,
  formatDistanceInput,
  formatDurationHoursMinutes,
  formatWeightInput,
  getSetTypeMarker,
  normalizeExerciseName,
  SetEntry,
  SetType,
  Unit,
} from "./workoutLogModel";
import type { createStyles } from "./workoutLogStyles";
export type WorkoutExerciseCardsProps = {
  versionF2?: boolean;
  targetsEditorOpen?: boolean;
  planMode?: boolean;
  routine?: boolean;
  exercises: Exercise[];
  exerciseUnits: Record<string, Unit>;
  getExerciseMode: (exerciseName: string) => ExerciseMode;
  effortScale: EffortScale;
  distanceUnit?: DistanceUnit;
  previousExerciseSetsByName: Map<
    string,
    {
      weightKg: number | null;
      reps: string;
      rpe?: string;
      distanceKm?: number | null;
      durationSec?: number | null;
      zone?: string;
      setType?: SetType;
    }[]
  >;
  findCatalogExercise: (name: string) => ExerciseCatalogItem | null;
  restTimerByExercise: Record<string, RestClock>;
  replaceTarget: string | null;
  replaceSearch: string;
  replaceGroup: string;
  replacementOptions: ExerciseCatalogItem[];
  replacementLimit: number;
  replacementPageKey: string;
  isTabletLayout: boolean;
  formatLastSetSummary: (set: {
    weightKg: number | null;
    reps: string;
    rpe?: string;
    distanceKm?: number | null;
    durationSec?: number | null;
    zone?: string;
  }, displayUnit?: Unit) => string;
  scrollNativeGesture: ReturnType<typeof useNativeGesture>;
  getExerciseZone: (exercise: Exercise) => string;
  undoDeletedSet: {
    exerciseId: string;
    setIndex: number;
    set: SetEntry;
  } | null;
  cardActions: {
    changeExerciseUnit?: (id: string, unit: Unit) => void;
    changeEffortScale?: () => void;
    openExerciseTargets?: (id: string) => void;
    openWarmup: (id: string) => void;
    revealInput?: (spaceBelow?: number) => void;
    openExerciseDemo: (exerciseName: string) => Promise<void>;
    openExerciseHistory: (exerciseName: string) => void;
    openExerciseActions: (exerciseId: string) => void;
    setReplaceSearch: React.Dispatch<React.SetStateAction<string>>;
    setReplaceGroup: React.Dispatch<React.SetStateAction<string>>;
    closeReplacement: () => void;
    replaceExercise: (exerciseId: string, newName: string) => void;
    updateExerciseNotes: (exerciseId: string, notes: string) => void;
    openTempoEditor: (exerciseId: string, currentTempo?: string) => void;
    openRestTimerModal: (exerciseId: string) => void;
    updateSetWeight: (
      exerciseId: string,
      setIndex: number,
      unit: Unit,
      value: string,
    ) => void;
    updateSetReps: (
      exerciseId: string,
      setIndex: number,
      value: string,
    ) => void;
    updateSetRpe: (exerciseId: string, setIndex: number, value: string) => void;
    toggleSetDone: (exerciseId: string, setIndex: number) => void;
    removeSetWithUndo: (exerciseId: string, setIndex: number) => void;
    openSetMenu: (exerciseId: string, setIndex: number) => void;
    copyLastSetToCurrent: (exerciseId: string, setIndex: number) => void;
    openCardioTimeModal: (
      exerciseId: string,
      setIndex: number,
      currentSec: number | null | undefined,
    ) => void;
    openCardioDistanceModal: (
      exerciseId: string,
      setIndex: number,
      currentKm: number | null,
      unit: Unit,
    ) => void;
    setExercises: React.Dispatch<React.SetStateAction<Exercise[]>>;
    updateCardioSessionType: (
      exerciseId: string,
      value: "steady" | "intervals" | "sprint" | "recovery",
    ) => void;
    updateCardioEffortLevel: (
      exerciseId: string,
      value: "easy" | "moderate" | "hard" | "max",
    ) => void;
    addEmptySet: (exerciseId: string) => void;
    duplicateLastSet: (exerciseId: string) => void;
    undoRemoveSet: () => void;
  };
  styles: ReturnType<typeof createStyles>;
  colors: {
    canvas: string;
    surface: string;
    input: string;
    subtle: string;
    ink: string;
    muted: string;
    rule: string;
    border: string;
    accent: string;
    accentSoft: string;
    primary: string;
    onPrimary: string;
    danger: string;
    success: string;
    warning: string;
    overlay: string;
  };
  fontScale: number;
  editingSet: string | null;
  warmupTarget: {
    uid: string;
    exercise: Exercise;
    unit: WarmupUnit;
    barbell: boolean;
  } | null;
  cardioTimeTarget: { exerciseId: string; setIndex: number } | null;
  cardioDistanceTarget: { exerciseId: string; setIndex: number } | null;
  showCardioTimeModal: boolean;
  showCardioDistanceModal: boolean;
  setEditingSet: React.Dispatch<React.SetStateAction<string | null>>;
  setReplacementPage: React.Dispatch<
    React.SetStateAction<{ key: string; limit: number }>
  >;
};
export function useWorkoutExerciseCards({
  targetsEditorOpen = false,
  versionF2 = false,
  routine = false,
  planMode = routine,
  exercises,
  exerciseUnits,
  getExerciseMode,
  effortScale,
  distanceUnit = "km",
  previousExerciseSetsByName,
  findCatalogExercise,
  restTimerByExercise,
  replaceTarget,
  replaceSearch,
  replaceGroup,
  replacementOptions,
  replacementLimit,
  replacementPageKey,
  isTabletLayout,
  formatLastSetSummary,
  scrollNativeGesture,
  getExerciseZone,
  undoDeletedSet,
  cardActions,
  styles,
  colors,
  fontScale,
  editingSet,
  warmupTarget,
  cardioTimeTarget,
  cardioDistanceTarget,
  showCardioTimeModal,
  showCardioDistanceModal,
  setEditingSet,
  setReplacementPage,
}: WorkoutExerciseCardsProps) {
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const wideReplacement = viewportWidth >= 560 && viewportHeight < 520;
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const highlighted = versionF2 ? nextWorkoutSet(exercises, editingSet) : editingSet;
  const nativeColors = useMemo(() => setPalette(colors), [colors]);
  return useMemo(
    () =>
      exercises.map((ex, exerciseIndex) => {
        const mode = getExerciseMode(ex.name);
        const unit = exerciseDisplayUnit(mode, exerciseUnits[ex.id], distanceUnit);
        const isCardio = mode === "cardio";
        const compact = versionF2;
        const showNote = !compact || (openNotes[ex.id] ?? !!ex.notes);
        const largeText = fontScale >= 1.5;
        const usesNativeSetRows = Platform.OS === "android" && !isCardio;
        const weightLabel = isCardio
          ? "Distance"
          : unit === "kg"
            ? "kg"
            : unit === "lbs"
              ? "lbs"
              : "Weight";
        const repsLabel = isCardio ? "Time" : "Reps";
        const targetChips = exerciseTargetSummaries(ex, effortScale);
        const rpeLabel = isCardio ? "Zone" : (routine ? "Target " : "") + effortLabel(effortScale);
        const previousSets =
          previousExerciseSetsByName.get(normalizeExerciseName(ex.name)) ?? [];
        const setDisplays = setRowPresentation(ex.sets, previousSets);
        const exerciseCatalogItem = findCatalogExercise(ex.name);
        const restTimer = restTimerByExercise[ex.id] ?? {
          remainingSec: 90,
          running: false,
        };
        return (
          <View
            key={ex.id}
            style={[
              styles.card,
              planMode && {
                paddingHorizontal: 12,
                borderRadius: 12,
                borderTopWidth: 0,
              },
            ]}
          >
            <View style={styles.exerciseHeader}>
              <Text style={styles.exerciseOrdinal}>
                {String(exerciseIndex + 1).padStart(2, "0")}
              </Text>
              <TouchableOpacity
                style={styles.exerciseNameButton}
                disabled={planMode && !routine}
                onPress={() => cardActions.openExerciseHistory(ex.name)}
                accessibilityLabel={`View ${ex.name} history`}
              >
                <Text style={styles.exerciseName}>{ex.name}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`${ex.name} actions`}
                style={styles.iconButton}
                onPress={() => cardActions.openExerciseActions(ex.id)}
              >
                <Ionicons
                  name="ellipsis-horizontal"
                  size={18}
                  color={colors.muted}
                />
              </TouchableOpacity>
            </View>
            {replaceTarget === ex.id ? (
              <View style={[styles.pickerCard, { marginTop: 10 }]}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <Text style={[styles.sectionTitle, { marginBottom: 0, flex: 1 }]}>Replace exercise</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Close replace exercise"
                    onPress={cardActions.closeReplacement}
                    style={{ minWidth: 48, minHeight: 44, justifyContent: "center", alignItems: "flex-end" }}
                  >
                    <X size={22} color={colors.ink} strokeWidth={1.7} />
                  </TouchableOpacity>
                </View>
                <View style={wideReplacement && { flexDirection: "row", gap: 12 }}>
                  <View style={wideReplacement && { flex: 1 }}>
                    <View style={{ marginBottom: wideReplacement ? 0 : 18, justifyContent: "center" }}>
                      <NotebookTextInput
                        disableFullscreenUI
                        placeholder="Search to replace"
                        // Leave room for the group chips and matching rows as the keyboard opens.
                        onFocus={() => cardActions.revealInput?.(180 * Math.max(1, fontScale))}
                        placeholderTextColor={colors.muted}
                        value={replaceSearch}
                        onChangeText={cardActions.setReplaceSearch}
                        style={[styles.input, { paddingRight: 48, marginBottom: 0 }]}
                      />
                      {!!replaceSearch && <TouchableOpacity
                        accessibilityRole="button" accessibilityLabel="Clear replacement search"
                        onPress={() => cardActions.setReplaceSearch("")}
                        style={{ position: "absolute", right: 0, width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                        <X size={18} color={colors.muted} />
                      </TouchableOpacity>}
                    </View>
                    <ScrollView
                      horizontal
                      keyboardShouldPersistTaps="handled"
                      style={{ flexGrow: 0 }}
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.groupChips}
                    >
                      <TouchableOpacity
                        style={[
                          styles.groupChip,
                          replaceGroup === "all" && styles.groupChipActive,
                        ]}
                        onPress={() => cardActions.setReplaceGroup("all")}
                      >
                        <Text
                          style={[
                            styles.groupChipText,
                            replaceGroup === "all" && styles.groupChipTextActive,
                          ]}
                        >
                          All
                        </Text>
                      </TouchableOpacity>
                      {EXERCISE_GROUPS.map((g) => (
                        <TouchableOpacity
                          key={g.key}
                          style={[
                            styles.groupChip,
                            replaceGroup === g.key && styles.groupChipActive,
                          ]}
                          onPress={() => cardActions.setReplaceGroup(g.key)}
                        >
                          <Text
                            style={[
                              styles.groupChipText,
                              replaceGroup === g.key && styles.groupChipTextActive,
                            ]}
                          >
                            {g.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                  <ScrollView
                    style={[{ maxHeight: 180 }, wideReplacement && { flex: 1 }]}
                    nestedScrollEnabled
                    bounces={false}
                    overScrollMode="never"
                    keyboardShouldPersistTaps="handled"
                    scrollEventThrottle={16}
                  >
                    {replacementOptions.slice(0, replacementLimit).map((item) => (
                      <TouchableOpacity
                        key={`${item.id}-${ex.id}`}
                        style={styles.pickerRow}
                        onPress={() =>
                          cardActions.replaceExercise(ex.id, item.name)
                        }
                      >
                        <Ionicons
                          name="swap-horizontal-outline"
                          size={18}
                          color={colors.accent}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pickerText}>{item.name}</Text>
                          <Text style={styles.muted}>
                            {item.primaryMuscles.slice(0, 2).join(", ")} |{" "}
                            {item.equipment.slice(0, 2).join(", ")}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                    {replacementOptions.length > replacementLimit ? (
                      <TouchableOpacity
                        accessibilityRole="button"
                        style={styles.routineMenuRow}
                        onPress={() =>
                          setReplacementPage({
                            key: replacementPageKey,
                            limit: replacementLimit + 24,
                          })
                        }
                      >
                        <Text style={styles.linkText}>Show more exercises</Text>
                      </TouchableOpacity>
                    ) : null}
                    {replacementOptions.length === 0 ? (
                      <Text style={styles.replacementEmptyText}>
                        {replaceSearch.trim() ? (replaceGroup === "all" ? "No matches. Try another name." : "No matches in this group. Try All.")
                          : exerciseCatalogItem
                          ? "No close alternatives found. Search for another exercise."
                          : "No clear movement match. Search for the exercise you want instead."}
                      </Text>
                    ) : null}
                  </ScrollView>
                </View>
              </View>
            ) : null}
            <View
              style={[
                styles.inlineTipRow,
                { justifyContent: "space-evenly", gap: 0, flexWrap: "wrap" },
                planMode && { marginTop: 12, marginBottom: 12 },
                largeText && { gap: 12 },
                compact && { justifyContent: "space-between" },
              ]}
            >
              <TouchableOpacity
                style={[styles.restTimerInlineButton, { flex: 0, paddingHorizontal: 0 }]}
                onPress={() => cardActions.openExerciseDemo(ex.name)}
                accessibilityLabel={`Open ${ex.name} demo`}
              >
                <Play size={16} strokeWidth={1.5} color={colors.muted} />
                <Text style={styles.restTimerInlineText}>Demo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.restTimerInlineButton, { flex: 0, paddingHorizontal: 0 }]}
                onPress={() => cardActions.openRestTimerModal(ex.id)}
                accessibilityRole="button" accessibilityLabel={`${ex.name}, rest timer`}
              >
                <Clock3 size={16} strokeWidth={1.5} color={colors.muted} />
                {!restTimer.running && restTimer.remainingSec <= 0 ? <Text style={styles.restTimerInlineText}>Rest</Text> : planMode ? (
                  <Text style={styles.restTimerInlineText}>
                    {clockLabel(restTimer.remainingSec).padStart(5, "0")}
                  </Text>
                ) : (
                  <RestTimerText
                    style={styles.restTimerInlineText}
                    clock={restTimer}
                    prefix=""
                    padMinutes
                  />
                )}
              </TouchableOpacity>
              {!isCardio ? (
                <TouchableOpacity
                  style={[styles.restTimerInlineButton, { flex: 0, paddingHorizontal: 0 }]}
                  onPress={() => cardActions.openTempoEditor(ex.id, ex.tempo)}
                  accessibilityRole="button" accessibilityLabel={`${ex.name}, tempo ${ex.tempo?.trim() || "not set"}`}
                >
                  <Gauge size={16} strokeWidth={1.5} color={colors.muted} />
                  <Text style={styles.restTimerInlineText}>
                    {ex.tempo?.trim() || "Tempo"}
                  </Text>
                </TouchableOpacity>
              ) : <CardioZoneControl zone={getExerciseZone(ex)} exerciseName={ex.name} colors={colors} styles={styles} onApply={zone => cardActions.setExercises(previous => previous.map(exercise => exercise.id === ex.id ? applyCardioZone(exercise, zone) : exercise))} />}
              {compact && <TouchableOpacity style={[styles.restTimerInlineButton, { flex: 0, paddingHorizontal: 0 }]}
                accessibilityRole="button" accessibilityLabel={`${ex.name} note`} accessibilityState={{ expanded: showNote }}
                onPress={() => setOpenNotes(notes => ({ ...notes, [ex.id]: !showNote }))}>
                <StickyNote size={16} strokeWidth={1.5} color={colors.muted} />
                <Text style={[styles.restTimerInlineText, !!ex.notes && { color: colors.accent }]}>Note</Text>
              </TouchableOpacity>}
            </View>
            {showNote && <View style={styles.exerciseMetaNotesSingle}>
              {!planMode && <Text style={styles.noteLabel}>Note</Text>}
              <NotebookTextInput
                disableFullscreenUI
                placeholder={isCardio ? "Keep a steady, comfortable pace" : "Keep the last rep controlled"}
                placeholderTextColor={colors.muted}
                accessibilityLabel={`${ex.name} ${planMode ? "instructions" : "note"}`}
                onFocus={() => cardActions.revealInput?.()}
                value={ex.notes ?? ""}
                onChangeText={(v) => cardActions.updateExerciseNotes(ex.id, v)}
                style={[styles.input, styles.metaInput]}
              />
            </View>}
            {!isCardio && targetChips.length ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Edit ${ex.name} targets`} onPress={() => cardActions.openExerciseTargets?.(ex.id)} style={{ minHeight: 44, justifyContent: "center", marginTop: 4 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingVertical: 4 }}>
                {targetChips.map(text => <NotebookGuidanceChip key={text} text={text.replace(/^(Normal|Top|Back-off) \u00b7 Target /, "$1 ")} />)}
              </View>
            </TouchableOpacity> : null}
            {!isCardio && !compact ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Add warm-up sets for ${ex.name}`}
                onPress={() => cardActions.openWarmup(ex.id)}
                style={{
                  alignSelf: "flex-start",
                  minHeight: 44,
                  justifyContent: "center",
                }}
              >
                <Text style={styles.linkText}>+ Add warm-up</Text>
              </TouchableOpacity>
            ) : null}
            {largeText && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              {!!cardActions.changeExerciseUnit && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Change ${ex.name} ${isCardio ? "distance" : "weight"} unit, currently ${unit}`} onPress={() => cardActions.changeExerciseUnit?.(ex.id, isCardio ? unit === "km" ? "mi" : "km" : unit === "kg" ? "lbs" : "kg")} style={{ minHeight: 44, minWidth: 64, justifyContent: "center" }}><Text style={[styles.muted, { textDecorationLine: "underline" }]}>{isCardio ? "Distance" : "Load"}: {unit}</Text></TouchableOpacity>}
              {!isCardio && !!cardActions.changeEffortScale && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Change effort scale, currently ${rpeLabel}`} onPress={cardActions.changeEffortScale} style={{ minHeight: 44, minWidth: 64, justifyContent: "center" }}><Text style={[styles.muted, { textDecorationLine: "underline" }]}>Effort: {rpeLabel}</Text></TouchableOpacity>}
            </View>}
            <View
              style={[
                styles.setHeaderRow,
                largeText && { display: "none" },
                isTabletLayout && styles.setHeaderRowTablet,
                usesNativeSetRows && styles.nativeSetHeaderRow,
              ]}
            >
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.setHeaderText, styles.setHeaderSet]}>Set</Text>
              {!planMode ? (
                <Text
                  style={[
                    styles.setHeaderText,
                    styles.setHeaderLast,
                    usesNativeSetRows && styles.nativeSetHeaderLast,
                  ]}
                >
                  Last
                </Text>
              ) : null}
              <View
                style={[
                  styles.setHeaderInputsGroup,
                  usesNativeSetRows && styles.nativeSetHeaderInputsGroup,
                ]}
              >
                {isCardio ? <Text style={[styles.setHeaderText, styles.setColReps, usesNativeSetRows && styles.nativeSetHeaderInput]}>Time</Text> :
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Change ${ex.name} ${isCardio ? "distance" : "weight"} unit, currently ${unit}`} disabled={!cardActions.changeExerciseUnit}
                    onPress={() => cardActions.changeExerciseUnit?.(ex.id, isCardio ? unit === "km" ? "mi" : "km" : unit === "kg" ? "lbs" : "kg")}
                    style={{ flex: 1, marginLeft: usesNativeSetRows ? planMode ? 12 : 4 : 0, minHeight: 44, justifyContent: "center", alignItems: "center" }}>
                    <Text style={[styles.setHeaderText, cardActions.changeExerciseUnit && { textDecorationLine: "underline" }]}>{weightLabel}</Text>
                  </TouchableOpacity>
                }
                {isCardio ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Change ${ex.name} distance unit, currently ${unit}`} disabled={!cardActions.changeExerciseUnit}
                  onPress={() => cardActions.changeExerciseUnit?.(ex.id, unit === "km" ? "mi" : "km")}
                  style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                  <Text style={[styles.setHeaderText, cardActions.changeExerciseUnit && { textDecorationLine: "underline" }]}>{unit}</Text>
                </TouchableOpacity> : <Text style={[styles.setHeaderText, styles.setColWeight, usesNativeSetRows && styles.nativeSetHeaderInput, planMode && usesNativeSetRows && { marginLeft: 12 }]}>{repsLabel}</Text>}

                {!isCardio ? (
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Change effort scale, currently ${rpeLabel}`} disabled={!cardActions.changeEffortScale}
                    onPress={cardActions.changeEffortScale}
                    style={{ flex: usesNativeSetRows ? 1 : 0.8, marginLeft: usesNativeSetRows ? planMode ? 12 : 4 : 0, minHeight: 44, justifyContent: "center", alignItems: "center" }}>
                    <Text style={[styles.setHeaderText, cardActions.changeEffortScale && { textDecorationLine: "underline" }]}>{rpeLabel}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {!planMode ? (
                <Text
                  style={[
                    styles.setHeaderText,
                    styles.setHeaderCheck,
                    isCardio && styles.cardioSetHeaderCheck,
                    usesNativeSetRows && styles.nativeSetHeaderCheck,
                  ]}
                >
                  Done
                </Text>
              ) : null}
            </View>
            {ex.sets.length === 0 ? (
              <Text style={styles.muted}>No sets yet.</Text>
            ) : Platform.OS === "android" && !isCardio ? (
              <WorkoutNativeSetRows
                planMode={planMode}
                activeSetIndex={ex.sets.findIndex(
                  (_set, index) => highlighted === `${ex.id}:${index}`,
                )}
                editingSuspended={
                  targetsEditorOpen ||
                  !!warmupTarget ||
                  showCardioTimeModal ||
                  showCardioDistanceModal
                }
                onActivate={(index) => setEditingSet(`${ex.id}:${index}`)}
                listKey={`native-set-list-${ex.id}-${ex.sets
                  .map(
                    (set, idx) =>
                      `${idx}:${getSetTypeMarker(set, idx, ex.sets)}`,
                  )
                  .join(
                    "|",
                  )}-${String(unit).toLowerCase()}-${weightLabel}-${repsLabel}-${rpeLabel}`}
                style={{
                  height:
                    Math.max(ex.sets.length, 1) * notebookRowHeight(fontScale),
                }}
                notebookColors={nativeColors}
                fontFamily={compact ? "NotebookSansSemibold" : "NotebookSans"}
                weightLabel={weightLabel}
                repsLabel={repsLabel}
                rpeLabel={effortScale === "rir" ? "0-4" : "6-10"}
                rows={ex.sets.map((set, idx) => ({
                  marker: getSetTypeMarker(set, idx, ex.sets),
                  last:
                    set.setType === "warmup"
                      ? ""
                      : setDisplays[idx].previous
                        ? lastResistanceSet(
                            setDisplays[idx].previous!,
                            unit,
                            effortScale,
                          )
                        : "-",
                  weight:
                    set.weightText ?? formatWeightInput(set.weightKg, unit),
                  reps: set.reps,
                  rpe: effortInputValue(set, effortScale),
                  done: set.done,
                }))}
                onChange={(index, field, value) => {
                  if (field === "weight") {
                    cardActions.updateSetWeight(ex.id, index, unit, value);
                    return;
                  }
                  if (field === "reps") {
                    cardActions.updateSetReps(ex.id, index, value);
                    return;
                  }
                  cardActions.updateSetRpe(ex.id, index, value);
                }}
                onToggleDone={(index) =>
                  cardActions.toggleSetDone(ex.id, index)
                }
                onDeleteSet={(index) =>
                  cardActions.removeSetWithUndo(ex.id, index)
                }
                onSetLabelPress={(index) =>
                  cardActions.openSetMenu(ex.id, index)
                }
                onLastPress={(index) =>
                  cardActions.copyLastSetToCurrent(ex.id, index)
                }
              />
            ) : (
              ex.sets.map((s, idx) => (
                <ReanimatedSwipeable
                  key={`${ex.id}-set-${idx}`}
                  simultaneousWith={scrollNativeGesture}
                  friction={isCardio && Platform.OS === "android" ? 1 : 1.2}
                  rightThreshold={isCardio && Platform.OS === "android" ? (Math.min(viewportWidth, 760) - 40) * 0.5 : 12}
                  onSwipeableOpen={() => { if (isCardio && Platform.OS === "android") cardActions.removeSetWithUndo(ex.id, idx); }}
                  overshootRight={false}
                  dragOffsetFromLeft={24}
                  dragOffsetFromRight={-24}
                  renderRightActions={(_progress, translation) => isCardio && Platform.OS === "android" ? <AndroidSetDeleteAction translation={translation} width={(Math.min(viewportWidth, 760) - 40)} colors={colors} onDelete={() => cardActions.removeSetWithUndo(ex.id, idx)} /> : (
                    <View style={styles.swipeDeleteContainer}>
                      <TouchableOpacity
                        style={styles.swipeDeleteButton}
                        onPress={() =>
                          cardActions.removeSetWithUndo(ex.id, idx)
                        }
                      >
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color={colors.ink}
                        />
                        <Text style={styles.swipeDeleteText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                >
                  <View
                    style={[
                      styles.setContainer,
                      (highlighted === `${ex.id}:${idx}` ||
                        (cardioTimeTarget?.exerciseId === ex.id &&
                          cardioTimeTarget.setIndex === idx) ||
                        (cardioDistanceTarget?.exerciseId === ex.id &&
                          cardioDistanceTarget.setIndex === idx)) &&
                        styles.activeSet,
                    ]}
                  >
                    <View
                      style={[
                        styles.setInlineRow,
                        isTabletLayout && styles.setInlineRowTablet,
                        largeText && { flexWrap: "wrap" },
                      ]}
                    >
                      {!isCardio ? (
                        <TouchableOpacity
                          onPress={() => cardActions.openSetMenu(ex.id, idx)}
                          style={styles.setLabelButton}
                          accessibilityLabel={`Adjust set ${idx + 1} intensity`}
                        >
                          <Text
                            style={[
                              styles.setLabel,
                              isTabletLayout && styles.setLabelTablet,
                            ]}
                          >
                            {getSetTypeMarker(s, idx, ex.sets)}
                          </Text>
                        </TouchableOpacity>
                      ) : <View style={styles.setLabelButton}><Text accessibilityLabel={`Set ${idx + 1}`} style={[styles.setLabel, isTabletLayout && styles.setLabelTablet]}>{idx + 1}</Text></View>}
                      {!planMode ? (
                        <TouchableOpacity
                          style={styles.lastSetButton}
                          onPress={() =>
                            cardActions.copyLastSetToCurrent(ex.id, idx)
                          }
                          disabled={!setDisplays[idx].previous}
                          accessibilityLabel={`Copy previous values into set ${idx + 1}`}
                        >
                          <Text style={styles.lastSetText}>
                            {s.setType === "warmup"
                              ? ""
                              : setDisplays[idx].previous
                                ? formatLastSetSummary(
                                    setDisplays[idx].previous!,
                                    unit,
                                  )
                                : "-"}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                      <View
                        style={[
                          styles.setInputsGroup,
                          isTabletLayout && styles.setInputsGroupTablet,
                          largeText && { flexBasis: "100%", flexWrap: "wrap" },
                        ]}
                      >
                        {isCardio ? (
                          <>
                            <TouchableOpacity
                              style={[
                                styles.input,
                                styles.setInput,
                                styles.setInputCompact,
                                styles.setColReps,
                              ]}
                              onPress={() =>
                                cardActions.openCardioTimeModal(
                                  ex.id,
                                  idx,
                                  s.durationSec,
                                )
                              }
                            >
                              <Text style={styles.cardioTapValue}>
                                {formatDurationHoursMinutes(
                                  s.durationSec ?? null,
                                ) || "hh:mm"}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[
                                styles.input,
                                styles.setInput,
                                styles.setInputCompact,
                                styles.setColWeight,
                              ]}
                              onPress={() =>
                                cardActions.openCardioDistanceModal(
                                  ex.id,
                                  idx,
                                  s.distanceKm ?? null,
                                  unit,
                                )
                              }
                            >
                              <Text style={styles.cardioTapValue}>
                                {formatDistanceInput(
                                  s.distanceKm ?? null,
                                  unit,
                                ) || String(unit)}
                              </Text>
                            </TouchableOpacity>
                          </>
                        ) : (
                          <>
                            <WorkoutGestureTextInput
                              placeholder={weightLabel}
                              placeholderTextColor={colors.muted}
                              keyboardType="decimal-pad"
                              value={
                                s.weightText ??
                                formatWeightInput(s.weightKg, unit)
                              }
                              onChangeText={(v) =>
                                cardActions.updateSetWeight(ex.id, idx, unit, v)
                              }
                              onFocus={() => setEditingSet(`${ex.id}:${idx}`)}
                              selectTextOnFocus
                              style={[
                                styles.input,
                                styles.setInput,
                                styles.setInputCompact,
                                styles.setColWeight,
                                isTabletLayout && styles.setInputTablet,
                              ]}
                            />
                            <WorkoutGestureTextInput
                              placeholder={repsLabel}
                              placeholderTextColor={colors.muted}
                              keyboardType="numeric"
                              value={s.reps}
                              onChangeText={(v) =>
                                cardActions.updateSetReps(ex.id, idx, v)
                              }
                              onFocus={() => setEditingSet(`${ex.id}:${idx}`)}
                              selectTextOnFocus={false}
                              style={[
                                styles.input,
                                styles.setInput,
                                styles.setInputCompact,
                                styles.setColReps,
                                isTabletLayout && styles.setInputTablet,
                                styles.setInputReps,
                                isTabletLayout && styles.setInputRepsTablet,
                              ]}
                            />
                            <WorkoutGestureTextInput
                              placeholder={effortScale === "rir" ? "0-4" : "6-10"}
                              accessibilityLabel={`${ex.name}, set ${idx + 1}, ${effortScale === "rir" ? "RIR" : "RPE"}`}
                              placeholderTextColor={colors.muted}
                              keyboardType="decimal-pad"
                              value={effortInputValue(s, effortScale)}
                              onChangeText={(v) =>
                                cardActions.updateSetRpe(ex.id, idx, v)
                              }
                              onFocus={() => setEditingSet(`${ex.id}:${idx}`)}
                              selectTextOnFocus={false}
                              style={[
                                styles.input,
                                styles.setInput,
                                styles.setInputCompact,
                                styles.setColRpe,
                                isTabletLayout && styles.setInputTablet,
                              ]}
                            />
                          </>
                        )}
                      </View>
                      {!planMode ? (
                        <TouchableOpacity
                          style={[
                            styles.checkboxInline,
                            styles.checkboxHitbox,
                            largeText && { minWidth: 64, minHeight: 64 },
                          ]}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: s.done }}
                          accessibilityLabel={`${ex.name}, set ${idx + 1} completed`}
                          onPress={() => {
                            setEditingSet(`${ex.id}:${idx}`);
                            cardActions.toggleSetDone(ex.id, idx);
                          }}
                          activeOpacity={0.8}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <View
                            style={[
                              styles.checkbox,
                              s.done && styles.checkboxChecked,
                              largeText && {
                                width: 36,
                                height: 36,
                                borderWidth: 2,
                                borderRadius: 6,
                              },
                            ]}
                          >
                            {s.done ? (
                              <Check
                                size={largeText ? 28 : 16}
                                strokeWidth={2}
                                color={colors.onPrimary}
                              />
                            ) : null}
                          </View>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                </ReanimatedSwipeable>
              ))
            )}
            {isCardio ? (
              <>
                <View style={styles.cardioMetaRow}>
                  <Text style={styles.cardioMetaLabel}>Session Type</Text>
                  <View style={styles.answerRow}>
                    {CARDIO_SESSION_TYPES.map((option) => (
                      <TouchableOpacity
                        key={`cardio-session-${ex.id}-${option.value}`}
                        style={[
                          styles.answerChip,
                          ex.cardioSessionType === option.value &&
                            styles.answerChipActive,
                        ]}
                        onPress={() =>
                          cardActions.updateCardioSessionType(
                            ex.id,
                            option.value,
                          )
                        }
                      >
                        <Text
                          style={[
                            styles.answerText,
                            ex.cardioSessionType === option.value &&
                              styles.answerTextActive,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View style={styles.cardioMetaRow}>
                  <Text style={styles.cardioMetaLabel}>Effort Level</Text>
                  <View style={styles.answerRow}>
                    {CARDIO_EFFORT_LEVELS.map((option) => (
                      <TouchableOpacity
                        key={`cardio-effort-${ex.id}-${option.value}`}
                        style={[
                          styles.answerChip,
                          ex.cardioEffortLevel === option.value &&
                            styles.answerChipActive,
                        ]}
                        onPress={() =>
                          cardActions.updateCardioEffortLevel(
                            ex.id,
                            option.value,
                          )
                        }
                      >
                        <Text
                          style={[
                            styles.answerText,
                            ex.cardioEffortLevel === option.value &&
                              styles.answerTextActive,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </>
            ) : null}
            <View style={[styles.setActionsRow, compact && { flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", marginTop: 2 }]}>
              {compact && <View style={styles.setActionButton}>
                {!isCardio && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Add warm-up sets for ${ex.name}`}
                  onPress={() => cardActions.openWarmup(ex.id)} style={styles.textAction}>
                  <Text style={styles.linkText}>+ Warm-up</Text>
                </TouchableOpacity>}
              </View>}
              <TouchableOpacity
                style={[styles.textAction, compact ? { minWidth: 56, alignItems: "center" } : styles.setActionButton]}
                onPress={() => cardActions.addEmptySet(ex.id)}
              >
                <Text style={styles.linkText}>{compact ? "+ Set" : "+ Add set"}</Text>
              </TouchableOpacity>
              {ex.sets.length > 0 ? (
                <TouchableOpacity
                  style={[
                    styles.textAction,
                    styles.setActionButton,
                    { alignItems: "flex-end" },
                  ]}
                  onPress={() => cardActions.duplicateLastSet(ex.id)}
                >
                  <Text style={styles.linkText}>{compact ? "+ Duplicate" : "Duplicate last set"}</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.setActionButton} />
              )}
            </View>
            {undoDeletedSet?.exerciseId === ex.id ? (
              <View style={styles.inlineUndoBanner}>
                <Text style={styles.inlineUndoBannerText}>Set deleted</Text>
                <TouchableOpacity
                  onPress={cardActions.undoRemoveSet}
                  style={styles.inlineUndoBannerAction}
                >
                  <Text style={styles.inlineUndoBannerActionText}>Undo</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        );
      }),
    [
      targetsEditorOpen,
      highlighted, nativeColors, versionF2, openNotes, routine,
      viewportWidth, wideReplacement,
      planMode,
      setEditingSet,
      setReplacementPage,
      exercises,
      exerciseUnits,
      getExerciseMode,
      effortScale,
      distanceUnit,
      previousExerciseSetsByName,
      findCatalogExercise,
      restTimerByExercise,
      replaceTarget,
      replaceSearch,
      replaceGroup,
      replacementOptions,
      replacementLimit,
      replacementPageKey,
      isTabletLayout,
      formatLastSetSummary,
      scrollNativeGesture,
      getExerciseZone,
      undoDeletedSet,
      cardActions,
      styles,
      colors,
      fontScale,
      warmupTarget,
      cardioTimeTarget,
      cardioDistanceTarget,
      showCardioTimeModal,
      showCardioDistanceModal,
    ],
  );
}
