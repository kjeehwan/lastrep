import { Redirect, useFocusEffect, useIsFocused, useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { onAuthStateChanged } from "firebase/auth";
import { Link2 } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth } from "../../../src/config/firebaseConfig";
import { useOfflineStatus } from "../../../src/hooks/useOfflineStatus";
import { SettingsAction, SettingsRow, SettingsSection, SettingsText } from "../../../src/settings/SettingsNotebookControls";
import { SharingPlanPreview } from "../../../src/sharing/SharingPlanPreview";
import { showAppDialog } from "../../../src/ui/appDialog";
import { useNotebook } from "../../../src/ui/notebook/Notebook";
import { NotebookHeader } from "../../../src/ui/notebook/NotebookHeader";
import { notebookFonts } from "../../../src/ui/notebook/tokens";
import { AssistantConnectionPanel, newRoutinePrompt, savedRoutinePrompt, type AssistantSetup } from "../../../src/workouts/AssistantConnectionPanel";
import type { AssistantRoutineDraft } from "../../../src/workouts/assistantDraftContract";
import {
  AssistantDraftChangedError,
  assistantConnection,
  assistantDraftChanges,
  assistantDraftConnectionEnabled,
  assistantDraftReviewEnabled,
  assistantDraftRoutineName,
  finishAssistantDraftReview,
  useAssistantDraftAvailability,
  watchAssistantDraft,
  type AssistantConnectionStatus,
} from "../../../src/workouts/assistantDraftReview";

const screenTitle = assistantDraftConnectionEnabled ? "Draft with Claude" : "Review routine draft";

