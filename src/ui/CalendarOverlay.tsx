import React, { forwardRef, useImperativeHandle, useState, type ReactNode } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { NotebookModal } from "./notebook/NotebookModal";
import { notebookSheet, useNotebook, useNotebookStyles } from "./notebook/Notebook";
import { notebookHeadingFont, type NotebookColors } from "./notebook/tokens";
import { AdaptiveModalCard } from "./AdaptiveModalCard";
import { EditWorkoutDetailsSheet } from "../home/EditWorkoutDetailsSheet";
import { WorkoutDay } from "../home/WorkoutDay";
import { MonthJump, WorkoutMonth } from "../home/WorkoutMonth";
import { useWorkoutHistory } from "../home/useWorkoutHistory";
import type { HistoryUnits } from "../home/workoutHistory";
import type { EffortScale } from "../workouts/effortScale";
import { fromDateKey, toDateKey, type WorkoutSummary } from "../workouts/homeInsights";
import { auth } from "../config/firebaseConfig";

export type CalendarOverlayHandle = { open: (day?: string) => void; close: () => void };
type Props = {
  uid: string;
  units: HistoryUnits;
  effort: EffortScale;
  contextForDate: (key: string) => string;
  onRequestClose: () => void;
  onChange: () => void;
  children?: ReactNode;
};

/** Only subscribe while open. Month navigation never rerenders the Home charts. */
export const CalendarOverlay = forwardRef<CalendarOverlayHandle, Props>(function CalendarOverlay(props, ref) {
  const [entry, setEntry] = useState<{ day?: string }>();
  useImperativeHandle(ref, () => ({ open: day => setEntry({ day }), close: () => setEntry(undefined) }), []);
  return entry ? <HistorySheet {...props} initialDay={entry.day} /> : null;
});

function HistorySheet({ initialDay, uid, units, effort, contextForDate, onRequestClose, onChange, children }: Props & { initialDay?: string }) {
  const { colors } = useNotebook();
  const styles = useNotebookStyles(createStyles);
  const [month, setMonth] = useState(() => initialDay ? fromDateKey(initialDay) : new Date());
  const [selected, setSelected] = useState(() => initialDay ?? toDateKey(month));
  const [detail, setDetail] = useState(!!initialDay);
  const [jumping, setJumping] = useState(false);
  const [editing, setEditing] = useState<WorkoutSummary>();
  const [saved, setSaved] = useState(false);
  const history = useWorkoutHistory(uid, month);
  const workouts = history.days?.get(selected) ?? [];
  const complete = history.status === "ready";
  const context = detail ? contextForDate(selected) : "";
  const close = () => {
    if (jumping) { setJumping(false); return; }
    if (detail && !initialDay) {
      setDetail(false);
      setSaved(false);
    } else onRequestClose();
  };
  const today = () => {
    setJumping(false);
    const date = new Date();
    setMonth(date);
    setSelected(toDateKey(date));
  };
  if (editing) return <EditWorkoutDetailsSheet uid={uid} workout={editing} onClose={() => setEditing(undefined)}
    onRefresh={() => { setEditing(undefined); history.retry(); onChange(); }}
    onSaved={details => {
      if (auth.currentUser?.uid !== uid) return;
      setSelected(toDateKey(details.date));
      setMonth(details.date);
      setSaved(true);
      setEditing(undefined);
      onChange();
    }} />;

  const title = jumping ? "Go to month" : detail ? fromDateKey(selected).toLocaleDateString(undefined, {
    weekday: "short", month: "short", day: "numeric", year: "numeric",
  }) : "Calendar";
  return <NotebookModal visible transparent dimBackground animationType="fade" onRequestClose={close}>
    <View style={styles.frame}>
      <AdaptiveModalCard key={detail ? selected : "calendar"} contentSized style={styles.card}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          {!detail && <TouchableOpacity accessibilityRole="button" onPress={today} style={styles.button}>
            <Text style={styles.link}>Today</Text>
          </TouchableOpacity>}
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={jumping ? "Cancel month selection" : detail ? "Close workout day" : "Close calendar"}
            onPress={close} style={styles.button}><Ionicons name="close" size={22} color={colors.ink} /></TouchableOpacity>
        </View>
        {jumping ? <MonthJump month={month} onMonth={date => { setMonth(date); setJumping(false); }} /> : <>
          {!detail && <WorkoutMonth month={month} onJump={() => setJumping(true)} weeks={history.grid.weeks} selected={selected} history={{ days: history.days, complete }}
            onMonth={setMonth} onSelect={date => { setSelected(toDateKey(date)); setDetail(true); }} />}
          {saved && <Text accessibilityRole="alert" style={styles.saved}>Workout details updated</Text>}
          {detail && !!context && <Text style={styles.context}>{context}</Text>}
          {complete && !detail && <View style={styles.status}>
            <View style={styles.marker} /><Text style={styles.message}>Workout logged</Text>
          </View>}
          {!complete && <View style={styles.status}>
            <Text accessibilityLiveRegion="polite" style={styles.message}>{history.status === "loading"
              ? "Checking history…" : "History may be incomplete. Check your connection."}</Text>
            {history.status === "error" && <TouchableOpacity accessibilityRole="button" onPress={history.retry} style={styles.button}>
              <Text style={styles.link}>Retry</Text>
            </TouchableOpacity>}
          </View>}
          {detail ? workouts.length
            ? <WorkoutDay workouts={workouts} units={units} effort={effort} onEdit={workout => { setSaved(false); setEditing(workout); }} />
            : complete && <Text style={styles.empty}>No workout logged</Text>
            : children}
        </>}
      </AdaptiveModalCard>
    </View>
  </NotebookModal>;
}

const createStyles = (colors: NotebookColors) => notebookSheet({
  frame: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  card: { width: "100%", maxWidth: 560, padding: 20, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.surface },
  heading: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1, color: colors.ink, fontFamily: notebookHeadingFont(colors), fontSize: 22 },
  button: { minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" },
  link: { color: colors.accent, fontSize: 16, fontWeight: "600" },
  context: { color: colors.muted, fontSize: 14, marginBottom: 12 },
  status: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  marker: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accent },
  message: { flex: 1, color: colors.muted, fontSize: 15 },
  empty: { color: colors.ink, fontSize: 16, marginVertical: 16 },
  saved: { color: colors.success, fontSize: 15, marginBottom: 8 },
});
