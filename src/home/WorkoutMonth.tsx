import React, { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { notebookSheet, useNotebook, useNotebookStyles } from "../ui/notebook/Notebook";
import type { NotebookColors } from "../ui/notebook/tokens";
import { toDateKey } from "../workouts/homeInsights";
import type { groupHistory } from "./workoutHistory";

type Props = {
  month: Date;
  weeks: Date[][];
  selected: string;
  onJump: () => void;
  onMonth: (month: Date) => void;
  onSelect: (date: Date) => void;
  history?: { days?: ReturnType<typeof groupHistory>; complete: boolean };
};

export function WorkoutMonth({ month, weeks, selected, onJump, onMonth, onSelect, history }: Props) {
  const { colors } = useNotebook();
  const styles = useNotebookStyles(createStyles);
  const today = toDateKey(new Date());
  const heading = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const arrow = (offset: number) => {
    const target = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    const disabled = !history && target > new Date();
    return <TouchableOpacity accessibilityRole="button" accessibilityLabel={offset < 0 ? "Previous month" : "Next month"}
      disabled={disabled} style={[styles.button, disabled && styles.disabled]} onPress={() => onMonth(target)}>
      <Ionicons name={offset < 0 ? "chevron-back" : "chevron-forward"} size={20} color={colors.ink} />
    </TouchableOpacity>;
  };
  return <>
    <View style={styles.monthRow}>
      {arrow(-1)}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${heading}, choose month and year`} onPress={onJump} style={styles.jump}>
        <Text style={styles.month}>{heading}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.accent} />
      </TouchableOpacity>
      {arrow(1)}
    </View>
    <View style={styles.row}>
      {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <Text key={index} style={styles.weekday}>{day}</Text>)}
    </View>
    {weeks.map(week => <View key={toDateKey(week[0])} style={styles.row}>
      {week.map(date => {
        const key = toDateKey(date);
        const active = key === selected;
        const outside = date.getMonth() !== month.getMonth();
        const disabled = !history && key > today;
        const count = history?.days?.get(key)?.length ?? 0;
        const label = [date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }),
          key === today && "today", history && (history.complete ? `${count} ${count === 1 ? "workout" : "workouts"}` : "History incomplete")].filter(Boolean).join(", ");
        return <TouchableOpacity key={key} accessibilityRole="button" accessibilityLabel={label}
          accessibilityState={{ selected: active, disabled }} disabled={disabled} onPress={() => onSelect(date)}
          style={[styles.day, disabled && styles.disabled]}>
          <View style={[styles.tile, key === today && styles.today, active && styles.selected]}>
            <Text style={[styles.number, outside && styles.outside, active && styles.active]}>{date.getDate()}</Text>
            {history && <View style={[styles.dot, active && styles.activeDot, !count && styles.hidden]} />}
          </View>
        </TouchableOpacity>;
      })}
    </View>)}
  </>;
}

/** Browsing years stays local until a month is chosen. */
export function MonthJump({ month, onMonth, pastOnly }: Pick<Props, "month" | "onMonth"> & { pastOnly?: boolean }) {
  const { colors } = useNotebook();
  const styles = useNotebookStyles(createStyles);
  const [year, setYear] = useState(month.getFullYear());
  const now = new Date();
  // Anchor the most recent six-year page at this year, even for older records.
  const [last, setLast] = useState(() => now.getFullYear() + 6 * Math.ceil((year - now.getFullYear()) / 6));
  const page = (offset: number) => {
    const disabled = offset > 0 && pastOnly && last >= now.getFullYear();
    return <TouchableOpacity accessibilityRole="button" accessibilityLabel={offset < 0 ? "Previous six years" : "Next six years"}
      disabled={disabled} style={[styles.button, disabled && styles.disabled]} onPress={() => {
        setLast(last + offset);
        setYear(year + offset);
      }}>
      <Ionicons name={offset < 0 ? "chevron-back" : "chevron-forward"} size={20} color={colors.ink} />
    </TouchableOpacity>;
  };
  return <>
    <View style={styles.monthRow}>
      {page(-6)}
      <Text accessibilityLiveRegion="polite" style={styles.range}>{last - 5} – {last}</Text>
      {page(6)}
    </View>
    {[0, 3].map(start => <View key={start} style={styles.row}>
      {[0, 1, 2].map(index => {
        const value = last - 5 + start + index;
        const active = value === year;
        return <TouchableOpacity key={value} accessibilityRole="button" accessibilityState={{ selected: active }}
          style={[styles.choice, active && styles.selected]} onPress={() => setYear(value)}>
          <Text style={[styles.number, active && styles.active]}>{value}</Text>
        </TouchableOpacity>;
      })}
    </View>)}
    <Text style={styles.prompt} accessibilityLiveRegion="polite">Choose a month in {year}</Text>
    {[0, 3, 6, 9].map(start => <View key={start} style={styles.row}>
      {[0, 1, 2].map(index => {
        const date = new Date(year, start + index, 1);
        const active = year === month.getFullYear() && date.getMonth() === month.getMonth();
        const disabled = !!pastOnly && date > now;
        return <TouchableOpacity key={index} accessibilityRole="button" disabled={disabled}
          accessibilityLabel={date.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          accessibilityState={{ selected: active, disabled }} onPress={() => onMonth(date)}
          style={[styles.choice, active && styles.today, disabled && styles.disabled]}>
          <Text style={styles.number}>{date.toLocaleDateString(undefined, { month: "short" })}</Text>
        </TouchableOpacity>;
      })}
    </View>)}
  </>;
}

const createStyles = (colors: NotebookColors) => notebookSheet({
  row: { flexDirection: "row" },
  monthRow: { flexDirection: "row", alignItems: "center", marginVertical: 8 },
  button: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  jump: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 48, gap: 6 },
  month: { flexShrink: 1, textAlign: "center", color: colors.ink, fontSize: 18, fontWeight: "600" },
  range: { flex: 1, textAlign: "center", color: colors.ink, fontSize: 18, fontWeight: "600" },
  choice: { flex: 1, minHeight: 48, margin: 2, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: "transparent" },
  prompt: { color: colors.muted, fontSize: 15, marginTop: 16, paddingTop: 16, marginBottom: 8, borderTopWidth: 1, borderColor: colors.rule },
  weekday: { flex: 1, textAlign: "center", color: colors.muted, fontSize: 13, marginBottom: 6 },
  day: { flex: 1, minHeight: 48, padding: 2 },
  tile: { flex: 1, justifyContent: "center", alignItems: "center", borderRadius: 10, borderWidth: 1, borderColor: "transparent" },
  today: { borderColor: colors.accent },
  selected: { backgroundColor: colors.primary },
  number: { color: colors.ink, fontWeight: "600", fontSize: 16, fontVariant: ["tabular-nums"] },
  outside: { color: colors.muted, fontFamily: "NotebookSans" },
  active: { color: colors.onPrimary },
  disabled: { opacity: 0.35 },
  dot: { marginTop: 2, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accent },
  activeDot: { backgroundColor: colors.onPrimary },
  hidden: { opacity: 0 },
});
