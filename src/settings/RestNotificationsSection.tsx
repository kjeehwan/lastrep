import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState } from "react-native";
import { Bell, BellRing, RefreshCw, Volume2 } from "lucide-react-native";
import { auth } from "../config/firebaseConfig";
import { useNotebook } from "../ui/notebook/Notebook";
import { NotebookInfoButton } from "../ui/notebook/NotebookInfoButton";
import { showAppAlert } from "../ui/appDialog";
import { notifyRestAlertSettingsChanged, restAlertsNative, type RestAlertsStatus } from "../workouts/workoutLog/restAlertsNative";
import { requestRestAlertPermissions } from "../workouts/workoutLog/useRestAlerts";
import { SettingsRow, SettingsSwitch, SettingsText } from "./SettingsNotebookControls";
import { restNotificationState, type PendingPreference, type RestPreference } from "./restNotificationState";

/** Opening Settings must never sync an empty timer list. */
export function RestNotificationsSection({ uid }: { uid: string | null }) {
  const { colors } = useNotebook();
  const [status, setStatus] = useState<RestAlertsStatus | "loading" | "failed">("loading");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingPreference | null>(null);
  const readId = useRef<symbol | null>(null);
  const saving = useRef(false);
  const alive = useRef(true);
  const current = useCallback(() => alive.current && !!uid && auth.currentUser?.uid === uid, [uid]);
  const refresh = useCallback(async () => {
    if (!current() || !restAlertsNative || saving.current) return;
    const id = Symbol();
    readId.current = id;
    setError(null);
    try {
      await restAlertsNative.setOwner(uid!);
      if (!current() || id !== readId.current) return;
      const next = await restAlertsNative.status();
      if (current() && id === readId.current) setStatus(next);
    } catch { if (current() && id === readId.current) setStatus("failed"); }
  }, [current, uid]);
  useEffect(() => {
    alive.current = true;
    void Promise.resolve().then(refresh);
    const subscription = AppState.addEventListener("change", state => { if (state === "active") void refresh(); });
    return () => { alive.current = false; readId.current = null; subscription.remove(); };
  }, [refresh]);
  const changeSetting = async (setting: RestPreference, enabled: boolean) => {
    const setter = setting === "alerts" ? restAlertsNative?.setAlertsEnabled : restAlertsNative?.setSoundEnabled;
    if (!current() || saving.current || !setter || typeof status === "string" ||
        (setting === "sound" && status.alertsEnabled === false)) return;
    readId.current = null;
    saving.current = true; setPending({ setting, value: enabled }); setError(null);
    try {
      await setter(uid!, enabled);
      if (!current()) return;
      notifyRestAlertSettingsChanged();
      const next = await restAlertsNative!.status().catch(() => "failed" as const);
      if (current()) setStatus(next);
    } catch { if (current()) setError("Couldn't save the alert setting. Try again."); }
    finally { saving.current = false; if (current()) setPending(null); }
  };
  const openSettings = async () => {
    try { await restAlertsNative?.openNotificationSettings(); }
    catch { if (current()) setError("Couldn't open Android notification settings."); }
  };
  const request = async () => {
    try { await requestRestAlertPermissions(true); await refresh(); }
    catch { if (current()) setError("Couldn't enable rest timer alerts. Try again."); }
  };
  if (!restAlertsNative || !uid) return null;
  const preferences = restNotificationState(status, pending, restAlertsNative);
  const toggle = (setting: RestPreference) => {
    const label = setting === "alerts" ? "Rest timer alerts" : "Rest timer sound";
    const value = preferences.state === "ready" ? preferences[setting] : undefined;
    if (value === undefined) return <ActivityIndicator style={{ width: 64, height: 48 }}
      color={colors.muted} accessibilityLabel={`Loading ${label.toLowerCase()}`} />;
    const disabled = setting === "sound" && preferences.state === "ready" && !preferences.alerts;
    return <SettingsSwitch label={label} value={value} dimmed={disabled}
      disabled={disabled || pending !== null} onValueChange={enabled => void changeSetting(setting, enabled)} />;
  };
  return <>
    {preferences.state === "failed" ? <SettingsRow divided icon={<RefreshCw size={20} strokeWidth={1.5} color={colors.ink} />}
      label="Try again" onPress={() => { setStatus("loading"); void refresh(); }}>
      <SettingsText live>Couldn&apos;t load rest timer alerts and sound.</SettingsText>
    </SettingsRow> : <>
      {restAlertsNative.setAlertsEnabled ? <SettingsRow divided icon={<BellRing size={20} strokeWidth={1.5} color={colors.ink} />} label="Rest timer alerts"
        labelAccessory={<NotebookInfoButton label="About rest timer alerts" onPress={() => showAppAlert("Rest timer alerts", "Off keeps the countdown running without sound, vibration or notifications.")} />}
        control={toggle("alerts")} /> : null}
      <SettingsRow divided icon={<Volume2 size={20} strokeWidth={1.5} color={colors.ink} />} label="Rest timer sound"
        labelAccessory={<NotebookInfoButton label="About rest timer sound" onPress={() => showAppAlert("Rest timer sound", "Off mutes only the gong. Uses media volume through headphones or the speaker.")} />}
        control={restAlertsNative.setSoundEnabled ? toggle("sound") : undefined} />
    </>}
    {preferences.state === "ready" && preferences.needsPermission ? <SettingsRow divided icon={<BellRing size={20} strokeWidth={1.5} color={colors.ink} />} label="Allow rest timer alerts" onPress={() => void request()}><SettingsText>Allow notifications and Alarms &amp; reminders.</SettingsText></SettingsRow> : null}
    <SettingsRow divided icon={<Bell size={20} strokeWidth={1.5} color={colors.ink} />} label="Android notification settings" onPress={() => void openSettings()} />
    {error ? <SettingsText live>{error}</SettingsText> : null}
  </>;
}
