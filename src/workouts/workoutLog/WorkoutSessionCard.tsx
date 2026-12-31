import { NotebookTextInput } from "../../ui/notebook/NotebookTextInput";
import React, { useRef, useState } from "react";
import { useNotebook, useNotebookStyles, notebookScreenSheet } from "../../ui/notebook/Notebook";
import { notebookHeadingFont, type NotebookColors } from "../../ui/notebook/tokens";
import { Keyboard, Platform, Text, TextInput, TouchableOpacity, View } from "react-native";
import { ElapsedTimerText } from "./TimerText";
import { Play, Clock3, Pencil } from "lucide-react-native";
type WorkoutSessionCardProps = {
  versionF2?: boolean;
  titleEditable?: boolean;
  routine?: boolean;
  title: string;
  dateLabel: string;
  elapsedSeconds: number;
  startedAtMs: number | null;
  timerRunning: boolean;
  timerStarted: boolean;
  trainingPhase: string;
  plannedSummary: string;
  onTitleChange: (value: string) => void;
  onDatePress: () => void;
  onTimerPress: () => void;
  onChangePhase: () => void;
};
export function WorkoutSessionCard({
  versionF2 = false,
  titleEditable = true,
  routine = false,
  title,
  dateLabel,
  elapsedSeconds,
  startedAtMs,
  timerRunning,
  timerStarted,
  trainingPhase,
  plannedSummary,
  onTitleChange,
  onDatePress,
  onTimerPress,
  onChangePhase,
}: WorkoutSessionCardProps) {
  const { colors } = useNotebook();
  const placeholder = routine ? "Your routine" : "Workout session";
  const titleRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [titleSelection, setTitleSelection] = useState<{ start: number; end: number }>();
  const [editingTitle, setEditingTitle] = useState(false);
  React.useEffect(() => {
    if (!editingTitle || Platform.OS !== "android") return;
    const subscription = Keyboard.addListener("keyboardDidHide", () => titleRef.current?.blur());
    return () => subscription.remove();
  }, [editingTitle]);
  const styles = useNotebookStyles(createStyles);
  const date = <TouchableOpacity accessibilityRole="button" accessibilityLabel="Change workout date" onPress={onDatePress} style={styles.dateButton}><Text style={styles.muted}>{dateLabel}</Text></TouchableOpacity>;
  const timer = <TouchableOpacity accessibilityRole="button" accessibilityLabel={timerRunning ? "Adjust workout timer" : timerStarted ? "Resume workout timer" : "Start workout timer"} onPress={onTimerPress} style={[styles.timerButton, versionF2 && { backgroundColor: colors.accentSoft, borderWidth: 0, borderRadius: 9 }]}>
        {timerRunning ? <Clock3 size={16} strokeWidth={1.5} color={colors.accent} /> : <Play size={16} strokeWidth={1.5} color={colors.accent} />}
        <Text style={[styles.timer, versionF2 && { color: colors.accent, fontSize: 19 }]}><ElapsedTimerText seconds={elapsedSeconds} startedAtMs={startedAtMs} /></Text>
      </TouchableOpacity>;
  const titleRow = versionF2 ? (
    editingTitle && titleEditable ? (
      <NotebookTextInput ref={titleRef} autoFocus selectTextOnFocus multiline disableFullscreenUI
        accessibilityLabel={routine ? "Routine title" : "Workout title"}
        surface="canvas" placeholder={placeholder} value={title} onChangeText={onTitleChange}
        style={[styles.sessionTitle, styles.titleInput]} onBlur={() => setEditingTitle(false)} />
    ) : (
      <TouchableOpacity disabled={!titleEditable} accessibilityRole={titleEditable ? "button" : "text"}
        accessibilityLabel={titleEditable ? `Edit ${routine ? "routine" : "workout"} title, ${title || placeholder}` : title || placeholder}
        style={styles.titleTarget} onPress={() => setEditingTitle(true)}>
        <Text style={[styles.sessionTitle, !title && styles.placeholder]}>
          {title || placeholder}
          {titleEditable && <Text>{"\u00a0\u00a0"}<Pencil size={18} strokeWidth={1.5} color={colors.muted} /></Text>}
        </Text>
      </TouchableOpacity>
    )
  ) : <View style={styles.titleRow}>
      <View style={styles.titleField}>
        <NotebookTextInput ref={titleRef} editable={titleEditable} surface="canvas" disableFullscreenUI accessibilityLabel={routine ? "Routine title" : "Workout title"} placeholder={placeholder} value={title} onChangeText={value => { setTitleSelection(undefined); onTitleChange(value); }} style={[styles.sessionTitle, styles.titleInput]} multiline selection={titleSelection} onTouchStart={() => setTitleSelection(undefined)} onBlur={() => setTitleSelection(undefined)} onSelectionChange={({ nativeEvent: { selection } }) => { if (titleSelection && selection.start === titleSelection.start && selection.end === titleSelection.end) setTitleSelection(undefined); }} />
      </View>
      <TouchableOpacity disabled={!titleEditable} accessibilityRole="button" accessibilityLabel={routine ? "Edit routine title" : "Edit workout title"} style={styles.pencil} onPress={() => { titleRef.current?.focus(); setTitleSelection({ start: 0, end: title.length }); }}><Pencil size={18} strokeWidth={1.5} color={colors.muted} /></TouchableOpacity>
    </View>;
  const meta = <View style={styles.sessionMeta}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Change training phase in Profile" onPress={onChangePhase} style={styles.phase}><Text style={styles.muted}>{trainingPhase}</Text></TouchableOpacity>
      {plannedSummary ? <Text style={styles.muted} accessibilityLabel={versionF2 ? plannedSummary : `Planned: ${plannedSummary} weighted volume`}>{"\u00b7 "}{plannedSummary}</Text> : null}
    </View>;
  if (routine) return <View style={styles.session}>
    {titleRow}
    <Text style={styles.muted}>{plannedSummary}</Text>
  </View>;
  // Keep the full width for the title and pencil, even as the timer grows.
  return <View style={versionF2 ? { paddingTop: 4 } : styles.session}>
    <View style={styles.topRow}>{date}{timer}</View>
    {titleRow}
    {meta}
  </View>;
}
const createStyles = (colors: NotebookColors) => notebookScreenSheet({
  session: { paddingTop: 8, marginBottom: 8, gap: 12 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  dateButton: { minHeight: 44, justifyContent: "center", flexShrink: 1 },
  timerButton: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.surface, borderRadius: 4, paddingHorizontal: 12 },
  muted: { color: colors.muted, fontSize: 14 },
  timer: { color: colors.ink, fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] },
  sessionTitle: { color: colors.ink, fontSize: 26, lineHeight: 32, fontFamily: notebookHeadingFont(colors), fontWeight: "600", padding: 0, minHeight: 44, borderWidth: 0, borderRadius: 0 },
  titleField: { flex: 1, minWidth: 40 },
  titleTarget: { minHeight: 48, justifyContent: "center" },
  placeholder: { color: colors.muted },
  // The editable control and a separate Text can wrap at different widths on Android.
  titleInput: { textAlignVertical: "top", width: "100%" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  pencil: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  sessionMeta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8 },
  phase: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
});
