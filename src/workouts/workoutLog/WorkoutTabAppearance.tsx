import { applicationId, nativeBuildVersion } from "expo-application";
import { onAuthStateChanged, type Auth } from "firebase/auth";
import { useEffect, useState } from "react";
import { hasRedesignedEntry, isWorkoutPilot } from "./workoutAppearance";

export function useWorkoutPilot(auth: Auth, entry: boolean) {
  const [uid, setUid] = useState(auth.currentUser?.uid ?? null);
  useEffect(() => onAuthStateChanged(auth, user => setUid(user?.uid ?? null)), [auth]);
  const signedIn = uid && auth.currentUser?.uid === uid;
  const project = auth.app.options.projectId;
  if (__DEV__) {
    return (entry || !!signedIn) && applicationId === "com.kjeehwan.lastrep.dev"
      && project?.startsWith("demo-") === true && !!auth.emulatorConfig;
  }
  if (auth.emulatorConfig) return false;
  if (entry) return hasRedesignedEntry(applicationId, project, nativeBuildVersion);
  return !!signedIn && isWorkoutPilot(uid, applicationId, project,
    nativeBuildVersion, process.env.EXPO_PUBLIC_WORKOUT_V58_PILOT);
}
