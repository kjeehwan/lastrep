import {
  EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail, updatePassword,
  type Auth, type User,
} from "firebase/auth";

export function hasPassword(user: User) {
  return !!user.email && user.providerData.some(provider => provider.providerId === "password");
}

export function passwordError(current: string, next: string, confirmation: string) {
  if (!current) return "Enter your current password.";
  if (next.length < 6) return "Use at least 6 characters for your new password.";
  if (next === current) return "Choose a password different from your current one.";
  if (next !== confirmation) return "The new passwords don’t match. Enter them again.";
  return null;
}

function code(error: unknown) {
  return (error as { code?: string } | null)?.code;
}

function failure(error: unknown, updating = false) {
  switch (code(error)) {
    case "auth/too-many-requests": return "Too many attempts. Wait a while and try again.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements": return "Choose a stronger password and try again.";
    case "auth/network-request-failed": return updating
      ? "Couldn’t confirm the change. Reconnect and try signing in with the new password."
      : "Couldn’t connect. Check your connection and try again.";
    default: return "Couldn’t complete your request. Try again later.";
  }
}

// Keep the result identical for registered and unknown addresses.
export async function requestPasswordReset(auth: Auth, email: string) {
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (error) {
    if (code(error) !== "auth/user-not-found" && code(error) !== "auth/user-disabled") return failure(error);
  }
  return null;
}

export async function changePassword(auth: Auth, owner: User, current: string, next: string) {
  const changed = "Your account changed. Reopen Settings and try again.";
  if (auth.currentUser !== owner || !owner.email || !hasPassword(owner)) return changed;
  const email = owner.email;
  try {
    await reauthenticateWithCredential(owner, EmailAuthProvider.credential(email, current));
  } catch (error) {
    if (code(error) === "auth/wrong-password" || code(error) === "auth/invalid-credential") {
      return "Current password is incorrect. Try again.";
    }
    return failure(error);
  }
  if (auth.currentUser !== owner || owner.email !== email || !hasPassword(owner)) return changed;
  try {
    await updatePassword(owner, next);
    return auth.currentUser === owner ? null : changed;
  } catch (error) {
    return failure(error, true);
  }
}
