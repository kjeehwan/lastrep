import React, { createContext, useContext, useState, useSyncExternalStore } from "react";
import { createMealSelections, mealSelectionKey } from "./mealSelections";

const SelectionContext = createContext<ReturnType<typeof createMealSelections> | null>(null);

export function MealSelectionProvider({ children }: { children: React.ReactNode }) {
  const [session] = useState(createMealSelections);
  return <SelectionContext.Provider value={session}>{children}</SelectionContext.Provider>;
}

function useSelectionSession() {
  const session = useContext(SelectionContext);
  if (!session) throw new Error("Food selection requires the Nutrition stack");
  return session;
}

export function usePendingMealSections() {
  const session = useSelectionSession();
  return useSyncExternalStore(session.subscribe, session.pendingSections, session.pendingSections);
}

export function useMealSelections(date: string, section: string) {
  const session = useSelectionSession();
  const key = mealSelectionKey(date, section);
  const read = () => session.read(key);
  const state = useSyncExternalStore(session.subscribe, read, read);
  return { session, key, ...state };
}
