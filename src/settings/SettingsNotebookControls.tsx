import React, { type ReactNode } from "react";
import { Platform, Pressable, Switch, Text, View, useWindowDimensions } from "react-native";
import { ChevronRight } from "lucide-react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useNotebook } from "../ui/notebook/Notebook";
import { notebookFonts, notebookHeadingFont } from "../ui/notebook/tokens";

export function SettingsSwitch({ label, value, disabled, dimmed, onValueChange }: {
  label: string;
  value: boolean;
  disabled: boolean;
  dimmed?: boolean;
  onValueChange: (enabled: boolean) => void;
}) {
  const { colors, dark } = useNotebook();
  const thumb = colors.pilot && dark ? colors.ink : colors.surface;
  // Size the native control itself so its drag gesture and accessibility target stay together.
  return <View style={{ minWidth: 64, minHeight: 48, alignItems: "center", justifyContent: "center", opacity: dimmed ? 0.45 : 1 }}>
    <Switch accessibilityLabel={label} value={value} disabled={disabled} onValueChange={onValueChange}
      trackColor={{ false: colors.border, true: colors.accent }} thumbColor={thumb}
      ios_backgroundColor={colors.border} hitSlop={Platform.OS === "ios" ? 9 : undefined}
      style={{ minHeight: Platform.OS === "android" ? 48 : undefined, transform: [{ scale: 1.2 }] }}
    />
  </View>;
}

export function SettingsSection({ title, first = false, children }: { title: string; first?: boolean; children: ReactNode }) {
  const { colors } = useNotebook();
  return <View style={{ gap: 8, borderTopWidth: first ? 0 : 1, borderTopColor: colors.rule, paddingTop: first ? 0 : 40 }}>
    <Text accessibilityRole="header" style={{ fontFamily: notebookFonts.editorial, fontSize: 24, color: colors.ink }}>{title}</Text>{children}
  </View>;
}

/** Only the Settings list adopts the pilot hierarchy. Workout also uses SettingsSection. */
export function SettingsGroup({ title, featured, children }: {
  title: string; featured?: boolean; children: ReactNode;
}) {
  const { colors } = useNotebook();
  if (!colors.pilot) return <SettingsSection title={title}>{children}</SettingsSection>;
  return <View style={{ gap: 6 }}>
    <Text accessibilityRole="header" style={{ fontFamily: notebookHeadingFont(colors), fontSize: 19, color: colors.ink }}>
      {title}
    </Text>
    <View style={featured ? {
      paddingHorizontal: 14, backgroundColor: colors.surface, borderRadius: 12,
      borderWidth: 1, borderColor: colors.rule,
    } : undefined}>{children}</View>
  </View>;
}

export function SettingsText({ children, live = false }: { children: ReactNode; live?: boolean }) {
  const { colors } = useNotebook();
  return <Text accessibilityLiveRegion={live ? "polite" : undefined} style={{ color: colors.muted, fontFamily: notebookFonts.body, fontSize: 16, lineHeight: 22 }}>{children}</Text>;
}

export function SettingsRow({ divided, icon, label, labelAccessory, control, children, value, onPress, disabled = false, strong = false, destructive = false }: { divided?: boolean; icon: ReactNode; label: string; labelAccessory?: ReactNode; control?: ReactNode; children?: ReactNode; value?: string; onPress?: () => void; disabled?: boolean; strong?: boolean; destructive?: boolean }) {
  const { colors } = useNotebook();
  const large = useWindowDimensions().fontScale >= 1.5;
  const content = <>
    <View style={{ width: 24, minHeight: 24, alignItems: "center", justifyContent: "center" }}>{icon}</View>
    <View style={{ flex: 1, gap: 8 }}><View style={{ flexDirection: "row", alignItems: "center" }}><Text style={{ flexShrink: 1, color: destructive ? colors.danger : colors.ink, fontFamily: strong ? notebookFonts.semibold : notebookFonts.body, fontSize: 18 }}>{label}</Text>{labelAccessory}</View>{large && value ? <SettingsText>{value}</SettingsText> : null}{children}</View>
    {control}
    {!large && value ? <Text style={{ flexShrink: 1, textAlign: "right", color: colors.muted, fontFamily: notebookFonts.body, fontSize: 16 }}>{value}</Text> : null}
    {onPress ? <ChevronRight size={18} strokeWidth={1.5} color={destructive ? colors.danger : colors.muted} /> : null}
  </>;
  const style = { ...(divided && colors.pilot && { borderTopWidth: 1, borderTopColor: colors.rule }), flexDirection: "row" as const, alignItems: children && !control ? "flex-start" as const : "center" as const, gap: 12, minHeight: 56, paddingVertical: 4, opacity: disabled ? 0.5 : 1 };
  return onPress ? <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={onPress} style={style}>{content}</Pressable> : <View style={style}>{content}</View>;
}

export function SettingsAction({ label, onPress, disabled = false, primary = false, destructive = false }: { label: string; onPress: () => void; disabled?: boolean; primary?: boolean; destructive?: boolean }) {
  const { colors } = useNotebook();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ minHeight: 48, padding: 12, alignItems: "center", justifyContent: "center", borderRadius: 6, borderWidth: 1, borderColor: destructive ? colors.danger : primary ? colors.primary : colors.border, backgroundColor: primary ? colors.primary : colors.surface, opacity: disabled ? 0.5 : 1 }}>
    <Text style={{ color: destructive ? colors.danger : primary ? colors.onPrimary : colors.ink, textAlign: "center", fontFamily: notebookFonts.semibold, fontSize: 16 }}>{label}</Text>
  </Pressable>;
}

/** Matches the approved version-row drawing, including its filled dot. */
export function SettingsVersionIcon() {
  const { colors } = useNotebook();
  return <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><Circle cx={12} cy={12} r={9} /><Circle cx={12} cy={7.5} r={1.1} fill={colors.ink} stroke="none" /><Path d="M12 11.5v5" /></Svg>;
}
