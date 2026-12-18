import AsyncStorage from "@react-native-async-storage/async-storage";
import { applicationId, nativeBuildVersion } from "expo-application";
import type { Auth } from "firebase/auth";
import { Check, ChevronLeft, PanelsTopLeft } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, ScrollView, Text, View } from "react-native";
import { NotebookModal } from "../../ui/notebook/NotebookModal";
import { SharingInboxButton } from "../../sharing/SharingProvider";
import { notebookFonts, type NotebookColors } from "../../ui/notebook/tokens";
import { appearanceKey, isWorkoutPilot, prefersWorkoutPilot } from "./workoutAppearance";

export function workoutAppearanceKey(auth: Auth, uid: string | null) {
  if (!uid || auth.currentUser?.uid !== uid) return null;
  const project = auth.app.options.projectId;
  const demo = __DEV__ && applicationId === "com.kjeehwan.lastrep.dev"
    && project?.startsWith("demo-") === true && !!auth.emulatorConfig;
  const pilot = !__DEV__ && !auth.emulatorConfig && isWorkoutPilot(uid, applicationId, project,
    nativeBuildVersion, process.env.EXPO_PUBLIC_WORKOUT_V58_PILOT);
  return appearanceKey(uid, demo || pilot);
}

export function useWorkoutAppearance(auth: Auth, uid: string | null, editor: boolean) {
  const key = workoutAppearanceKey(auth, uid);
  const [choice, setChoice] = useState<{ key: string; versionF2: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const epoch = useRef(0);
  const [previousKey, setPreviousKey] = useState(key);
  if (previousKey !== key) {
    setPreviousKey(key);
    setChoice(null);
    setOpen(false);
    setError("");
  }
  if (!editor && open) setOpen(false);
  useEffect(() => {
    const id = ++epoch.current;
    busy.current = false;
    if (!key) return;
    void AsyncStorage.getItem(key).catch(() => null).then(value => {
      if (id === epoch.current) setChoice({ key, versionF2: prefersWorkoutPilot(value) });
    });
    return () => { epoch.current = id + 1; };
  }, [key]);
  const enabled = editor && !!key && choice?.key === key;
  const close = () => { if (!busy.current) setOpen(false); };
  const select = async (versionF2: boolean) => {
    if (!enabled || busy.current || auth.currentUser?.uid !== uid) return;
    if (choice.versionF2 === versionF2) return close();
    const id = epoch.current;
    busy.current = true;
    try {
      await AsyncStorage.setItem(key, versionF2 ? "F3" : "current");
      if (id !== epoch.current || auth.currentUser?.uid !== uid) return;
      setChoice({ key, versionF2 });
      setOpen(false);
    } catch {
      if (id === epoch.current) setError("Couldn’t save your choice. Try again.");
    } finally {
      if (id === epoch.current) busy.current = false;
    }
  };
  return { enabled, preferredF2: !!key && choice?.key === key && choice.versionF2, versionF2: enabled && choice.versionF2, open: enabled && open, error, select, close,
    show: () => { Keyboard.dismiss(); setError(""); setOpen(true); } };
}

type Appearance = ReturnType<typeof useWorkoutAppearance>;
const target = { minWidth: 48, minHeight: 48, justifyContent: "center", alignItems: "center" } as const;

export function AppearanceButton({ appearance, colors, disabled }: {
  appearance: Appearance; colors: NotebookColors; disabled: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel="Workout appearance" style={target}
    disabled={disabled} onPress={appearance.show}>
    <PanelsTopLeft size={22} strokeWidth={1.6} color={colors.ink} />
  </Pressable>;
}

export function VersionF2Header({ colors, back, action, label, disabled, appearance }: {
  colors: NotebookColors; back: () => void; label: "Start" | "Finish";
  action?: () => void; disabled: boolean; appearance: Appearance;
}) {
  return <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", paddingHorizontal: 6, paddingVertical: 6,
    borderBottomWidth: 1, borderBottomColor: colors.rule }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={target}>
      <ChevronLeft size={22} color={colors.ink} />
    </Pressable>
    <Text accessibilityRole="header" style={{ flexGrow: 1, fontFamily: notebookFonts.semibold, fontSize: 20, color: colors.ink }}>Workout</Text>
    <AppearanceButton appearance={appearance} colors={colors} disabled={disabled} />
    <SharingInboxButton />
    {action && <Pressable accessibilityRole="button" onPress={action} disabled={disabled}
      style={[target, { paddingHorizontal: 10, marginLeft: 4 }]}>
      <Text style={{ fontFamily: notebookFonts.semibold, color: colors.accent, fontSize: 17 }}>{label}</Text>
    </Pressable>}
  </View>;
}

export function WorkoutAppearanceSheet({ appearance, colors }: { appearance: Appearance; colors: NotebookColors }) {
  if (!appearance.open) return null;
  return <NotebookModal visible transparent animationType="fade" onRequestClose={appearance.close}>
    <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: colors.overlay }}>
      <ScrollView style={{ flexGrow: 0, width: "100%", maxWidth: 560, alignSelf: "center",
        backgroundColor: colors.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18 }}
        contentContainerStyle={{ padding: 20 }}>
        <Text accessibilityRole="header" style={{ fontSize: 21, fontFamily: notebookFonts.semibold, color: colors.ink, marginBottom: 12 }}>Workout appearance</Text>
        {["Current", "Version F3"].map((label, index) => {
          const checked = appearance.versionF2 === (index === 1);
          return <Pressable key={label} accessibilityRole="radio" accessibilityState={{ checked }}
            onPress={() => void appearance.select(index === 1)}
            style={{ flexDirection: "row", minHeight: 54, alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderColor: colors.rule }}>
            <Text style={{ fontSize: 18, fontFamily: notebookFonts.body, color: colors.ink }}>{label}</Text>
            {checked && <Check color={colors.accent} size={22} />}
          </Pressable>;
        })}
        {!!appearance.error && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{appearance.error}</Text>}
      </ScrollView>
    </View>
  </NotebookModal>;
}
