import React from "react";
import { Text, View } from "react-native";
import { useNotebook } from "../ui/notebook/Notebook";
import { notebookFonts } from "../ui/notebook/tokens";

export type AccessLabel = "Checking access" | "Free" | "Premium";

/** Show account access only. Store subscription management stays in Settings. */
export function AccountNameWithAccess({ name, plan, fontSize }: {
  name: string; plan: AccessLabel; fontSize: number;
}) {
  const { colors } = useNotebook();
  const premium = plan === "Premium";
  return <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 4 }}>
    <Text accessibilityRole="header" style={{ maxWidth: "100%", fontFamily: notebookFonts.semibold, fontSize, color: colors.ink }}>
      {name}
    </Text>
    {plan === "Checking access" ? (
      <Text style={{ fontFamily: notebookFonts.body, fontSize: 15, color: colors.muted }}>{plan}</Text>
    ) : (
      <Text style={{
        maxWidth: "100%", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: "hidden",
        fontFamily: notebookFonts.semibold, fontSize: 13, lineHeight: 18,
        backgroundColor: premium ? colors.accentSoft : colors.subtle,
        color: premium ? colors.accent : colors.muted,
      }}>{plan}</Text>
    )}
  </View>;
}
