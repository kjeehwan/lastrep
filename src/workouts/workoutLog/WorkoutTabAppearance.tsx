import { applicationId, nativeBuildVersion } from "expo-application";
import { onAuthStateChanged, type Auth } from "firebase/auth";
import { useEffect, useState } from "react";
import { isWorkoutPilot } from "./workoutAppearance";

export function useWorkoutPilot(auth: Auth) {
  const [uid, setUid] = useState(auth.currentUser?.uid ?? null);
  useEffect(() => onAuthStateChanged(auth, user => setUid(user?.uid ?? null)), [auth]);
  if (!uid || auth.currentUser?.uid !== uid) return false;
  const project = auth.app.options.projectId;
  if (__DEV__) {
    return applicationId === "com.kjeehwan.lastrep.dev"
      && project?.startsWith("demo-") === true && !!auth.emulatorConfig;
  }
  return !auth.emulatorConfig && isWorkoutPilot(uid, applicationId, project,
    nativeBuildVersion, process.env.EXPO_PUBLIC_WORKOUT_V58_PILOT);
}
