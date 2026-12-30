import { Stack } from "expo-router";
import React from "react";
import { useOverlayPalette, NotebookProvider } from "../../../src/ui/notebook/Notebook";
import { useNotebookStatusBar } from "../../../src/ui/notebook/useNotebookStatusBar";
import { WorkoutPreferencesProvider } from "../../../src/workouts/workoutLog/WorkoutPreferencesProvider";

function NotebookRoutes() {
  useNotebookStatusBar();
  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function WorkoutLayout() {
  return <NotebookProvider palette={useOverlayPalette()}>
    <WorkoutPreferencesProvider><NotebookRoutes /></WorkoutPreferencesProvider>
  </NotebookProvider>;
}
