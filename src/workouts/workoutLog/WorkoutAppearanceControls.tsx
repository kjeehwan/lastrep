import { ChevronLeft } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { SharingInboxButton } from "../../sharing/SharingProvider";
import { notebookFonts, type NotebookColors } from "../../ui/notebook/tokens";

const target = { minWidth: 48, minHeight: 48, justifyContent: "center", alignItems: "center" } as const;

export function VersionF2Header({ colors, back, action, label, disabled }: {
  colors: NotebookColors; back: () => void; label: "Start timer" | "Finish";
  action?: () => void; disabled: boolean;
}) {
  return <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", paddingHorizontal: 6, paddingVertical: 6,
    borderBottomWidth: 1, borderBottomColor: colors.rule }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={target}>
      <ChevronLeft size={22} color={colors.ink} />
    </Pressable>
    <Text accessibilityRole="header" style={{ flexGrow: 1, fontFamily: notebookFonts.semibold, fontSize: 22, color: colors.ink }}>Workout</Text>
    <SharingInboxButton />
    {action && <Pressable accessibilityRole="button" onPress={action} disabled={disabled}
      style={[target, { paddingHorizontal: 10, marginLeft: 4 }]}>
      <Text style={{ fontFamily: notebookFonts.semibold, color: colors.accent, fontSize: 18 }}>{label}</Text>
    </Pressable>}
  </View>;
}
