import { notebookTabBarHeight, usesNotebookDesign } from "../../src/ui/notebook/navigationGeometry";
import { Ionicons } from "@expo/vector-icons";
import { Tabs, usePathname } from "expo-router";
import { BottomTabBar } from "expo-router/js-tabs";
import { TabOfflineBanner } from "../../components/OfflineBanner";
import { onAuthStateChanged } from "firebase/auth";
import React, { useEffect, useRef } from "react";
import { AppState, Platform, Text, TouchableOpacity, useWindowDimensions, type TouchableOpacityProps } from "react-native";
import { useColorScheme } from "../../hooks/use-color-scheme";
import { notebookDark, notebookPaper, notebookFonts } from "../../src/ui/notebook/tokens";
import { NotebookTabIcon } from "../../src/ui/notebook/NotebookTabIcon";
import { useOverlayPalette } from "../../src/ui/notebook/Notebook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { auth } from "../../src/config/firebaseConfig";
import { useOfflineStatus } from "../../src/hooks/useOfflineStatus";
import { getProfileLeaveGuard, leaveProfileForTab, type ProfileTab } from "../../src/profile/leaveGuard";
import { autoSyncBodyComposition } from "../../src/bodyComposition/bodyComposition";
import { createBodySyncSession } from "../../src/bodyComposition/bodySyncSession";
import { autoSyncSleepFromHealthConnectIfEligible } from "../../src/sleep/sleep";
import { showAppDialog } from "../../src/ui/appDialog";
import { scheduleAfterInteractions } from "../../src/utils/scheduleAfterInteractions";

export const unstable_settings = { anchor: "home" };

function createProfileTabLeaveListener(targetName: ProfileTab) {
  return ({ navigation }: { navigation: { getState: () => { index: number; routes: { name: string }[] } } }) => ({
    tabPress: (event: { preventDefault: () => void }) => {
      const state = navigation.getState();
      const activeRoute = state.routes[state.index];
      if (activeRoute?.name !== "profile/index") return;
      const guard = getProfileLeaveGuard();
      if (guard.isSaving?.()) {
        event.preventDefault();
        return;
      }
      if (!guard.hasUnsavedChanges) return;
      event.preventDefault();
      showAppDialog({
        title: "Unsaved changes",
        message: "Save your Profile changes before leaving?",
        buttonLayout: "vertical",
        buttons: [
          {
            text: "Save and leave",
            variant: "primary",
            role: "default",
            onPress: () => void leaveProfileForTab(guard, targetName, "save"),
          },
          {
            text: "Discard and leave",
            variant: "secondary",
            role: "destructive",
            onPress: () => void leaveProfileForTab(guard, targetName, "discard"),
          },
          { text: "Keep editing", role: "cancel" },
        ],
      });
    },
  });
}

export default function TabsLayout() {
  const pathname = usePathname();
  const notebook = usesNotebookDesign(pathname);
  const overlayPalette = useOverlayPalette();
  const scheme = useColorScheme();
  const paper = overlayPalette ?? (scheme === "dark" ? notebookDark : notebookPaper);
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 12) + (notebook ? 8 : 0);
  const { isOffline, ready } = useOfflineStatus();

  useEffect(() => {
    if (Platform.OS !== "android" || !ready || isOffline) return;
    let session: ReturnType<typeof createBodySyncSession> | undefined;
    const unsubscribe = onAuthStateChanged(auth, user => {
      session?.close();
      session = undefined;
      if (!user) return;
      session = createBodySyncSession(user.uid, () => auth.currentUser?.uid === user.uid, autoSyncBodyComposition);
      if (AppState.currentState === "active" || AppState.currentState == null) session.activate();
    });
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") session?.activate();
      else session?.cancelPending();
    });
    return () => {
      session?.close();
      subscription.remove();
      unsubscribe();
    };
  }, [ready, isOffline]);

  const inFlightRef = useRef(false);
  const syncTaskRef = useRef<{ cancel: () => void } | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user || isOffline || inFlightRef.current) return;
      syncTaskRef.current?.cancel();
      const task = scheduleAfterInteractions(() => {
        inFlightRef.current = true;
        void autoSyncSleepFromHealthConnectIfEligible(user.uid, { minIntervalMinutes: 30 }).finally(
          () => {
            inFlightRef.current = false;
          }
        );
      });
      syncTaskRef.current = task;
    });
    return () => {
      syncTaskRef.current?.cancel();
      unsub();
    };
  }, [isOffline]);

  return (
    <Tabs
      backBehavior="initialRoute"
      tabBar={props => <><TabOfflineBanner /><BottomTabBar {...props} /></>}
      screenOptions={({ route }) => ({
        headerShown: false,
        lazy: false,
        freezeOnBlur: true,
        tabBarStyle: {
          backgroundColor: notebook ? paper.canvas : "#0d0d1a",
          borderTopColor: notebook ? paper.rule : "rgba(255,255,255,0.08)",
          height: notebook ? notebookTabBarHeight(insets.bottom, fontScale) : 60 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 8,
        },
        tabBarActiveTintColor: overlayPalette ? paper.accent : notebook ? paper.ink : "#7b61ff",
        tabBarInactiveTintColor: notebook ? paper.muted : "#888",
        tabBarLabelStyle: notebook ? { fontFamily: notebookFonts.body, fontSize: 13 } : undefined,
        tabBarLabel: notebook && fontScale >= 1.5 ? ({ color, children }) => (
          <Text numberOfLines={1} adjustsFontSizeToFit
            style={{ fontFamily: notebookFonts.body, fontSize: 13, textAlign: "center", color }}>
            {children}
          </Text>
        ) : undefined,
        tabBarActiveBackgroundColor: "transparent",
        tabBarInactiveBackgroundColor: "transparent",
        // React Navigation permits nullable press handlers; TouchableOpacity does not.
        tabBarButton: (props) => <TouchableOpacity {...(props as TouchableOpacityProps)} activeOpacity={0.8} />,
        tabBarIcon: ({ color, size, focused }) => {
          if (notebook) return <NotebookTabIcon name={route.name} color={color} focused={focused} />;
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            home: "home-outline",
            nutrition: "restaurant-outline",
            workout: "barbell-outline",
            "sleep/index": "moon-outline",
            "profile/index": "person-outline",
          };
          return (
            <Ionicons
              name={icons[route.name] || "ellipse-outline"}
              size={size}
              color={typeof color === "string" ? color : paper.ink}
            />
          );
        },
      })}
    >
      <Tabs.Screen name="index" options={{ href: null, tabBarStyle: { display: "none" } }} />
      <Tabs.Screen name="home" options={{ title: "Home" }} listeners={createProfileTabLeaveListener("home")} />
      <Tabs.Screen
        name="workout"
        options={{ title: "Workout" }}
        listeners={createProfileTabLeaveListener("workout")}
      />
      <Tabs.Screen name="nutrition" options={{ title: "Nutrition" }} listeners={createProfileTabLeaveListener("nutrition")} />
      <Tabs.Screen name="sleep/index" options={{ title: "Sleep" }} listeners={createProfileTabLeaveListener("sleep/index")} />
      <Tabs.Screen name="settings/index" options={{ href: null }} />
      <Tabs.Screen name="community/index" options={{ href: null }} />
      <Tabs.Screen name="profile/index" options={{ title: "Profile" }} />
    </Tabs>
  );
}
