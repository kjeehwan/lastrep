import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SettingsAction, SettingsSection, SettingsText } from "../settings/SettingsNotebookControls";
import { showAppDialog } from "../ui/appDialog";
import { useNotebook } from "../ui/notebook/Notebook";
import { notebookFonts } from "../ui/notebook/tokens";
import { assistantPilotConnectorUrl, type AssistantConnectionStatus } from "./assistantDraftReview";

export type AssistantSetup = { method: "mobile" | "browser"; alreadyListed?: boolean };

type Props = {
  connection?: AssistantConnectionStatus;
  setup: AssistantSetup | null;
  busy: boolean;
  checking: boolean;
  error: string | null;
  onEnable: () => void;
  onDisconnect: () => void;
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
  const title = connection?.connected ? "Connected to Claude"
    : setup?.alreadyListed ? "Lastrep is already listed"
    : setup ? (mobile ? "Set up in the Claude app" : "Set up in a browser")
    : connection?.expired ? "Reconnect Claude" : "Connect Claude";

  const copyLink = async () => {
    const copied = await Clipboard.setStringAsync(assistantPilotConnectorUrl).catch(() => false);
    setCopyFeedback(copied ? "Link copied." : "Couldn’t copy the link. Try again.");
  };

  const confirmDisconnect = () => showAppDialog({
    title: "Disconnect Claude?",
    message: "Claude loses access to Lastrep. Your drafts and saved routines stay in Lastrep.",
    buttons: [
      { text: "Keep connected", role: "cancel" },
      { text: "Disconnect", role: "destructive", onPress: onDisconnect },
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
          </>
        ) : null}
        {canSetUp && connection.linkingEnabled && setup ? (
          <>
            {setup.alreadyListed ? (
              <>
                <SettingsText>In Claude’s Connectors, tap Connect beside Lastrep. If Lastrep is already connected, go to a Claude chat.</SettingsText>
                {mobile ? <SettingsText>A number beside Lastrep means it’s connected. If Claude asks for access in chat, tap Connect.</SettingsText> : null}
              </>
            ) : mobile ? (
              <>
                {copyLinkAction}
                <SettingsText>In the Claude app, open the menu, tap your profile, then tap Connectors.</SettingsText>
                <SettingsText>Tap + and choose Add custom connector. Name it Lastrep, paste the link, then tap Add. If you’re back in Connectors, tap Connect beside Lastrep.</SettingsText>
              </>
            ) : (
              <>
                <SettingsText>On claude.ai, open Customize → Connectors → Add → Custom → Web. Name it Lastrep, then paste or type this link.</SettingsText>
                <Text selectable style={{ color: colors.ink, fontFamily: notebookFonts.body, fontSize: 16 }}>{assistantPilotConnectorUrl}</Text>
                {copyLinkAction}
                <SettingsText>Click Continue through the connection settings. Choose Sign in now and Use Claude’s published identity, then click Add.</SettingsText>
              </>
            )}
            <SettingsText>When asked, sign in with your Lastrep email and password. Choose Start a new routine draft, then Allow new drafts.</SettingsText>
            <SettingsText>In a Claude chat, send “{newRoutinePrompt}” Tap Allow once if asked. Return here when Claude sends the draft.</SettingsText>
            {!setup.alreadyListed ? textAction("Already see Lastrep in Claude?", () => onSetupChange({ ...setup, alreadyListed: true })) : null}
            {textAction("Change setup method", () => onSetupChange(null))}
          </>
        ) : null}
        {connection?.connected ? (
          <>
            <SettingsText>Access lasts up to one hour. Review any draft before saving it to My routines.</SettingsText>
            {connection.mode === "new" ? <SettingsText>To revise a saved routine, disconnect and reconnect, then choose Share one saved routine.</SettingsText> : null}
            <SettingsAction label="View drafts" primary onPress={onViewDrafts} />
            <SettingsAction label={busy ? "Disconnecting…" : "Disconnect Claude"} destructive disabled={busy} onPress={confirmDisconnect} />
          </>
        ) : null}
        {error ? <SettingsAction label={checking ? "Checking…" : "Check connection"} disabled={busy || checking} onPress={onCheck} /> : null}
      </View>
    </SettingsSection>
  );
}
