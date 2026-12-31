import { displayIdentity } from "../sharing/displayIdentity";
import React from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { ChevronRight, Pencil } from "lucide-react-native";
import { useNotebook } from "../ui/notebook/Notebook";
import { notebookFonts } from "../ui/notebook/tokens";
import { ProfilePhoto } from "./ProfilePhoto";
import { AccountNameWithAccess, type AccessLabel } from "./AccountNameWithAccess";

const labels = {
  training: "Training", nutrition: "Nutrition targets", sleep: "Sleep target",
  body: "Body composition", units: "Units", health: "Health sync",
};
export type ProfileDetail = keyof typeof labels;

type Props = {
  uid: string | null;
  username: string;
  displayName: string;
  photo: string;
  bio: string;
  plan: AccessLabel;
  summaries: Record<ProfileDetail, string>;
  onEdit: () => void;
  onUsername: () => void;
  onOpen: (section: ProfileDetail) => void;
};

export function ProfileOverview({ uid, username, displayName, photo, bio, plan, summaries, onEdit, onUsername, onOpen }: Props) {
  const { colors } = useNotebook();
  const { fontScale, width } = useWindowDimensions();
  const compact = fontScale > 1.3 || width < 350;
  const size = compact ? 50 : 72;
  const action = { color: colors.accent, fontFamily: notebookFonts.semibold, fontSize: 17 };
  const secondary = { color: colors.muted, fontFamily: notebookFonts.body, fontSize: 16 };
  const row = (section: ProfileDetail, divider = true) => (
    <Pressable accessibilityRole="button" onPress={() => onOpen(section)}
      style={({ pressed }) => ({
        flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14,
        minHeight: 60, borderTopWidth: divider ? 1 : 0, borderColor: colors.rule,
        opacity: pressed ? 0.65 : 1,
      })}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontFamily: notebookFonts.semibold, color: colors.ink, fontSize: 19 }}>{labels[section]}</Text>
        <Text style={secondary}>{summaries[section]}</Text>
      </View>
      <ChevronRight size={17} color={colors.muted} />
    </Pressable>
  );
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 10, marginBottom: 6 }}>
      <View style={{ flexDirection: "row", gap: compact ? 10 : 16, alignItems: "center" }}>
        <ProfilePhoto uid={uid} reference={photo} initial={displayName.charAt(0).toUpperCase() || "L"}
          fallbackBackgroundColor={colors.accentSoft} fallbackTextColor={colors.accent}
          fallbackFontFamily={notebookFonts.semibold} contentFit="cover"
          style={{ width: size, height: size, borderRadius: size / 2 }} />
        <View style={{ flex: 1 }}>
          <AccountNameWithAccess name={displayIdentity({ username, nickname: displayName }, "Your profile")}
            plan={plan} fontSize={compact ? 23 : 28} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit profile" onPress={onEdit}
          style={{ minHeight: 48, minWidth: 48, justifyContent: "center", alignItems: "center" }}>
          <Pencil size={20} strokeWidth={1.7} color={colors.accent} />
        </Pressable>
      </View>
      {bio ? <Text style={{ fontFamily: notebookFonts.body, fontSize: 17, color: colors.ink }}>{bio}</Text> : null}
      {!username ? <Pressable onPress={onUsername} accessibilityRole="button"
        style={{ minHeight: 48, justifyContent: "center" }}><Text style={action}>Choose username</Text></Pressable> : null}
    </View>
    <View style={{ paddingHorizontal: 16, backgroundColor: colors.surface, borderRadius: 12, borderColor: colors.rule, borderWidth: 1 }}>
      {row("training", false)}
      {row("nutrition")}
      {row("sleep")}
    </View>
    <View>
      {row("body", false)}
      {row("units")}
      {row("health")}
    </View>
  </View>;
}
