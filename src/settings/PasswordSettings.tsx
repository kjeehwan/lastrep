import type { User } from "firebase/auth";
import { KeyRound } from "lucide-react-native";
import React, { useState } from "react";
import { PasswordDialog } from "../auth/PasswordDialog";
import { hasPassword } from "../auth/passwordManagement";
import { useNotebook } from "../ui/notebook/Notebook";
import { SettingsRow, SettingsText } from "./SettingsNotebookControls";

export function PasswordSettings({ owner, disabled }: { owner: User; disabled: boolean }) {
  const { colors } = useNotebook();
  const [open, setOpen] = useState(false);
  const icon = <KeyRound size={20} strokeWidth={1.5} color={colors.ink} />;
  if (!hasPassword(owner)) {
    return owner.providerData.some(provider => provider.providerId === "google.com")
      ? <SettingsRow icon={icon} label="Google sign-in">
          <SettingsText>Manage your password in your Google Account.</SettingsText>
        </SettingsRow> : null;
  }
  return <>
    <SettingsRow icon={icon} label="Change password" disabled={disabled} onPress={() => setOpen(true)} />
    {open && <PasswordDialog mode="change" owner={owner} onClose={() => setOpen(false)} />}
  </>;
}
