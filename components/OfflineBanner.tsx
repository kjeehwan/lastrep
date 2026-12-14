import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { useSegments } from "expo-router";
import { X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useOfflineStatus } from "../src/hooks/useOfflineStatus";
import { offlineBannerLayout } from "../src/ui/notebook/navigationGeometry";

const TabNotice = React.createContext<React.ReactNode>(null);

export function TabOfflineBanner() {
  return React.useContext(TabNotice);
}

export function OfflineBannerProvider({ children }: React.PropsWithChildren) {
  const inTabs = useSegments()[0] === "(tabs)";
  const notice = useOfflineBanner(inTabs);
  return (
    <TabNotice.Provider value={inTabs ? notice : null}>
      {children}
      {!inTabs && notice}
    </TabNotice.Provider>
  );
}

// Share dismissal across routes. The tab bar already accounts for the bottom inset.
function useOfflineBanner(inTabs: boolean) {
  const { isOffline, ready } = useOfflineStatus();
  const insets = useSafeAreaInsets();
  const [dismissed, setDismissed] = React.useState(false);
  const mountedRef = React.useRef(false);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  React.useEffect(() => {
    if (isOffline || !dismissed) return;
    const timer = setTimeout(() => {
      if (mountedRef.current) {
        setDismissed(false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [dismissed, isOffline]);

  if (!ready || !isOffline || dismissed) {
    return null;
  }

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="You are offline. Dismiss message"
      onPress={() => setDismissed(true)} style={[styles.banner, offlineBannerLayout(inTabs, insets)]}>
      <Text style={styles.title}>You are offline</Text>
      <X size={20} color="#fff" accessible={false} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(163, 53, 53, 0.96)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.18)",
  },
  title: {
    flex: 1,
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
});
