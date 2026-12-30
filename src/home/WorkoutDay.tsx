import React, { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { notebookSheet, useNotebook, useNotebookStyles } from "../ui/notebook/Notebook";
import type { NotebookColors } from "../ui/notebook/tokens";
import { formatEffort, type EffortScale } from "../workouts/effortScale";
import type { WorkoutSummary } from "../workouts/homeInsights";
import { workoutDurationLabel } from "../workouts/workoutDetails";
import { cardioText, historyMetrics, setLabel, weightText, type HistoryUnits } from "./workoutHistory";

type Props = {
  workouts: WorkoutSummary[];
  units: HistoryUnits;
  effort: EffortScale;
  onEdit: (workout: WorkoutSummary) => void;
};

export function WorkoutDay({ workouts, units, effort, onEdit }: Props) {
  const styles = useNotebookStyles(createStyles);
  const { colors } = useNotebook();
  const [selection, select] = useState<string | null | undefined>();
  const expanded = selection === undefined && workouts.length === 1 ? workouts[0].id : selection;
  const current = workouts.find(workout => workout.id === expanded);
  return <>
    {workouts.length > 1 && <Text style={styles.total}>{[`${workouts.length} workouts`, historyMetrics(workouts, units, "day")].filter(Boolean).join(" · ")}</Text>}
    {workouts.map(workout => {
      const open = current === workout;
      const time = workout.date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const metrics = historyMetrics([workout], units);
      const details = [time, workoutDurationLabel(workout.durationMin), workout.trainingPhase].filter(Boolean).join(" · ");
      return <View key={workout.id} style={styles.session}>
        <View style={styles.heading}>
          <Text style={styles.title}>{workout.title}</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Edit details for ${workout.title}`}
            onPress={() => onEdit(workout)} style={styles.edit}><Text style={styles.link}>Edit details</Text></TouchableOpacity>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: open }}
          accessibilityLabel={[metrics, details].filter(Boolean).join(", ")}
          accessibilityHint={open ? "Hide exercises" : "Show exercises below the session list"}
          onPress={() => select(open ? null : workout.id)} style={styles.summary}>
          <View style={styles.lines}>
            {!!metrics && <Text style={styles.body}>{metrics}</Text>}
            <Text style={styles.muted}>{details}</Text>
          </View>
          <Ionicons accessible={false} name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
        </TouchableOpacity>
      </View>;
    })}
    {current && <View style={styles.details}>
      {workouts.length > 1 && <Text accessibilityRole="header" style={styles.name}>{current.title}</Text>}
      {current.exercises.map((exercise, index) => {
        const cardio = exercise.mode === "cardio";
        return <View key={index} style={styles.exercise}>
          <Text style={styles.name}>{exercise.name}</Text>
          {cardio && !!exercise.zone && <Text style={styles.muted}>Zone {exercise.zone}</Text>}
          {!cardio && !!exercise.tempo && <Text style={styles.muted}>Tempo {exercise.tempo}</Text>}
          {!!exercise.notes && <Text style={styles.muted}>{exercise.notes}</Text>}
          {exercise.sets.map((set, i) => {
            const result = cardio
              ? [cardioText(set, units.distance), set.zone && `Zone ${set.zone}`].filter(Boolean).join(" · ")
              : [set.weightKg != null && weightText(set.weightKg, units.weight), set.reps && `${set.reps} ${set.reps === "1" ? "rep" : "reps"}`].filter(Boolean).join(" × ") + formatEffort(set.rpe, effort);
            return <View key={i} style={styles.set}>
              <Text style={styles.muted}>{setLabel(set.setType, i)}</Text>
              <Text style={styles.body}>{result || "Not recorded"}</Text>
            </View>;
          })}
        </View>;
      })}
    </View>}
  </>;
}

const createStyles = (colors: NotebookColors) => notebookSheet({
  total: { color: colors.ink, fontSize: 16, marginBottom: 12 },
  session: { borderTopWidth: 1, borderColor: colors.rule, paddingTop: 4, paddingBottom: 12 },
  heading: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1, color: colors.ink, fontSize: 18, fontWeight: "600" },
  edit: { justifyContent: "center", minHeight: 44, maxWidth: "48%" },
  link: { color: colors.accent, fontSize: 16, fontWeight: "600" },
  summary: { flexDirection: "row", alignItems: "center", minHeight: 48, gap: 8 },
  lines: { flex: 1, gap: 4 },
  body: { color: colors.ink, fontSize: 15, fontVariant: ["tabular-nums"] },
  muted: { color: colors.muted, fontSize: 14 },
  details: { borderTopWidth: 1, borderColor: colors.rule, gap: 16, paddingTop: 16 },
  exercise: { gap: 5 },
  name: { color: colors.ink, fontSize: 16, fontWeight: "600" },
  set: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", columnGap: 10 },
});