function DraftReview({ uid }: { uid: string }) {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { colors } = useNotebook();
  const { isOffline } = useOfflineStatus();
  const [{ draft, previous, weightUnit }, setReview] = useState<{
    draft?: AssistantRoutineDraft | null; previous?: AssistantRoutineDraft; weightUnit: "kg" | "lbs";
  }>({ weightUnit: "kg" });
  const [draftError, setDraftError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"saved" | "discarded" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [setup, setSetup] = useState<AssistantSetup | null>(null);
  const [connection, setConnection] = useState<AssistantConnectionStatus>();
  const [connectionBusy, setConnectionBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<{ message: string; prompt: string } | null>(null);
  const [showExamples, setShowExamples] = useState(false);
  const mode = connection?.connected ? connection.mode : undefined;
  const example = mode === "saved" ? savedRoutinePrompt : mode === "new" ? newRoutinePrompt : null;
  const saving = useRef(false);
  const mounted = useRef(false);
  const connectionRequest = useRef(0);
  const changingConnection = useRef(false);
  const invalidateConnection = useCallback(() => { connectionRequest.current++; }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const checkConnection = useCallback(async () => {
    if (!assistantDraftConnectionEnabled || changingConnection.current) return;
    const request = ++connectionRequest.current;
    const current = () => mounted.current && auth.currentUser?.uid === uid && connectionRequest.current === request;
    setChecking(true);
    setConnectionError(null);
    try {
      const next = await assistantConnection(uid);
      if (current()) {
        setConnection(next);
        if (next.connected || !next.available) setSetup(null);
      }
    } catch {
      if (current()) setConnectionError("Couldn't check the connection. Try again.");
    } finally {
      if (current()) setChecking(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!isFocused) return;
    let focused = true;
    let stop: (() => void) | undefined;
    const report = () => { if (focused) setDraftError("Couldn't check for drafts. Try again."); };
    queueMicrotask(() => { if (focused) void checkConnection(); });
    try {
      stop = watchAssistantDraft(uid, (next, unit) => {
        if (!focused) return;
        setDraftError(null);
        setReview(current => {
          const old = current.draft;
          if (next && old?.draftId === next.draftId) {
            if (old.revision > next.revision || (old.revision === next.revision &&
                (old.status === next.status || (old.status !== "pending" && next.status === "pending")))) {
              return unit === current.weightUnit ? current : { ...current, weightUnit: unit };
            }
            const previous = old.status === "pending" && next.status === "pending" ? old : current.previous;
            return { draft: next, previous, weightUnit: unit };
          }
          return { draft: next, weightUnit: unit };
        });
      }, report);
    } catch {
      queueMicrotask(report);
    }
    const foreground = AppState.addEventListener("change", state => {
      if (state === "active") void checkConnection();
    });
    return () => {
      focused = false;
      stop?.();
      foreground.remove();
      invalidateConnection();
    };
  }, [uid, attempt, checkConnection, invalidateConnection, isFocused]);

  const backFromSetup = useCallback(() => {
    if (!setup) return false;
    setSetup(setup.alreadyListed ? { method: setup.method } : null);
    return true;
  }, [setup]);

  useFocusEffect(useCallback(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (saving.current || changingConnection.current) return true;
      if (backFromSetup()) return true;
      if (!connectionOpen) return false;
      setConnectionOpen(false);
      return true;
    });
    return () => back.remove();
  }, [backFromSetup, connectionOpen]));

  const leave = () => {
    if (saving.current || changingConnection.current) return;
    if (backFromSetup()) return;
    if (connectionOpen) { setConnectionOpen(false); return; }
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
      if (mounted.current && auth.currentUser?.uid === uid) {
        setReview(current => current.draft?.draftId === draft.draftId && current.draft.revision === draft.revision
          ? { draft: next, weightUnit: current.weightUnit } : current);
      }
    } catch (cause) {
      if (mounted.current && auth.currentUser?.uid === uid) {
        if (cause instanceof AssistantDraftChangedError) {
          setError("Claude updated this draft. Review the latest revision before saving.");
          setAttempt(value => value + 1);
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
    setDraftError(null);
    setCopyStatus(null);
    setAttempt(value => value + 1);
  };
  const copyExample = async (prompt: string) => {
    const copied = await Clipboard.setStringAsync(prompt).catch(() => false);
    if (mounted.current) setCopyStatus({ prompt, message: copied ? "Example message copied." : "Couldn't copy the message. Try again." });
  };
  const changeConnection = async (action: "enable" | "disconnect", forSavedRoutine = false) => {
    if (changingConnection.current) return;
    changingConnection.current = true;
    invalidateConnection();
    setChecking(false);
    setConnectionBusy(true);
    setConnectionError(null);
    try {
      const value = await assistantConnection(uid, action);
      if (mounted.current && auth.currentUser?.uid === uid) {
        setConnection(value);
        if (forSavedRoutine && value.available && value.linkingEnabled && !value.connected) {
          setSetup({ method: "savedRoutine" });
        }
      }
    } catch {
      if (mounted.current && auth.currentUser?.uid === uid) setConnectionError(
        action === "enable" ? "Couldn't enable linking. Try again." : "Couldn't disconnect Claude. Try again.",
      );
    } finally {
      changingConnection.current = false;
      if (mounted.current) setConnectionBusy(false);
    }
  };
  const changes = draft ? assistantDraftChanges(draft, previous) : [];
  const showConnection = assistantDraftConnectionEnabled && (connectionOpen || (draft === null && !connection?.connected));
  const scrollKey = showConnection ? `connection-${setup?.method ?? "choose"}-${setup?.alreadyListed ? "listed" : "setup"}` : "draft-review";
  const connectionLabel = connection?.connected ? "Connected to Claude" : connection?.expired ? "Reconnect Claude" : "Connect Claude";
  const canReview = !busy && !isOffline && !draftError;
  const examples = (
    <SettingsSection first title={mode === "saved" ? "Revise the routine you shared" : mode === "new" ? "Start a new routine" : "Ask Claude for a draft"}>
      <View style={{ marginTop: 10, gap: 14 }}>
        <SettingsText>Send your request in Claude. If prompted, tap Allow once. Return here when Claude sends the draft.</SettingsText>
        {example ? (
          <>
            <SettingsText>{example}</SettingsText>
            <SettingsAction label="Copy example message" primary onPress={() => void copyExample(example)} />
            {copyStatus?.prompt === example ? <SettingsText live>{copyStatus.message}</SettingsText> : null}
          </>
        ) : <SettingsText>If you shared a routine, ask Claude to revise it. To start a new draft, describe the routine you want.</SettingsText>}
      </View>
    </SettingsSection>
  );

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <NotebookHeader title={connectionOpen ? "Claude connection" : screenTitle} onBack={leave} disabled={busy !== null || connectionBusy} />
      <ScrollView key={scrollKey} contentContainerStyle={styles.scroll}>
        <View style={styles.page}>
          {showConnection ? (
            <AssistantConnectionPanel connection={connection} setup={setup} busy={connectionBusy} checking={checking}
              error={connectionError} onCheck={() => void checkConnection()}
              onEnable={() => void changeConnection("enable")}
              onDisconnect={forSavedRoutine => void changeConnection("disconnect", forSavedRoutine)}
              onViewDrafts={() => {
                if (mode === "saved") setShowExamples(true);
                setConnectionOpen(false);
              }} onSetupChange={setSetup} />
          ) : (
            <>
              {assistantDraftConnectionEnabled ? <SettingsRow
                icon={<Link2 size={20} color={colors.ink} />}
                label={connectionLabel}
                onPress={() => { setConnectionOpen(true); void checkConnection(); }} /> : null}
              {isOffline ? <SettingsText live>You’re offline. Reconnect to check for a new draft or save one.</SettingsText> : null}
              {draftError ? <SettingsText live>{draftError}</SettingsText> : null}
              {draft?.status === "pending" ? (
                <>
                  <View style={styles.group}>
                    <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>{draft.plan.title}</Text>
                    <SettingsText>Assistant draft · Revision {draft.revision}{assistantDraftConnectionEnabled ? "" : " · Example data"}</SettingsText>
                  </View>
                  {previous || draft.original ? <View style={[styles.changes, { backgroundColor: colors.surface, borderColor: colors.rule }]}>
                    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>{previous ? "Changes since the last revision" : "Changes from the saved routine"}</Text>
                    {changes.map(change => <View key={change.index} style={styles.group}>
                      <Text style={[styles.label, { color: colors.ink }]}>{change.label}</Text>
                      <SettingsText>{change.detail}</SettingsText>
                    </View>)}
                    {!changes.length ? <SettingsText>No exercise changes.</SettingsText> : null}
                  </View> : null}
                  {connection?.connected ? <SettingsText>To revise this draft while its connection is active, return to the same Claude chat. For example, say “Set rest times to 90 seconds and update the Lastrep draft.” Come back here to review the new revision.</SettingsText> : null}
                  {connection && !connection.connected ? <SettingsText>You can still review and save this draft. To revise it after reconnecting, save it and share it as a saved routine.</SettingsText> : null}
                  <View style={styles.group}>
                    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>Draft preview</Text>
                    <SharingPlanPreview plan={draft.plan} showTitle={false} scrollable={false} volumeWeightUnit={weightUnit} />
                  </View>
                  {error ? <SettingsText live>{error}</SettingsText> : null}
                  <View style={styles.actions}>
                    <SettingsAction label={busy === "saved" ? "Saving…" : "Save as new routine"} disabled={!canReview} primary onPress={() => void finish("saved")} />
                    <SettingsAction label={busy === "discarded" ? "Discarding…" : "Discard draft"} disabled={!canReview} destructive onPress={confirmDiscard} />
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
                  <SettingsText>You can ask Claude for another draft when you’re ready.</SettingsText>
                </>
              ) : draft === null ? (
                examples
              ) : (
                <>
                  {!draftError && !isOffline ? <SettingsText live>Checking for a draft…</SettingsText> : null}
                </>
              )}
              {connection?.connected && draft && draft.status !== "pending" ? (
                showExamples ? examples : <SettingsAction label="See what to ask Claude" onPress={() => setShowExamples(true)} />
              ) : null}
              {draftError ? <SettingsAction label="Try again" disabled={isOffline} onPress={refresh} /> : null}
            </>
          )}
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
        <NotebookHeader title={screenTitle} onBack={() => router.replace("/workout/log")} />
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
