import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import {
  GoogleAuthProvider,
  UserCredential,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  getAdditionalUserInfo,
  signInWithCredential,
} from "firebase/auth";
import React, { useCallback, useEffect, useState } from "react";
import { BackHandler, Keyboard } from "react-native";
import { AuthNotebookForm } from "./AuthNotebookForm";
import { requestGoogleIdToken } from "./googleSignIn";
import { useAuthRequest } from "./useAuthRequest";
import { type AuthMode, switchAuthMode, validateAuthFields } from "./authPresentation";
import { NotebookProvider, useOverlayPalette } from "../ui/notebook/Notebook";
import { auth } from "../config/firebaseConfig";
import { createOnboardingUser, resolveOnboardingDestination } from "../onboarding/onboardingService";
import { buildDefaultUserDoc, getDecisionUsage, getUserData, saveUserData } from "../userData";

export function AuthScreen({ initialMode }: { initialMode: AuthMode }) {
  return <NotebookProvider palette={useOverlayPalette()}><AuthContent initialMode={initialMode} /></NotebookProvider>;
}

function AuthContent({ initialMode }: { initialMode: AuthMode }) {
  const [fields, setFields] = useState({ mode: initialMode, email: "", password: "" });
  const { mode, email, password } = fields;
  const { active, error, setError, run } = useAuthRequest(mode);
  const router = useRouter();

  // Both entry routes keep their original caller beneath a single auth screen.
  const switchMode = useCallback(() => {
    if (active) return;
    Keyboard.dismiss();
    setError(null);
    setFields(switchAuthMode);
  }, [active, setError]);

  useFocusEffect(useCallback(() => {
    if (mode === initialMode) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      switchMode();
      return true;
    });
    return () => back.remove();
  }, [initialMode, mode, switchMode]));

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      scopes: ["profile", "email"],
      offlineAccess: true,
    });
  }, []);

  const handleEmail = () => run("email", async () => {
    const authenticate = mode === "sign-up" ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
    const credential = await authenticate(auth, email.trim(), password);
    await finalizeSession(credential, mode === "sign-up");
  }, validateAuthFields(mode, email, password));

  const finalizeSession = async (userCredential: UserCredential, isNewUser: boolean) => {
    const userToken = await userCredential.user.getIdToken();
    await AsyncStorage.setItem("userToken", userToken);

    const tzOffsetMinutes = new Date().getTimezoneOffset();
    const data = isNewUser ? null : await getUserData(userCredential.user.uid);
    if (!data) {
      const destination = await createOnboardingUser(
        userCredential.user.uid,
        buildDefaultUserDoc({
          email: userCredential.user.email,
          name:
            userCredential.user.displayName ||
            userCredential.user.email?.split("@")[0] ||
            "New User",
        }, new Date(), tzOffsetMinutes)
      );
      await AsyncStorage.setItem("isSignedUp", "true");
      router.replace(destination);
    } else {
      const normalized = getDecisionUsage(data, new Date(), tzOffsetMinutes);
      await saveUserData(userCredential.user.uid, {
        usage: { decisions: normalized },
      });
      router.replace(await resolveOnboardingDestination(userCredential.user.uid, data));
    }
  };

  const handleGooglePress = () => run("google", async () => {
    const idToken = await requestGoogleIdToken(GoogleSignin);
    const credential = GoogleAuthProvider.credential(idToken);
    const userCredential = await signInWithCredential(auth, credential);
    const isNewRegistration = mode === "sign-up" && getAdditionalUserInfo(userCredential)?.isNewUser === true;
    await finalizeSession(userCredential, isNewRegistration);
  });

  return <AuthNotebookForm key={mode} mode={mode} email={email} password={password}
    onEmailChange={value => { setFields(current => ({ ...current, email: value })); setError(null); }}
    onPasswordChange={value => { setFields(current => ({ ...current, password: value })); setError(null); }}
    onSubmit={() => { void handleEmail(); }} onGoogle={() => { void handleGooglePress(); }}
    onSwitch={switchMode} active={active} error={error} />;
}
