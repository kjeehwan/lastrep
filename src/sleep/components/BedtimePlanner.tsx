import React, { useEffect, useRef, useState } from "react";
import { AppState, Keyboard, Linking, Pressable, Switch, Text, View, useWindowDimensions } from "react-native";
import { useNotebook } from "../../ui/notebook/Notebook";
import { NotebookTextInput } from "../../ui/notebook/NotebookTextInput";
import { notebookFonts } from "../../ui/notebook/tokens";
import { completeTime, timeDraft } from "../sleepInput";
import { sleepDurationText } from "../sleepSessionModel";
import { bedtimeTimeline, windDownOptions, type WindDownLead } from "../bedtimePlan";
import { allowBedtimeNotifications, bedtimeReminder, type ReminderState } from "../bedtimeReminder";
import { SleepButton, SleepSheet } from "./SleepSheet";
import { restAlertsNative } from "../../workouts/workoutLog/restAlertsNative";

export function BedtimePlanner({ uid, target, onClose }: { uid: string; target: number; onClose: () => void }) {
  const { colors } = useNotebook();
  const { fontScale } = useWindowDimensions();
  const [wake, setWake] = useState("");
  const [lead, setLead] = useState<WindDownLead>(30);
  const [enabled, setEnabled] = useState(false);
  const [saved, setSaved] = useState<ReminderState | null>(null);
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const busy = useRef(false);
  const wakeTime = completeTime(wake);
  const timeline = bedtimeTimeline(wakeTime, target, enabled ? lead : 30);
  const text = { fontFamily: notebookFonts.body, fontSize: 16, color: colors.ink };
  const muted = { ...text, color: colors.muted, fontSize: 15 };
  const bold = { ...text, fontFamily: notebookFonts.semibold };

  useEffect(() => {
    if (!bedtimeReminder) return;
    let active = true;
    bedtimeReminder.read(uid).then(state => {
      if (!active) return;
      setSaved(state);
      setWake(state.wake);
      setLead(state.lead);
      setEnabled(state.enabled);
      setBlocked(state.enabled && !state.allowed);
    }).catch(() => { if (active) setError("Could not load the reminder."); });
    const subscription = AppState.addEventListener("change", state => {
      if (state !== "active") return;
      void bedtimeReminder?.read(uid).then(current => {
        if (!active) return;
        setSaved(previous => previous && { ...previous, exact: current.exact, allowed: current.allowed });
        if (current.allowed) setBlocked(false);
        else if (current.enabled) setBlocked(true);
      }).catch(() => undefined);
    });
    return () => { active = false; subscription.remove(); };
  }, [uid, retry]);

  const wakeChanged = enabled && saved?.enabled && wakeTime !== saved.wake;
  const update = async (change: "enable" | "disable" | "interval" | "wake", nextLead = lead) => {
    if (busy.current || !bedtimeReminder || !saved) return;
    const nextEnabled = change === "wake" ? saved.enabled : change !== "disable";
    // Interval changes and turning off must never commit a draft wake time.
    const nextWake = change === "enable" || change === "wake" ? wakeTime : saved.wake;
    if ((nextEnabled || change === "wake") && !bedtimeTimeline(nextWake, target, nextLead)) {
      setError("Enter a wake time in 24-hour format.");
      return;
    }
    busy.current = true;
    setSaving(true);
    setEnabled(nextEnabled);
    setLead(nextLead);
    setError("");
    Keyboard.dismiss();
    try {
      if (nextEnabled && !await allowBedtimeNotifications()) {
        setEnabled(saved.enabled);
        setLead(saved.lead);
        setBlocked(true);
        return;
      }
      await bedtimeReminder.save(uid, nextWake, Math.round(target * 60), nextLead, nextEnabled);
      setSaved({ ...saved, wake: nextWake, enabled: nextEnabled, lead: nextLead, allowed: nextEnabled || saved.allowed });
      setBlocked(false);
      if (change === "wake") onClose();
    } catch {
      const state = await bedtimeReminder.read(uid).catch(() => null);
      const current = state ?? saved;
      setEnabled(current.enabled);
      setLead(current.lead);
      setSaved(current);
      if (nextEnabled && state && !state.allowed) setBlocked(true);
      else setError("Could not save your reminder. Try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  return <SleepSheet title="Plan bedtime" compact onClose={() => { if (!busy.current) onClose(); }}
    footer={<SleepButton primary label={wakeChanged ? "Save changes" : "Done"} disabled={saving || (!!wakeChanged && !timeline)}
      onPress={() => saved && wakeTime !== saved.wake && timeline ? void update("wake") : onClose()} />}>
    <Text nativeID="planner-wake" style={bold}>Wake time</Text>
    <NotebookTextInput accessibilityLabelledBy="planner-wake" accessibilityLabel="Wake time in 24-hour HH:MM format" value={wake}
      onChangeText={value => {
        setWake(timeDraft(value));
        if (saved) setError("");
      }} editable={!saving && (!bedtimeReminder || !!saved || !!error)} keyboardType="number-pad"
      onBlur={() => setWake(completeTime)} placeholder={wake ? undefined : "e.g. 07:00"} selectTextOnFocus disableFullscreenUI
      style={{ ...text, minHeight: 48, padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 8 }} />
    {timeline ? <View accessibilityLiveRegion="polite" style={{ gap: 8, paddingVertical: 4 }}>
      <Text style={muted}>Based on your <Text style={bold}>{sleepDurationText(target).replace(/ 00 min$/, "")} sleep target</Text></Text>
      {timeline.map((row, i) => <View key={row.label} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ ...bold, fontSize: 20, fontVariant: ["tabular-nums"], color: i === 1 ? colors.accent : colors.ink }}>{row.time}</Text>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: i === 1 ? colors.accent : colors.border }} />
        <Text style={{ ...(i === 1 ? bold : text), flexShrink: 1 }}>{row.label}
          {row.day > timeline[i - 1]?.day && <Text style={muted}> · next day</Text>}
        </Text>
      </View>)}
    </View> : <Text style={muted}>{wake.length === 5 ? "Use a time from 00:00 to 23:59." : "Enter a 24-hour wake time to see your plan."}</Text>}
    {saved && <>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 48, borderTopWidth: 1, borderColor: colors.rule, gap: 8 }}>
        <Text style={{ ...bold, flex: 1 }}>Daily wind-down reminder</Text>
        <Switch accessibilityLabel="Daily wind-down reminder" value={enabled} disabled={saving}
          trackColor={{ true: colors.accent, false: colors.border }} thumbColor={enabled ? colors.onPrimary : colors.surface}
          onValueChange={value => void update(value ? "enable" : "disable")} />
      </View>
      {enabled && <>
        <Text style={muted}>Minutes before bedtime</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {windDownOptions.map(minutes => <Pressable key={minutes} accessibilityRole="button"
            accessibilityLabel={`${minutes} minutes before bedtime`} accessibilityState={{ selected: lead === minutes }}
            disabled={saving} onPress={() => { if (minutes !== lead) void update("interval", minutes); }}
            style={{ flexGrow: 1, flexBasis: fontScale >= 1.5 ? "44%" : 44, minHeight: 44, alignItems: "center", justifyContent: "center",
              backgroundColor: minutes === lead ? colors.primary : colors.subtle, borderRadius: 8 }}>
            <Text style={{ ...bold, color: minutes === lead ? colors.onPrimary : colors.ink }}>{minutes}</Text>
          </Pressable>)}
        </View>
        {!blocked && (wakeChanged ? <Text style={muted}>Reminder still uses {saved.wake} until you save.</Text>
          : saved.exact ? <Text style={muted}>On this device only.</Text>
          : <View>
            <Text style={muted}>Android may delay this reminder.</Text>
            {saved.exact === false && restAlertsNative && <Pressable accessibilityRole="button"
              onPress={() => void restAlertsNative?.openExactSettings().catch(() => setError("Open Alarms & reminders in Android settings."))}
              style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ ...bold, color: colors.accent }}>Allow precise timing</Text>
            </Pressable>}
          </View>)}
      </>}
      {blocked && <>
        <Text accessibilityRole="alert" style={muted}>Notifications are blocked. Allow bedtime reminders in Android settings.</Text>
        <SleepButton label="Open settings" onPress={() => void Linking.openSettings().catch(() => setError("Open Android settings for Lastrep."))} />
      </>}
    </>}
    {error ? <Text accessibilityRole="alert" style={{ ...text, color: colors.danger }}>{error}</Text> : null}
    {error && !saved && <SleepButton label="Retry" onPress={() => { setError(""); setRetry(value => value + 1); }} />}
  </SleepSheet>;
}
