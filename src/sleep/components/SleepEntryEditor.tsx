import { AppGuideTip } from "../../onboarding/live/AppGuide";
import { NotebookTextInput } from "../../ui/notebook/NotebookTextInput";
import React, { useState } from "react";
import { Keyboard, Pressable, Text, View, useWindowDimensions } from "react-native";
import { ChevronDown } from "lucide-react-native";
import { collection, doc } from "firebase/firestore";
import { db } from "../../config/firebaseConfig";
import { useNotebook } from "../../ui/notebook/Notebook";
import { notebookFonts } from "../../ui/notebook/tokens";
import { useOfflineStatus } from "../../hooks/useOfflineStatus";
import { executeSleepCommand } from "../sleepJournal";
import { emptySleepEntry, parseSleepDate, shiftSleepDate, sleepDateKey, sleepDurationText, sleepTimeMinutes, timedSleepEntry, validateSleepHours, SleepOverlapError, type SleepEntry } from "../sleepSessionModel";
import { SleepSheet, SleepButton, SleepSaveActions } from "./SleepSheet";
import { SleepCalendar } from "./SleepCalendar";
import { completeTime, timeDraft } from "../sleepInput";
import { SleepDial } from "./SleepDial";

export const sleepDisplayDate = (key: string) => parseSleepDate(key).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
const timeText = (ms: number) => { const date = new Date(ms); return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`; };
export function SleepEntryEditor({ uid, selected: initialSelected, entry: initialEntry, onClose, onSaved }: { uid: string; selected: string; entry: SleepEntry | null; onClose: () => void; onSaved: (date: string) => void }) {
  const [entry] = useState(initialEntry);
  // A background refresh may select a newer recorded day; the open draft keeps its own date.
  const [selected] = useState(initialSelected);
  const { colors } = useNotebook();
  const { fontScale } = useWindowDimensions();
  const { isOffline } = useOfflineStatus();
  const [mode, setMode] = useState<"times" | "duration">(entry && entry.startMs == null ? "duration" : "times");
  const [bedtime, setBedtime] = useState(entry?.startMs != null ? timeText(entry.startMs) : "");
  const [wakeTime, setWakeTime] = useState(entry?.endMs != null ? timeText(entry.endMs) : "");
  const [bedDate, setBedDate] = useState(entry?.startMs != null ? sleepDateKey(new Date(entry.startMs)) : shiftSleepDate(selected, -1));
  const [wakeDate, setWakeDate] = useState(entry?.endMs != null ? sleepDateKey(new Date(entry.endMs)) : selected);
  const [datesExplicit, setDatesExplicit] = useState(!!entry);
  const [duration, setDuration] = useState(entry ? String(entry.hours) : "");
  const [dateField, setDateField] = useState<"bed" | "wake" | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [conflicts, setConflicts] = useState<SleepEntry[] | null>(null);
  const [candidateId] = useState(() => doc(collection(db, "_ids")).id);
  const text = { color: colors.ink, fontFamily: notebookFonts.body, fontSize: 16 };
  const close = () => { if (saving) return; if (dateField) setDateField(null); else if (conflicts) setConflicts(null); else onClose(); };
  const bedValue = completeTime(bedtime);
  const wakeValue = completeTime(wakeTime);
  const changeTime = (field: "bedtime" | "wakeTime", value: string) => {
    if (field === "bedtime") setBedtime(value); else setWakeTime(value);
    if (!datesExplicit) {
      const start = sleepTimeMinutes(completeTime(field === "bedtime" ? value : bedtime)), end = sleepTimeMinutes(completeTime(field === "wakeTime" ? value : wakeTime));
      setBedDate(shiftSleepDate(wakeDate, start != null && end != null && start < end ? 0 : -1));
    }
    setError("");
  };
  let previewHours: number | null = null;
  try {
    previewHours = mode === "times" ? timedSleepEntry(bedDate, bedValue, wakeDate, wakeValue).hours : validateSleepHours(duration);
  } catch { /* Incomplete drafts show guidance until submission. */ }
  const save = async (replace: SleepEntry[] = []) => {
    if (saving) return;
    if (isOffline) { setError("You're offline. Your entry is kept; reconnect before saving."); return; }
    if (mode === "times") {
      if (sleepTimeMinutes(bedValue) == null) return setError("Enter a bedtime, for example 23:00.");
      if (sleepTimeMinutes(wakeValue) == null) return setError("Enter a wake time, for example 07:00.");
    }
    let candidate: SleepEntry;
    try {
      const now = new Date();
      const interval = mode === "times" ? timedSleepEntry(bedDate, bedValue, wakeDate, wakeValue, now) : null;
      const date = interval?.dateKey ?? selected;
      if (date > sleepDateKey(now)) throw Error("Sleep date cannot be in the future.");
      candidate = { ...emptySleepEntry(candidateId, date, interval?.hours ?? validateSleepHours(duration), now), ...(interval ?? {}), kind: interval ? "session" : "duration" };
    } catch (err) { setError((err as Error).message); return; }
    setSaving(true); setError("");
    try {
      await executeSleepCommand(uid, { kind: "manual", candidate, expected: entry, replacements: replace });
      Keyboard.dismiss(); onSaved(candidate.dateKey);
    } catch (err) {
      if (err instanceof SleepOverlapError) setConflicts(err.conflicts);
      else setError((err as Error).message || "Could not save. Your entry is kept. Try again.");
    } finally { setSaving(false); }
  };
  const footer = dateField ? <SleepButton label="Back to entry" onPress={() => setDateField(null)} /> : conflicts ? <><SleepButton label={saving ? "Saving..." : "Replace listed entries"} primary disabled={saving} onPress={() => void save(conflicts)} /><SleepButton label="Back to edit" disabled={saving} onPress={() => setConflicts(null)} /></> : <SleepSaveActions label="Save session" saving={saving} onSave={() => void save()} onCancel={onClose} />;
  return <SleepSheet compact={!dateField && !conflicts && mode === "times"} title={dateField ? `${dateField === "bed" ? "Bedtime" : "Wake"} date` : conflicts ? "Review overlapping sleep" : entry ? "Edit sleep session" : "Record sleep"} onClose={close} footer={<>
    {error && !dateField ? <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ ...text, color: colors.danger }}>{error}</Text> : null}
    {footer}
  </>}>
    <AppGuideTip inDialog topic="sleep" id="sleep-editor-real" title="Set the actual sleep times">Drag the bedtime and wake markers, or type your sleep times. Check the dates, then tap Save session.</AppGuideTip>
    {dateField ? <SleepCalendar selected={dateField === "bed" ? bedDate : wakeDate} onSelect={(date) => { if (dateField === "bed") setBedDate(date); else setWakeDate(date); setDatesExplicit(true); setError(""); setDateField(null); setError(""); }} /> : conflicts ? <>
      <Text style={text}>These entries may describe the same sleep. Replacing excludes only the entries listed below from Lastrep totals. The original health-service records are unchanged.</Text>
      {conflicts.map((row) => <View key={row.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.rule, paddingVertical: 12, gap: 4 }}><Text style={text}>{sleepDisplayDate(row.dateKey)} - {sleepDurationText(row.hours)}</Text><Text style={{ ...text, color: colors.muted }}>{row.source === "health" ? "Health Connect" : "Manual entry"}{row.startMs == null ? ", times unavailable" : `, ${timeText(row.startMs)} - ${timeText(row.endMs!)}`}</Text></View>)}
    </> : <>
      <Text style={{ ...text, color: colors.muted }}>Night ending {sleepDisplayDate(mode === "times" ? wakeDate : selected)}</Text>
      <View style={{ flexDirection: fontScale >= 1.5 ? "column" : "row", gap: 8 }}>
        {(["times", "duration"] as const).map((value) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: mode === value }} onPress={() => {
          if (value === "duration" && mode === "times") { try { setDuration(String(timedSleepEntry(bedDate, bedValue, wakeDate, wakeValue).hours)); } catch { /* Preserve duration draft until both times are valid. */ } }
          setMode(value); setError("");
        }} style={{ flex: fontScale >= 1.5 ? undefined : 1, minHeight: 48, padding: 12, alignItems: "center", justifyContent: "center", backgroundColor: mode === value ? colors.primary : colors.surface, borderWidth: 1, borderColor: mode === value ? colors.primary : colors.border, borderRadius: 6 }}><Text style={{ ...text, color: mode === value ? colors.onPrimary : colors.ink, textAlign: "center" }}>{value === "times" ? "Sleep times" : "Duration only"}</Text></Pressable>)}
      </View>
      {mode === "times" ? <>
        <View style={{ flexDirection: fontScale >= 1.5 ? "column" : "row", gap: 20 }}>
          {(["bedtime", "wakeTime"] as const).map((field) => {
            const isBed = field === "bedtime";
            const label = isBed ? "Bedtime" : "Wake time";
            const value = isBed ? bedtime : wakeTime;
            const example = isBed ? "e.g. 23:00" : "e.g. 07:00";
            const date = sleepDisplayDate(isBed ? bedDate : wakeDate);
            return <View key={field} style={{ flex: 1, gap: 8 }}>
              <Text nativeID={`sleep-${field}`} style={{ ...text, fontFamily: notebookFonts.semibold }}>{label}</Text>
              <NotebookTextInput accessibilityLabelledBy={`sleep-${field}`} accessibilityLabel={`${label} in 24-hour HH:MM format`}
                value={value} onChangeText={raw => changeTime(field, timeDraft(raw))}
                onBlur={() => (isBed ? setBedtime : setWakeTime)(completeTime)}
                keyboardType="number-pad" selectTextOnFocus disableFullscreenUI
                placeholder={value ? undefined : example} placeholderTextColor={colors.muted}
                style={{ ...text, borderWidth: 1, borderColor: colors.border, borderRadius: 6, padding: 12, minHeight: 48, backgroundColor: colors.surface }} />
              <Pressable accessibilityRole="button" accessibilityLabel={`Change ${isBed ? "bedtime" : "wake"} date, ${date}`}
                onPress={() => { Keyboard.dismiss(); setDateField(isBed ? "bed" : "wake"); }}
                style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={{ ...text, color: colors.accent, flexShrink: 1 }}>{date}</Text>
                <ChevronDown color={colors.accent} size={16} />
              </Pressable>
            </View>;
          })}
        </View>
        <View style={{ gap: 2 }}>
          <Text style={{ ...text, color: colors.muted }}>Drag B for bedtime and W for wake time.</Text>
          <SleepDial bedtime={bedValue} wakeTime={wakeValue} hours={previewHours} onChange={changeTime} />
        </View>
        {!error && <Text style={{ ...text, color: colors.muted }}>Use 24-hour times in your device’s time zone. The duration includes time awake.</Text>}
      </> : <View style={{ gap: 12 }}>
        <Text nativeID="sleep-duration" style={{ ...text, fontFamily: notebookFonts.semibold }}>Duration in hours</Text>
        <NotebookTextInput accessibilityLabelledBy="sleep-duration" accessibilityLabel="Sleep duration in hours" value={duration} onChangeText={(value) => { setDuration(value); setError(""); }} keyboardType="decimal-pad" selectTextOnFocus disableFullscreenUI placeholder={duration ? undefined : "e.g. 7.5"} placeholderTextColor={colors.muted} style={{ ...text, minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 6, padding: 12 }} />
        {entry && entry.startMs == null ? <Text style={{ ...text, color: colors.muted }}>This saved record has no bedtime or wake time. No times have been invented.</Text> : null}
      </View>}
      {mode === "duration" && <Text accessibilityLiveRegion="polite" style={{ ...text, fontFamily: notebookFonts.semibold, fontSize: 20 }}>
        {previewHours == null ? "Use decimal hours, for example 7.5 for 7 h 30 min." : sleepDurationText(previewHours)}
      </Text>}
      {entry?.source === "health" ? <Text style={{ ...text, color: colors.muted }}>Saving creates a manual correction in Lastrep. It does not edit Health Connect.</Text> : null}
    </>}
  </SleepSheet>;
}
