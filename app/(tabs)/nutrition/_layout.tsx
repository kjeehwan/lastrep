import { Stack } from "expo-router";
import React, { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/src/config/firebaseConfig";
import { MealSelectionProvider } from "@/src/nutrition/MealSelectionProvider";
import { NotebookProvider, useOverlayPalette } from "../../../src/ui/notebook/Notebook";
import { useNotebookStatusBar } from "../../../src/ui/notebook/useNotebookStatusBar";

function NutritionRoutes() {
  useNotebookStatusBar();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="meal/[section]" />
      <Stack.Screen name="meal/search" />
    </Stack>
  );
}

export default function NutritionLayout() {
  const [owner, setOwner] = useState(auth.currentUser?.uid);
  useEffect(() => onAuthStateChanged(auth, user => setOwner(user?.uid)), []);
  return <NotebookProvider palette={useOverlayPalette()}>
    <MealSelectionProvider key={owner ?? "signed-out"}><NutritionRoutes /></MealSelectionProvider>
  </NotebookProvider>;
}

