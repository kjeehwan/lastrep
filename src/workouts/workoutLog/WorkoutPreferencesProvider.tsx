import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { onAuthStateChanged, type User } from "firebase/auth";
import React, { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { auth } from "../../config/firebaseConfig";
import { showAppAlert } from "../../ui/appDialog";
import { createWorkoutPreferences } from "./workoutPreferences";

function forUser(user: User | null) {
  return createWorkoutPreferences(AsyncStorage, user?.uid ?? "", () => auth.currentUser === user,
    () => showAppAlert("Couldn’t save workout preferences", "Try your change again."));
}
const Preferences = createContext<ReturnType<typeof forUser> | null>(null);

export function WorkoutPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState(auth.currentUser);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  const preferences = React.useMemo(() => forUser(user), [user]);
  return <Preferences.Provider value={preferences}>{children}</Preferences.Provider>;
}

function usePreferences() {
  const preferences = useContext(Preferences);
  if (!preferences) throw Error("Missing workout preferences provider");
  return preferences;
}

const noFavorites: string[] = [];
const noRest: Record<string, number> = {};

export function useWorkoutFavorites(uid: string | null) {
  const { favorites, toggleFavorite, uid: owner } = usePreferences();
  const names = useSyncExternalStore(favorites.subscribe, favorites.snapshot, favorites.snapshot);
  useFocusEffect(useCallback(() => { void favorites.load(); }, [favorites]));
  const toggle = useCallback((name: string) => {
    if (uid && owner === uid && auth.currentUser?.uid === uid && !toggleFavorite(name)) {
      showAppAlert("Couldn’t load favorites", "Your saved favorites are unchanged. Try again.");
    }
  }, [uid, owner, toggleFavorite]);
  return { favoriteExercises: uid === owner ? names : noFavorites, toggle };
}

export function useWorkoutRest(uid: string | null) {
  const { rest, uid: owner } = usePreferences();
  const times = useSyncExternalStore(rest.subscribe, rest.snapshot, rest.snapshot);
  useFocusEffect(useCallback(() => { void rest.load(); }, [rest]));
  function save(name: string, seconds: number) {
    if (!uid || owner !== uid || auth.currentUser?.uid !== uid) return false;
    if (rest.edit(previous => ({ ...previous, [name.trim().toLowerCase()]: seconds }))) return true;
    showAppAlert("Couldn’t load rest times", "Your saved rest times are unchanged. Try again.");
    return false;
  }
  return { restPreferenceByName: uid === owner ? times : noRest, save };
}
