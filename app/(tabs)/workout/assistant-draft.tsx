import { Redirect, useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { onAuthStateChanged } from "firebase/auth";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth } from "../../../src/config/firebaseConfig";
import { SettingsAction, SettingsText } from "../../../src/settings/SettingsNotebookControls";
import { SharingPlanPreview } from "../../../src/sharing/SharingPlanPreview";
import { showAppDialog } from "../../../src/ui/appDialog";
import { useNotebook } from "../../../src/ui/notebook/Notebook";
import { NotebookHeader } from "../../../src/ui/notebook/NotebookHeader";
import { notebookFonts } from "../../../src/ui/notebook/tokens";
import type { AssistantRoutineDraft } from "../../../src/workouts/assistantDraftContract";
import {
  AssistantDraftChangedError,
  assistantConnection,
  assistantDraftChanges,
  assistantDraftConnectionEnabled,
  assistantDraftPilotEnabled,
  assistantDraftReviewEnabled,
  assistantDraftRoutineName,
  assistantPilotConnectorUrl,
  finishAssistantDraftReview,
  loadAssistantDraft,
  useAssistantDraftAvailability,
  type AssistantConnectionStatus,
} from "../../../src/workouts/assistantDraftReview";

function DraftReview({ uid }: { uid: string }) {
  const router = useRouter();
  const { colors } = useNotebook();
  const [draft, setDraft] = useState<AssistantRoutineDraft | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"saved" | "discarded" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [connection, setConnection] = useState<AssistantConnectionStatus>();
  const [connectionBusy, setConnectionBusy] = useState<"enable" | "disconnect" | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const saving = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    if (assistantDraftConnectionEnabled) {
      void assistantConnection(uid).then(
        value => { if (current) setConnection(value); },
        () => { if (current) setConnectionError("Couldn't confirm the assistant connection."); },
      );
    }
    void loadAssistantDraft(uid).then(
      value => { if (current) setDraft(value); },
      () => { if (current) setError("Couldn't open the draft. Try again."); },
    );
    return () => { current = false; };
  }, [uid, attempt]);

  const leave = () => {
    if (saving.current) return;
    if (router.canGoBack()) router.back();
    else router.replace("/workout/log");
  };

  const finish = async (result: "saved" | "discarded") => {
    if (saving.current || !draft) return;
    saving.current = true;
    setBusy(result);
    setError(null);
    try {
      const next = await finishAssistantDraftReview(uid, draft, result);
      if (mounted.current && auth.currentUser?.uid === uid) setDraft(next);
    } catch (cause) {
      if (mounted.current && auth.currentUser?.uid === uid) {
        if (cause instanceof AssistantDraftChangedError) {
          setDraft(undefined);
          setError("This draft changed. Refresh it and review the latest revision.");
        } else {
          setError(result === "saved" ? "Couldn't save the routine. Try again." : "Couldn't discard the draft. Try again.");
        }
      }
    } finally {
      saving.current = false;
      if (mounted.current) setBusy(null);
    }
  };

  const confirmDiscard = () => showAppDialog({
    title: "Discard draft?",
    message: "Remove this draft from review.",
    buttons: [
      { text: "Keep draft", role: "cancel" },
      { text: "Discard draft", role: "destructive", onPress: () => void finish("discarded") },
    ],
  });
  const refresh = () => {
    setError(null);
    setConnectionError(null);
    setCopyStatus(null);
    setDraft(undefined);
    setAttempt(value => value + 1);
  };
  const copyConnectorUrl = async () => {
    const copied = await Clipboard.setStringAsync(assistantPilotConnectorUrl).catch(() => false);
    if (mounted.current) setCopyStatus(copied ? "Connector URL copied." : "Couldn't copy the connector URL.");
  };
  const changeConnection = async (action: "enable" | "disconnect") => {
    setConnectionBusy(action);
    setConnectionError(null);
    try {
      const value = await assistantConnection(uid, action);
      if (mounted.current && auth.currentUser?.uid === uid) setConnection(value);
    } catch {
      if (mounted.current && auth.currentUser?.uid === uid) setConnectionError(
        action === "enable" ? "Couldn't enable assistant linking. Try again." : "Couldn't disconnect the assistant. Try again.",
      );
    } finally {
      if (mounted.current) setConnectionBusy(null);
    }
  };
  const changes = draft ? assistantDraftChanges(draft) : [];
  const provider = assistantDraftPilotEnabled ? "Claude" : "Claude or ChatGPT";

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <NotebookHeader title="Review routine draft" onBack={leave} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.page}>
          {draft?.status === "pending" ? (
            <>
              <View style={styles.group}>
                <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>{draft.plan.title}</Text>
                <SettingsText>Assistant draft · Revision {draft.revision}{assistantDraftConnectionEnabled ? "" : " · Example data"}</SettingsText>
              </View>
              {draft.original ? <View style={[styles.changes, { backgroundColor: colors.surface, borderColor: colors.rule }]}>
                <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>What changed</Text>
                {changes.map(change => <View key={change.index} style={styles.group}>
                  <Text style={[styles.label, { color: colors.ink }]}>{change.label}</Text>
                  <SettingsText>{change.detail}</SettingsText>
                </View>)}
                {!changes.length ? <SettingsText>No changes to the original routine.</SettingsText> : null}
              </View> : <SettingsText>New routine draft. Saving adds it to My routines.</SettingsText>}
              <View style={styles.group}>
                <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>Draft preview</Text>
                <SharingPlanPreview plan={draft.plan} showTitle={false} scrollable={false} />
                {assistantDraftConnectionEnabled && draft.original ? <SettingsText>Personal exercise notes stay with the original routine.</SettingsText> : null}
              </View>
              {error ? <SettingsText live>{error}</SettingsText> : null}
              <View style={styles.actions}>
                <SettingsAction label={busy === "saved" ? "Saving..." : "Save as new routine"} disabled={busy !== null} primary onPress={() => void finish("saved")} />
                <SettingsAction label={busy === "discarded" ? "Discarding..." : "Discard draft"} disabled={busy !== null} destructive onPress={confirmDiscard} />
              </View>
            </>
          ) : draft?.status === "saved" ? (
            <>
              <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>Routine saved</Text>
              <SettingsText live>{assistantDraftRoutineName(draft)} is in My routines.</SettingsText>
              <SettingsAction label="View saved routine" primary onPress={() => router.navigate({
                pathname: "/workout/log",
                params: { showSharedRoutines: String(Date.now()), savedAssistantDraftId: draft.draftId },
              })} />
            </>
          ) : draft?.status === "discarded" ? (
            <>
              <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>Draft discarded</Text>
              <SettingsAction label="Back to Workout" primary onPress={leave} />
            </>
          ) : draft === null ? (
            <>
              <SettingsText live>No assistant draft yet.</SettingsText>
              {!assistantDraftConnectionEnabled ? <SettingsAction label="Refresh draft" onPress={refresh} /> : null}
            </>
          ) : (
            <>
              <SettingsText live>{error ?? "Loading draft..."}</SettingsText>
              {error && !assistantDraftConnectionEnabled ? <SettingsAction label="Refresh draft" onPress={refresh} /> : null}
            </>
          )}
          {assistantDraftConnectionEnabled ? (
            <View style={styles.group}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>Assistant connection</Text>
              {connectionError ? <SettingsText live>{connectionError}</SettingsText> : (
                <SettingsText live>{!connection ? "Checking connection..." :
                  !connection.available ? "Assistant linking is available to invited accounts." :
                  connection.connected ? "Connected" :
                  connection.linkingEnabled ? `Start a new draft or choose a routine when connecting from ${provider}.` : "Linking is off."}</SettingsText>
              )}
              {connection?.available && !connection.linkingEnabled ? (
                <>
                  <SettingsText>Start a new draft using what you tell {provider}, or choose one saved routine to share for up to one hour. Sharing gives the assistant access to its name, exercises, sets, reps, weights, cardio targets, rest times, tempo, and effort targets. Review drafts in Lastrep before saving them as separate routines.</SettingsText>
                  <SettingsText>Personal exercise notes, workout history, and synced health data stay in Lastrep. Disconnect here at any time. The assistant provider may keep routine data already shared in your chat.</SettingsText>
                  <SettingsAction label={connectionBusy === "enable" ? "Enabling..." : "Enable assistant linking"} primary disabled={connectionBusy !== null} onPress={() => void changeConnection("enable")} />
                </>
              ) : null}
              {assistantDraftPilotEnabled && connection?.linkingEnabled && !connection.connected ? (
                <>
                  <SettingsText>In Claude, open Plugins and choose Add custom connector from the Add menu. Paste the Lastrep URL, choose Use Claude’s published identity, then sign in with your Lastrep email and password.</SettingsText>
                  <SettingsAction label="Copy connector URL" onPress={() => void copyConnectorUrl()} />
                  {copyStatus ? <SettingsText live>{copyStatus}</SettingsText> : null}
                </>
              ) : null}
              {connection?.connected ? <SettingsAction label={connectionBusy === "disconnect" ? "Disconnecting..." : "Disconnect assistant"} disabled={connectionBusy !== null} onPress={() => void changeConnection("disconnect")} /> : null}
              <SettingsAction label="Refresh connection and draft" onPress={refresh} disabled={connectionBusy !== null || busy !== null} />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ReviewAccountGate() {
  const router = useRouter();
  const { colors } = useNotebook();
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(auth, user => setUid(user?.uid ?? null)), []);
  const available = useAssistantDraftAvailability(uid);
  if (uid === undefined) return null;
  if (!uid) return <Redirect href="/auth/sign-in" />;
  if (available === undefined) {
    return (
      <SafeAreaView edges={["top", "left", "right"]} style={[styles.screen, { backgroundColor: colors.canvas }]}>
        <NotebookHeader title="Review routine draft" onBack={() => router.replace("/workout/log")} />
        <View style={styles.scroll}><SettingsText live>Checking pilot access...</SettingsText></View>
      </SafeAreaView>
    );
  }
  if (!available) return <Redirect href="/workout/log" />;
  return <DraftReview key={uid} uid={uid} />;
}

export default function AssistantDraftRoute() {
  return assistantDraftReviewEnabled ? <ReviewAccountGate /> : <Redirect href="/workout/log" />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 48 },
  page: { width: "100%", maxWidth: 560, alignSelf: "center", gap: 24 },
  group: { gap: 4 },
  changes: { gap: 14, borderWidth: 1, borderRadius: 8, padding: 16 },
  title: { fontFamily: notebookFonts.editorial, fontSize: 30 },
  sectionTitle: { fontFamily: notebookFonts.editorial, fontSize: 23 },
  label: { fontFamily: notebookFonts.semibold, fontSize: 16 },
  actions: { gap: 10 },
});
