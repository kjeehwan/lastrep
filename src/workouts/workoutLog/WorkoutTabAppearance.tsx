import { createContext, useContext, useLayoutEffect } from "react";

// The tab navigator owns the bar. Only the focused workout editor requests its palette.
export const WorkoutTabAppearance = createContext<(active: boolean) => void>(() => {});

export function useWorkoutTabAppearance(active: boolean) {
  const setActive = useContext(WorkoutTabAppearance);
  useLayoutEffect(() => {
    if (!active) return;
    setActive(true);
    return () => setActive(false);
  }, [active, setActive]);
}
