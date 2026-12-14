import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { StatusBar } from "react-native";
import { useNotebook } from "./Notebook";

export function useNotebookStatusBar() {
  const { dark } = useNotebook();
  useFocusEffect(useCallback(() => {
    const entry = StatusBar.pushStackEntry({ barStyle: dark ? "light-content" : "dark-content" });
    return () => StatusBar.popStackEntry(entry);
  }, [dark]));
}
