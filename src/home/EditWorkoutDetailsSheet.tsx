import { NotebookTextInput } from "../ui/notebook/NotebookTextInput";
import React, { useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Keyboard, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { MonthJump, WorkoutMonth } from "./WorkoutMonth";
import { historyGrid } from "./workoutHistory";
import { useOfflineStatus } from "../hooks/useOfflineStatus";
import { KeyboardAwareModalFrame } from "../ui/KeyboardAwareModalFrame";
import { AdaptiveModalCard } from "../ui/AdaptiveModalCard";
import { NotebookModal } from "../ui/notebook/NotebookModal";
import { notebookSheet, useNotebook, useNotebookStyles } from "../ui/notebook/Notebook";
import { notebookHeadingFont, type NotebookColors } from "../ui/notebook/tokens";
import { toDateKey, type WorkoutSummary } from "../workouts/homeInsights";
import { detailsChanged, detailsDraft, parseWorkoutDetails, type SavedWorkoutDetails } from "../workouts/workoutDetails";
import { saveWorkoutDetails, WorkoutDetailsConflict } from "../workouts/saveWorkoutDetails";

const OFFLINE = "You are offline. Reconnect and try again.";

export function EditWorkoutDetailsSheet({ uid, workout, onClose, onSaved, onRefresh }: {
  uid: string; workout: WorkoutSummary; onClose: () => void;
  onRefresh: () => void;
  onSaved: (details: SavedWorkoutDetails) => void;
}) {
  const { colors } = useNotebook();
  const styles = useNotebookStyles(createStyles);
  const { fontScale, height } = useWindowDimensions();
  const [original] = useState(() => ({ date: workout.date, durationMin: workout.durationMin ?? null }));
  const [draft, setDraft] = useState(() => detailsDraft(original));
  const [calendar, setCalendar] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [month, setMonth] = useState(() => new Date(workout.date.getFullYear(), workout.date.getMonth(), 1));
  const [saveError, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const inFlight = useRef(false);
  const { ready, isOffline } = useOfflineStatus();
  const error = ready && !isOffline && saveError === OFFLINE ? "" : saveError;
  let changed = true;
  try { changed = detailsChanged(parseWorkoutDetails(draft, original), original); } catch { /* Save shows validation beside the inputs. */ }
  const close = () => {
    if (inFlight.current) return;
    if (jumping) setJumping(false);
    else if (calendar) setCalendar(false);
    else onClose();
  };
  const save = async () => {
    if (inFlight.current || !changed) return;
    if (!ready) { setError("Checking connection. Please try again shortly."); return; }
    if (isOffline) { setError(OFFLINE); return; }
    inFlight.current = true; setSaving(true); setError("");
    try { const result = await saveWorkoutDetails(uid, workout.id, original, draft); onSaved(result); }
    catch (failure) {
      setConflict(failure instanceof WorkoutDetailsConflict);
      const code = (failure as { code?: string })?.code;
      setError(code ? "Couldn't save your changes. Check your connection and try again." : failure instanceof Error ? failure.message : "Couldn't save your changes. Try again.");
    } finally { inFlight.current = false; setSaving(false); }
  };
  const title = jumping ? "Go to month" : calendar ? "Workout date" : "Edit workout details";
  return <NotebookModal visible transparent dimBackground animationType="fade" onRequestClose={close} dismissOnBackdropPress={!saving}>
    <KeyboardAwareModalFrame androidBehavior="padding" style={styles.overlay} onDismiss={saving ? undefined : close}>
      <AdaptiveModalCard contentSized viewportMargin={height < 500 ? 8 : 32} style={[styles.card, height < 500 && { paddingVertical: 8 }]}>
        <View style={styles.heading}><Text accessibilityRole="header" style={styles.title}>{title}</Text><TouchableOpacity disabled={saving} onPress={close} accessibilityRole="button" accessibilityLabel={jumping ? "Cancel month selection" : calendar ? "Close date picker" : "Close workout details editor"} style={styles.iconButton}><Ionicons name="close" size={22} color={colors.ink} /></TouchableOpacity></View>
        {jumping ? <MonthJump pastOnly month={month} onMonth={date => { setMonth(date); setJumping(false); }} /> : calendar ? <>
          <WorkoutMonth month={month} onJump={() => setJumping(true)} weeks={historyGrid(month).weeks} selected={draft.date} onMonth={setMonth}
            onSelect={date => {
              setDraft(old => ({ ...old, date: toDateKey(date) }));
              setError("");
              setCalendar(false);
            }} />
        </> : <>
          <Text style={styles.workout}>{workout.title}</Text>
          <Text style={styles.label}>Workout date</Text>
          <TouchableOpacity disabled={saving || conflict} style={styles.date} accessibilityRole="button" accessibilityLabel={`Workout date, ${draft.date}`} onPress={() => { Keyboard.dismiss(); const [year, m] = draft.date.split("-").map(Number); setMonth(new Date(year, m - 1, 1)); setCalendar(true); }}><Text style={styles.body}>{new Date(`${draft.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</Text><Ionicons name="calendar-outline" size={22} color={colors.ink} /></TouchableOpacity>
          <Text style={styles.label}>Duration</Text>
          <View style={styles.durationRow}>{(["hours", "minutes"] as const).map((part, index) => <React.Fragment key={part}>
            {index ? <Text accessible={false} style={styles.colon}>:</Text> : null}
            <View style={styles.durationColumn}><NotebookTextInput selectTextOnFocus disableFullscreenUI editable={!saving && !conflict} keyboardType="number-pad" maxLength={2} placeholder="—" placeholderTextColor={colors.muted} value={draft[part]} onChangeText={value => { setDraft(old => ({ ...old, [part]: value })); setError(""); }} accessibilityLabel={part === "hours" ? "Hours" : "Minutes"} style={[styles.input, { minHeight: Math.max(52, Math.ceil(34 * fontScale + 20)) }]} /><Text style={styles.unit}>{part === "hours" ? "Hours" : "Minutes"}</Text></View>
          </React.Fragment>)}</View>
          <Text style={styles.muted}>{original.durationMin == null ? "No duration was recorded. Leave both fields blank to keep it that way." : "Tap a number to edit the duration."}</Text>
          {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
          <TouchableOpacity disabled={saving || (!conflict && !changed)} onPress={conflict ? onRefresh : save} accessibilityRole="button" accessibilityState={{ disabled: saving || (!conflict && !changed), busy: saving }} style={[styles.primary, (saving || (!conflict && !changed)) && styles.disabled]}><Text style={styles.primaryText}>{saving ? "Saving…" : conflict ? "Refresh workout" : "Save changes"}</Text></TouchableOpacity>
        </>}
        <TouchableOpacity disabled={saving} onPress={close} accessibilityRole="button" style={styles.cancel}><Text style={styles.link}>Cancel</Text></TouchableOpacity>
      </AdaptiveModalCard>
    </KeyboardAwareModalFrame>
  </NotebookModal>;
}

const createStyles = (colors: NotebookColors) => notebookSheet({
  overlay: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  card: { width: "100%", maxWidth: 560, padding: 20, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.surface },
  heading: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  title: { flex: 1, color: colors.ink, fontFamily: notebookHeadingFont(colors), fontSize: 22, fontWeight: "600" },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  workout: { color: colors.ink, fontWeight: "600", fontSize: 18, marginBottom: 4 },
  muted: { color: colors.muted, fontSize: 14 }, label: { color: colors.ink, fontSize: 16, marginTop: 20, marginBottom: 8 },
  body: { color: colors.ink, fontSize: 16 }, date: { minHeight: 48, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  durationRow: { flexDirection: "row", justifyContent: "center", gap: 8, marginBottom: 12 },
  durationColumn: { width: 112, flexShrink: 1, gap: 6 },
  input: { backgroundColor: colors.subtle, borderWidth: 0, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 10, textAlign: "center", color: colors.ink, fontSize: 24, fontWeight: "600" },
  colon: { color: colors.ink, fontSize: 28, paddingTop: 10 }, unit: { color: colors.muted, fontSize: 14, textAlign: "center" },
  error: { color: colors.danger, fontSize: 14, marginTop: 12 },
  primary: { backgroundColor: colors.primary, borderRadius: 8, padding: 12, minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 20 },
  primaryText: { color: colors.onPrimary, fontSize: 16, fontWeight: "600" }, disabled: { opacity: 0.45 },
  cancel: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 8 }, link: { color: colors.accent, fontSize: 16 },
});
