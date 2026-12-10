import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SettingsAction, SettingsSection, SettingsText } from "../settings/SettingsNotebookControls";
import { showAppDialog } from "../ui/appDialog";
import { useNotebook } from "../ui/notebook/Notebook";
import { notebookFonts } from "../ui/notebook/tokens";
import { assistantPilotConnectorUrl, type AssistantConnectionStatus } from "./assistantDraftReview";

export type AssistantSetup =
  | { method: "mobile" | "browser"; alreadyListed?: boolean }
  | { method: "savedRoutine"; alreadyListed?: never };

type Props = {
  connection?: AssistantConnectionStatus;
  setup: AssistantSetup | null;
  busy: boolean;
  checking: boolean;
  error: string | null;
  onEnable: () => void;
  onDisconnect: (forSavedRoutine?: boolean) => void;
  onCheck: () => void;
  onViewDrafts: () => void;
  onSetupChange: (setup: AssistantSetup | null) => void;
};

export const newRoutinePrompt = "Draft a 30-minute upper-body routine in Lastrep.";
export const savedRoutinePrompt = "Shorten the routine I shared to 35 minutes and send it back to Lastrep as a draft.";

export function AssistantConnectionPanel({
  connection, setup, busy, checking, error, onEnable, onDisconnect, onCheck, onViewDrafts, onSetupChange,
}: Props) {
  const { colors } = useNotebook();
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const canSetUp = connection?.available && !connection.connected;
  const mobile = setup?.method === "mobile";
  const sharingRoutine = canSetUp && setup?.method === "savedRoutine";
  const title = connection?.connected ? "Connected to Claude"
    : sharingRoutine ? "Share a saved routine"
    : setup?.alreadyListed ? "Lastrep is already listed"
    : setup ? (mobile ? "Set up in the Claude app" : "Set up in a browser")
    : connection?.expired ? "Reconnect Claude" : "Connect Claude";

  const copyLink = async () => {
    const copied = await Clipboard.setStringAsync(assistantPilotConnectorUrl).catch(() => false);
    setCopyFeedback(copied ? "Link copied." : "Couldn’t copy the link. Try again.");
  };

  const confirmDisconnect = (forSavedRoutine = false) => showAppDialog({
    title: forSavedRoutine ? "Share a saved routine?" : "Disconnect Claude?",
    message: forSavedRoutine
      ? "First disconnect Claude, then reconnect to choose a routine to share."
      : "Claude loses access to Lastrep. Your drafts and saved routines stay in Lastrep.",
    buttons: [
      { text: "Keep connected", role: "cancel" },
      { text: "Disconnect", role: "destructive", onPress: () => onDisconnect(forSavedRoutine) },
    ],
  });

  const textAction = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: "center" }}>
      <Text style={{ color: colors.ink, fontFamily: notebookFonts.semibold, fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
  const copyLinkAction = (
    <>
      <SettingsAction label="Copy Lastrep link" primary onPress={() => void copyLink()} />
      {copyFeedback ? <SettingsText live>{copyFeedback}</SettingsText> : null}
    </>
  );

  return (
    <SettingsSection first title={title}>
      <View style={{ marginTop: 12, gap: 18 }}>
        {error ? <SettingsText live>{error}</SettingsText> : null}
        {!connection && !error ? <SettingsText live>Checking your connection…</SettingsText> : null}
        {connection && !connection.available ? <SettingsText>Claude linking is unavailable for this account.</SettingsText> : null}
        {canSetUp && !connection.linkingEnabled ? (
          <>
            <SettingsText>Ask Claude for a routine. Review the draft in Lastrep before saving.</SettingsText>
            <SettingsAction label={busy ? "Starting setup…" : "Set up Claude"} primary disabled={busy} onPress={onEnable} />
          </>
        ) : null}
        {canSetUp && connection.linkingEnabled && !setup ? (
          <>
            <SettingsText>Where will you set up Claude?</SettingsText>
            <SettingsAction label="Claude app on this phone" primary onPress={() => onSetupChange({ method: "mobile" })} />
            <SettingsAction label="Claude in a browser" onPress={() => onSetupChange({ method: "browser" })} />
            {textAction("Already have a routine to share?", () => onSetupChange({ method: "savedRoutine" }))}
          </>
        ) : null}
        {sharingRoutine ? (
          <>
            <SettingsText>In Claude’s Connectors, choose Connect beside Lastrep.</SettingsText>
            <SettingsText>If there’s no Connect button, open a Claude chat and send “Use Lastrep to read a shared routine.” If prompted, choose Allow once, then Connect Lastrep.</SettingsText>
            <SettingsText>Sign in to Lastrep. Choose Share one saved routine, pick the routine, then choose Share selected routine.</SettingsText>
            <SettingsText>Return to Lastrep to see what to ask Claude. If you see View drafts, tap it.</SettingsText>
          </>
        ) : null}
        {canSetUp && connection.linkingEnabled && setup && setup.method !== "savedRoutine" ? (
          <>
            {setup.alreadyListed ? (
              <SettingsText>In Claude’s Connectors, choose Connect beside Lastrep. If there’s no Connect button, send the example below in a Claude chat. If prompted, choose Allow once, then Connect Lastrep.</SettingsText>
            ) : mobile ? (
              <>
                {copyLinkAction}
                <SettingsText>In the Claude app, open the menu, tap your profile, then scroll to Connectors.</SettingsText>
                <SettingsText>Tap +, then Add custom connector. Name it Lastrep, paste the link, and tap Continue.</SettingsText>
                <SettingsText>Choose Sign in now and Use Claude’s published identity, then scroll down and tap Add.</SettingsText>
              </>
            ) : (
              <>
                <SettingsText>On claude.ai, open Plugins → Connectors → Add → Add custom connector. Some accounts call Plugins Customize.</SettingsText>
                <Text selectable style={{ color: colors.ink, fontFamily: notebookFonts.body, fontSize: 16 }}>{assistantPilotConnectorUrl}</Text>
                {copyLinkAction}
                <SettingsText>Enter the link as the Server URL and click Continue. Name it Lastrep, keep OAuth and Claude’s OAuth client selected, then click Add.</SettingsText>
              </>
            )}
            {!setup.alreadyListed ? <SettingsText>If Claude returns to Connectors, choose Connect beside Lastrep.</SettingsText> : null}
            <SettingsText>When asked, sign in with your Lastrep email and password. Choose Start a new routine draft, then Allow new drafts.</SettingsText>
            <SettingsText>In a Claude chat, send “{newRoutinePrompt}” Choose Allow once if asked. Return here when Claude sends the draft.</SettingsText>
            {!setup.alreadyListed ? textAction("Already see Lastrep in Claude?", () => onSetupChange({ ...setup, alreadyListed: true })) : null}
            {textAction("Change setup method", () => onSetupChange(null))}
          </>
        ) : null}
        {connection?.connected ? (
          <>
            <SettingsText>Access lasts up to one hour. Review any draft before saving it to My routines.</SettingsText>
            <SettingsAction label="View drafts" primary onPress={onViewDrafts} />
            {connection.mode === "new" && !busy ? textAction("Share a saved routine", () => confirmDisconnect(true)) : null}
            <SettingsAction label={busy ? "Disconnecting…" : "Disconnect Claude"} destructive disabled={busy} onPress={() => confirmDisconnect()} />
          </>
        ) : null}
        {error ? <SettingsAction label={checking ? "Checking…" : "Check connection"} disabled={busy || checking} onPress={onCheck} /> : null}
      </View>
    </SettingsSection>
  );
}
