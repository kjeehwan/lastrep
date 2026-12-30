import type { User } from "firebase/auth";
import React, { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { usePasswordVisibility } from "./usePasswordVisibility";
import { auth } from "../config/firebaseConfig";
import { useOfflineStatus } from "../hooks/useOfflineStatus";
import { SettingsAction } from "../settings/SettingsNotebookControls";
import { AdaptiveModalCard } from "../ui/AdaptiveModalCard";
import { KeyboardAwareModalFrame } from "../ui/KeyboardAwareModalFrame";
import { useNotebook } from "../ui/notebook/Notebook";
import { NotebookModal } from "../ui/notebook/NotebookModal";
import { NotebookTextInput } from "../ui/notebook/NotebookTextInput";
import { notebookFonts, notebookHeadingFont } from "../ui/notebook/tokens";
import { emailError } from "./authPresentation";
import { changePassword, passwordError, requestPasswordReset } from "./passwordManagement";

type Input = React.ComponentRef<typeof NotebookTextInput>;
type Props = { onClose: () => void } & (
  | { mode: "reset"; email: string; onSent: (email: string) => void }
  | { mode: "change"; owner: User }
);

export function PasswordDialog(props: Props) {
  const { colors } = useNotebook();
  const { isOffline } = useOfflineStatus();
  const [email, setEmail] = useState(props.mode === "reset" ? props.email : "");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [visible, reveal] = usePasswordVisibility();
  const pending = useRef(false);
  const mounted = useRef(false);
  const newInput = useRef<Input>(null);
  const confirmInput = useRef<Input>(null);
  const reset = props.mode === "reset";
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const close = () => {
    if (!pending.current) props.onClose();
  };
  const submit = async (submittedText?: string) => {
    if (pending.current || done) return;
    Keyboard.dismiss();
    reveal(null);
    // Done includes the final edit even before React renders it.
    const address = reset ? (submittedText ?? email).trim() : "";
    const invalid = reset ? emailError(address) : passwordError(current, next, submittedText ?? confirmation);
    if (invalid || isOffline) {
      setError(invalid ?? "You’re offline. Reconnect and try again.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      const message = props.mode === "reset"
        ? await requestPasswordReset(auth, address)
        : await changePassword(auth, props.owner, current, next);
      if (!mounted.current) return;
      if (message) {
        setError(message);
        return;
      }
      if (props.mode === "reset") props.onSent(address);
      setCurrent("");
      setNext("");
      setConfirmation("");
      setDone(true);
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const body = { fontFamily: notebookFonts.body, color: colors.muted, fontSize: 16, lineHeight: 22 };
  // Leave cursor and selection to the native field while editing.
  const field = (label: string, update: (value: string) => void,
    ref?: React.RefObject<Input | null>, following?: React.RefObject<Input | null>) => (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.ink, fontFamily: notebookFonts.semibold, fontSize: 15 }}>{label}</Text>
      <View>
        <NotebookTextInput ref={ref} accessibilityLabel={label} editable={!busy}
          defaultValue={props.mode === "reset" ? props.email : undefined}
          onChangeText={text => { update(text); setError(null); }}
          secureTextEntry={!reset && visible !== label} autoCapitalize="none" autoCorrect={false} disableFullscreenUI
          autoComplete={reset ? "email" : ref ? "new-password" : "current-password"}
          keyboardType={reset ? "email-address" : "default"} returnKeyType={following ? "next" : "done"}
          onSubmitEditing={event => following ? following.current?.focus() : void submit(event.nativeEvent.text)}
          style={{ minHeight: 48, fontFamily: notebookFonts.body, fontSize: 16, paddingHorizontal: 12,
            paddingRight: reset ? 12 : 60, paddingVertical: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 6 }} />
        {!reset && <Pressable accessibilityRole="button" disabled={busy}
          accessibilityLabel={`${visible === label ? "Hide" : "Show"} ${ref === confirmInput ? "password confirmation" : label.toLowerCase()}`}
          onPress={() => reveal(visible === label ? null : label)}
          style={{ position: "absolute", right: 1, top: 0, bottom: 0, width: 48, alignItems: "center", justifyContent: "center" }}>
          {visible === label ? <EyeOff color={colors.ink} size={22} /> : <Eye color={colors.ink} size={22} />}
        </Pressable>}
      </View>
    </View>
  );
  const title = reset ? "Reset password" : "Change password";
  const action = reset ? (busy ? "Sending…" : "Send reset link") : (busy ? "Changing…" : title);
  return <NotebookModal visible transparent dimBackground animationType="fade" onRequestClose={close} dismissOnBackdropPress={!busy}>
    <KeyboardAwareModalFrame androidBehavior="padding" style={{ justifyContent: "center", paddingHorizontal: 16 }}>
      <AdaptiveModalCard contentSized style={{ width: "100%", padding: 20, backgroundColor: colors.surface,
        borderWidth: 1, borderColor: colors.border, borderRadius: 8 }} contentContainerStyle={{ gap: 14 }}
        footer={done ? <SettingsAction primary label={reset ? "Back to sign in" : "Done"} onPress={close} /> :
          <View style={{ gap: 8 }}>
            <SettingsAction primary label={action} disabled={busy} onPress={() => void submit()} />
            <SettingsAction label="Cancel" disabled={busy} onPress={close} />
          </View>}>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite"
          style={{ color: colors.ink, fontFamily: notebookHeadingFont(colors), fontSize: 22 }}>
          {done ? (reset ? "Check your email" : "Password changed") : title}
        </Text>
        {done ? <Text style={body}>{reset
          ? "If this address has a Lastrep account, check your inbox and spam folder. Open the link, choose a new password, then return here to sign in."
          : "Use your new password the next time you sign in."}</Text> : reset ? <>
          <Text style={body}>Enter your account email to get a link to choose a new password.</Text>
          {field("Email", setEmail)}
        </> : <>
          {field("Current password", setCurrent, undefined, newInput)}
          {field("New password", setNext, newInput, confirmInput)}
          <Text style={body}>Use at least 6 characters.</Text>
          {field("Confirm new password", setConfirmation, confirmInput)}
        </>}
        {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[body, { color: colors.danger }]}>{error}</Text> : null}
      </AdaptiveModalCard>
    </KeyboardAwareModalFrame>
  </NotebookModal>;
}
