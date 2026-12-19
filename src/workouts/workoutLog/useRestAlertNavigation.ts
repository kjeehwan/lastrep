import { usePathname, useRootNavigationState, useRouter } from "expo-router";
import { useLinkingURL } from "expo-linking";
import { onAuthStateChanged } from "firebase/auth";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { auth } from "../../config/firebaseConfig";
import { requestRestAlertWorkout, restAlertLinkToken, type RestAlertWorkout } from "./restAlertLink";
import { restAlertsNative } from "./restAlertsNative";

export function useRestAlertNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const navigationKey = useRootNavigationState()?.key;
  const linkToken = restAlertLinkToken(useLinkingURL() ?? "");
  const [uid, setUid] = useState<string | null>();
  const [tap, setTap] = useState<{ token: string; workout: RestAlertWorkout | null } | null>(null);
  const latestToken = useRef<string | null>(null);
  const handledTap = useRef<string | null>(null);

  useEffect(() => {
    if (!restAlertsNative?.getWorkoutForTap) return;
    return onAuthStateChanged(auth, user => setUid(user?.uid ?? null));
  }, []);

  const receiveTap = useCallback((token: string | null) => {
    const native = restAlertsNative;
    if (!native?.getWorkoutForTap || !token || token === latestToken.current || token === handledTap.current) return;
    latestToken.current = token;
    void native.getWorkoutForTap(token).catch(() => null).then(workout => {
      if (latestToken.current === token) setTap({ token, workout });
    });
  }, []);

  useEffect(() => {
    receiveTap(linkToken);
  }, [linkToken, receiveTap]);

  useEffect(() => {
    const native = restAlertsNative;
    if (!native?.takePendingTap) return;
    let alive = true;
    const readActivityTap = () => {
      void native.takePendingTap!().then(token => {
        if (alive) receiveTap(token);
      }).catch(() => undefined);
    };
    readActivityTap();
    const focus = AppState.addEventListener("focus", readActivityTap);
    const state = AppState.addEventListener("change", next => {
      if (next === "active") readActivityTap();
    });
    return () => { alive = false; focus.remove(); state.remove(); };
  }, [receiveTap]);

  useEffect(() => {
    if (!tap || tap.token !== latestToken.current || tap.token === handledTap.current || !navigationKey || uid === undefined || pathname === "/") return;
    handledTap.current = tap.token;
    if (!uid || auth.currentUser?.uid !== uid || pathname.startsWith("/auth/") || pathname === "/onboarding") return;
    if (tap.workout?.uid === uid) requestRestAlertWorkout(tap.token, tap.workout);
    router.navigate({ pathname: "/(tabs)/workout/log", params: { restAlert: tap.token } });
  }, [navigationKey, pathname, router, tap, uid]);
}
