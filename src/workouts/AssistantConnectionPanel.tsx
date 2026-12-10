import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { ChevronRight } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { SettingsAction, SettingsSection, SettingsText } from "../settings/SettingsNotebookControls";
import { showAppDialog } from "../ui/appDialog";
import { useNotebook } from "../ui/notebook/Notebook";
import { notebookFonts } from "../ui/notebook/tokens";
import { assistantDraftPilotEnabled, assistantPilotConnectorUrl, type AssistantConnectionStatus } from "./assistantDraftReview";

export type AssistantConnectionHelp = "add" | "chat" | "browser";

type Props = {
  connection?: AssistantConnectionStatus;
  help: AssistantConnectionHelp | null;
  busy: boolean;
  checking: boolean;
  error: string | null;
  onEnable: () => void;
  onDisconnect: () => void;
  onCheck: () => void;
  onViewDrafts: () => void;
  onHelpChange: (help: AssistantConnectionHelp | null) => void;
};

export const newRoutinePrompt = "Create a 30-minute upper-body routine and send it to Lastrep as a draft.";
export const savedRoutinePrompt = "Use the saved routine I choose in Lastrep. Shorten it to 35 minutes and send the result back to Lastrep as a draft.";

export function AssistantConnectionPanel({ connection, help, busy, checking, error, onEnable, onDisconnect, onCheck, onViewDrafts, onHelpChange }: Props) {
  const { colors } = useNotebook();
  const [feedback, setFeedback] = useState<{ help: AssistantConnectionHelp; text: string } | null>(null);
  const rowText = { color: colors.ink, fontFamily: notebookFonts.semibold, fontSize: 16, flex: 1 };
  const row = { minHeight: 48, flexDirection: "row" as const, alignItems: "center" as const, gap: 8 };
  const canSetUp = connection?.available && !connection.connected;

  const openHelp = (next: AssistantConnectionHelp | null) => {
    setFeedback(null);
    onHelpChange(next);
  };

  const copy = async (kind: AssistantConnectionHelp) => {
    const copied = await Clipboard.setStringAsync(kind === "chat" ? newRoutinePrompt : assistantPilotConnectorUrl).catch(() => false);
    setFeedback({
      help: kind,
      text: copied ? (kind === "chat" ? "Message copied." : "Link copied.") : "Couldn’t copy. Try again.",
    });
  };

  const openBrowser = async () => {
    try {
      await WebBrowser.openBrowserAsync("https://claude.ai/customize/connectors");
      onCheck();
    } catch {
      setFeedback({ help: "browser", text: "Couldn’t open Claude. Go to claude.ai in your browser." });
    }
  };

  const confirmDisconnect = () => showAppDialog({
    title: "Disconnect Claude?",
    message: "Claude loses access to Lastrep. Your drafts and saved routines stay in Lastrep.",
    buttons: [
      { text: "Keep connected", role: "cancel" },
      { text: "Disconnect", role: "destructive", onPress: onDisconnect },
    ],
  });

  return (
    <SettingsSection first title={connection?.connected ? "Connected to Claude" : connection?.expired ? "Reconnect Claude" : "Connect Claude"}>
      <View style={{ marginTop: 12, gap: 18 }}>
        {error ? <SettingsText live>{error}</SettingsText> : null}
        {!connection && !error ? <SettingsText live>Checking your connection…</SettingsText> : null}
        {connection && !connection.available ? <SettingsText>Claude linking is unavailable for this account.</SettingsText> : null}
        {canSetUp && !connection.linkingEnabled ? (
          <>
            <SettingsText>Ask Claude to draft a routine or suggest changes to one you’ve saved. Review the draft in Lastrep before saving.</SettingsText>
            <SettingsAction label={busy ? "Starting setup…" : "Set up Claude"} primary disabled={busy} onPress={onEnable} />
          </>
        ) : null}
        {canSetUp && connection.linkingEnabled ? (
          <>
            <SettingsText>In Claude, open Settings → Connectors and tap Connect beside Lastrep. Sign in to Lastrep, choose what to share, then return here.</SettingsText>
            <View style={{ borderTopWidth: 1, borderTopColor: colors.rule }}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: help === "add" || help === "browser" }} style={row}
                onPress={() => openHelp(help === "add" || help === "browser" ? null : "add")}>
                <Text style={rowText}>Lastrep is missing</Text>
                <ChevronRight size={18} color={colors.muted} style={{ transform: [{ rotate: help === "add" || help === "browser" ? "90deg" : "0deg" }] }} />
              </Pressable>
              {help === "add" ? (
                <View style={{ paddingBottom: 14, gap: 12 }}>
                  <SettingsText>Copy the link. In Claude’s Connectors, tap + → Add custom connector. Name it Lastrep and paste the link.</SettingsText>
                  <SettingsAction label="Copy Lastrep link" primary onPress={() => void copy("add")} />
                  {feedback?.help === "add" ? <SettingsText live>{feedback.text}</SettingsText> : null}
                  <Pressable accessibilityRole="button" style={row} onPress={() => openHelp("browser")}>
                    <Text style={rowText}>Set up in a browser</Text>
                    <ChevronRight size={18} color={colors.muted} />
                  </Pressable>
                </View>
              ) : null}
              {help === "browser" ? (
                <View style={{ paddingBottom: 14, gap: 12 }}>
                  <SettingsText>In Claude on the web, open Customize → Connectors → Add → Custom → Web. Name it Lastrep and paste the link.</SettingsText>
                  <SettingsText>When asked, choose Sign in now and Use Claude’s published identity.</SettingsText>
                  <SettingsAction label="Copy Lastrep link" primary onPress={() => void copy("browser")} />
                  {assistantDraftPilotEnabled ? <SettingsAction label="Open Claude in browser" onPress={() => void openBrowser()} /> : null}
                  {feedback?.help === "browser" ? <SettingsText live>{feedback.text}</SettingsText> : null}
                </View>
              ) : null}
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: help === "chat" }} style={[row, { borderTopWidth: 1, borderTopColor: colors.rule }]}
                onPress={() => openHelp(help === "chat" ? null : "chat")}>
                <Text style={rowText}>Lastrep is listed without Connect</Text>
                <ChevronRight size={18} color={colors.muted} style={{ transform: [{ rotate: help === "chat" ? "90deg" : "0deg" }] }} />
              </Pressable>
              {help === "chat" ? (
                <View style={{ paddingTop: 4, gap: 12 }}>
                  <SettingsText>A number beside Lastrep in the Claude app means it’s connected. Send a draft request in a Claude chat. If Claude asks for access, tap Connect.</SettingsText>
                  <SettingsText>{newRoutinePrompt}</SettingsText>
                  <SettingsAction label="Copy example message" primary onPress={() => void copy("chat")} />
                  <SettingsText>Return here after Claude sends the draft.</SettingsText>
                  {feedback?.help === "chat" ? <SettingsText live>{feedback.text}</SettingsText> : null}
                </View>
              ) : null}
            </View>
          </>
        ) : null}
        {connection?.connected ? (
          <>
            <SettingsText>Access lasts up to one hour. Review any draft before saving it to My routines.</SettingsText>
            <SettingsAction label="View drafts" primary onPress={onViewDrafts} />
            <SettingsAction label={busy ? "Disconnecting…" : "Disconnect Claude"} destructive disabled={busy} onPress={confirmDisconnect} />
          </>
        ) : null}
        {error ? <SettingsAction label={checking ? "Checking…" : "Check connection"} disabled={busy || checking} onPress={onCheck} /> : null}
      </View>
    </SettingsSection>
  );
}
