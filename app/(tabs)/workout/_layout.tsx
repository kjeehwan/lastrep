import { Stack } from "expo-router";
import React from "react";
import { useOverlayPalette, NotebookProvider } from "../../../src/ui/notebook/Notebook";
import { useNotebookStatusBar } from "../../../src/ui/notebook/useNotebookStatusBar";

function NotebookRoutes() {
  useNotebookStatusBar();
  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function WorkoutLayout() {
  return <NotebookProvider palette={useOverlayPalette()}><NotebookRoutes /></NotebookProvider>;
}
