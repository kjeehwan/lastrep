import React from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { BedDouble } from "lucide-react-native";
import { useNotebook } from "../../ui/notebook/Notebook";
import { NotebookInfoButton } from "../../ui/notebook/NotebookInfoButton";
import { notebookFonts } from "../../ui/notebook/tokens";
import { parseSleepDate, shiftSleepDate, sleepDurationMinutes, sleepDurationText, sleepEntryAsleepHours, type SleepDay, type CountedSleepEntry, type weeklySleepSummary } from "../sleepSessionModel";

export function NightSummary({ row, target, ready, failed, onHelp }: {
  row?: SleepDay; target: number; ready: boolean; failed: boolean; onHelp: () => void;
}) {
  const { colors } = useNotebook();
  const { fontScale } = useWindowDimensions();
  const minutes = row && sleepDurationMinutes(row.hours);
  const delta = Math.round(((row?.hours ?? target) - target) * 60);
  const small = { fontFamily: notebookFonts.body, fontSize: 15, color: colors.muted };
  const size = fontScale >= 1.4 ? 34 : 48;
  const unit = { ...small, fontSize: 20 };
  return <View>
    <Text accessibilityLabel={ready ? sleepDurationText(row?.hours ?? null) : undefined}
      style={{ fontFamily: notebookFonts.semibold, fontSize: row ? size : 28, lineHeight: size + 10, color: colors.ink }}>
      {!ready ? failed ? "History unavailable" : "Loading sleep…" : minutes == null ? "Not recorded" :
        <>{Math.floor(minutes / 60)}<Text style={unit}> h </Text>{String(minutes % 60).padStart(2, "0")}<Text style={unit}> min</Text></>}
    </Text>
    <Text style={{ ...small, color: row ? colors.accent : colors.muted, fontFamily: notebookFonts.semibold }}>
      {row ? delta === 0 ? "Target reached" : `${Math.abs(delta)} min ${delta < 0 ? "below" : "above"} target` : ready ? "Record sleep or sync health data." : " "}
    </Text>
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: 44 }}>
      {row && <>
        <Text style={{ ...small, flexShrink: 1 }}>{row.mayIncludeAwakeTime ? "May include awake time" : "Time asleep"}</Text>
        <NotebookInfoButton label="About sleep totals" onPress={onHelp} />
      </>}
    </View>
  </View>;
}

export function WeekCard({ selected, week, ready }: {
  selected: string; week: ReturnType<typeof weeklySleepSummary>; ready: boolean;
}) {
  const { colors } = useNotebook();
  const { fontScale } = useWindowDimensions();
  const start = parseSleepDate(shiftSleepDate(selected, -6)), end = parseSleepDate(selected);
  const date = (day: Date) => day.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const label = { color: colors.muted, fontFamily: notebookFonts.body, fontSize: 14 };
  const value = { color: colors.ink, fontFamily: notebookFonts.semibold, fontSize: 17 };
  return <View style={{ padding: 16, borderRadius: 14, backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: 1, gap: 10 }}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
      <Text accessibilityRole="header" style={value}>Weekly sleep</Text>
      <Text style={label}>{date(start)} – {start.getMonth() === end.getMonth() ? end.getDate() : date(end)}</Text>
    </View>
    <View style={{ flexDirection: fontScale >= 1.4 ? "column" : "row", gap: 10 }}>
      <View style={{ flexGrow: 1 }}><Text style={value}>{ready && week.average != null ? sleepDurationText(week.average) : "—"}</Text><Text style={label}>Average</Text></View>
      <View style={{ flexGrow: 1 }}><Text style={value}>{ready ? `${week.count} of 7` : "—"}</Text><Text style={label}>Days recorded</Text></View>
    </View>
    {ready && week.count > 0 && <Text style={label}>{week.met} of {week.count} recorded {week.count === 1 ? "day" : "days"} met your target.</Text>}
  </View>;
}

export function EntrySummary({ entry, time }: { entry: CountedSleepEntry; time: string }) {
  const { colors } = useNotebook();
  const { fontScale } = useWindowDimensions();
  const asleep = sleepEntryAsleepHours(entry);
  const strong = { color: colors.ink, fontFamily: notebookFonts.semibold, fontSize: 16 };
  const source = entry.source === "manual" ? "Manual entry" : entry.origin?.includes("shealth") ? "Samsung Health" : "Health Connect";
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
    <BedDouble color={colors.muted} size={21} />
    <View style={{ flex: 1, gap: 4 }}>
      <View style={{ flexDirection: fontScale >= 1.4 ? "column" : "row", justifyContent: "space-between", gap: 6 }}>
        <Text style={{ ...strong, flexShrink: 1 }}>{source}</Text>
        <Text style={strong}>{sleepDurationText(asleep ?? entry.hours)}{asleep != null ? " asleep" : ""}</Text>
      </View>
      <Text style={{ fontFamily: notebookFonts.body, fontSize: 14, color: colors.muted }}>{time}{entry.needsReview ? " · Needs review" : ""}</Text>
    </View>
  </View>;
}
