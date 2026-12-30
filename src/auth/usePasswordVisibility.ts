import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState, Platform } from "react-native";

export function usePasswordVisibility() {
  const [visible, setVisible] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    const mask = () => setVisible(null);
    const state = AppState.addEventListener("change", next => {
      if (next !== "active") mask();
    });
    const blur = Platform.OS === "android" ? AppState.addEventListener("blur", mask) : undefined;
    return () => {
      state.remove();
      blur?.remove();
      mask();
    };
  }, []));
  return [visible, setVisible] as const;
}
