import { beforeEach, expect, it, vi } from "vitest";
import { reauthenticateWithCredential, sendPasswordResetEmail, updatePassword, type Auth, type User } from "firebase/auth";
import { changePassword, hasPassword, passwordError, requestPasswordReset } from "./passwordManagement";
import { emailError } from "./authPresentation";

vi.mock("firebase/auth", () => ({
  EmailAuthProvider: { credential: (email: string, password: string) => ({ email, password }) },
  reauthenticateWithCredential: vi.fn(), sendPasswordResetEmail: vi.fn(), updatePassword: vi.fn(),
}));

const owner = { uid: "fixture", email: "test@example.invalid", providerData: [{ providerId: "password" }] } as User;
let auth: Auth;
beforeEach(() => {
  vi.resetAllMocks();
  auth = { currentUser: owner } as Auth;
});

it("uses the same reset confirmation regardless of account existence", async () => {
  expect(emailError("   ")).toBeTruthy();
  expect(emailError("bad")).toBeTruthy();
  expect(await requestPasswordReset(auth, " test@example.invalid ")).toBeNull();
  expect(sendPasswordResetEmail).toHaveBeenCalledWith(auth, owner.email);
  for (const code of ["auth/user-not-found", "auth/user-disabled"]) {
    vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce({ code });
    expect(await requestPasswordReset(auth, owner.email!)).toBeNull();
  }
});

it("keeps service errors private and allows retry", async () => {
  vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce({ code: "auth/network-request-failed", message: "private" });
  expect(await requestPasswordReset(auth, owner.email!)).toContain("connection");
  vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce({ code: "auth/too-many-requests" });
  expect(await requestPasswordReset(auth, owner.email!)).toContain("Wait");
  expect(await requestPasswordReset(auth, owner.email!)).toBeNull();
});

it("checks all fields and preserves spaces in passwords", () => {
  expect(passwordError("", "abcdef", "abcdef")).toContain("current");
  expect(passwordError("prior", "abc", "abc")).toContain("6");
  expect(passwordError("abcdef", "abcdef", "abcdef")).toContain("different");
  expect(passwordError("prior", "abcdef ", "abcdef")).toContain("match");
  expect(passwordError("prior", "abcdef ", "abcdef ")).toBeNull();
});

it("allows linked email accounts but never changes Google-only credentials", async () => {
  const google = { ...owner, providerData: [{ ...owner.providerData[0], providerId: "google.com" }] };
  expect(hasPassword(google)).toBe(false);
  expect(hasPassword({ ...owner, providerData: [...google.providerData, ...owner.providerData] })).toBe(true);
  await changePassword({ currentUser: google } as Auth, google, "prior", "abcdef");
  expect(reauthenticateWithCredential).not.toHaveBeenCalled();
  expect(updatePassword).not.toHaveBeenCalled();
});

it("reauthenticates with the current password, then updates only the same user", async () => {
  vi.mocked(reauthenticateWithCredential).mockRejectedValueOnce({ code: "auth/invalid-credential" });
  expect(await changePassword(auth, owner, "wrong", "abcdef")).toContain("incorrect");
  expect(updatePassword).not.toHaveBeenCalled();
  expect(await changePassword(auth, owner, "prior", "abcdef")).toBeNull();
  expect(reauthenticateWithCredential).toHaveBeenLastCalledWith(owner, { email: owner.email, password: "prior" });
  expect(updatePassword).toHaveBeenCalledExactlyOnceWith(owner, "abcdef");
});

it("stops after sign-out or replacement of the original session", async () => {
  for (const currentUser of [null, { ...owner }, { ...owner, uid: "other" }]) {
    const session = { currentUser: owner as User | null };
    vi.mocked(reauthenticateWithCredential).mockImplementationOnce(async () => {
      session.currentUser = currentUser;
      return { user: owner } as Awaited<ReturnType<typeof reauthenticateWithCredential>>;
    });
    expect(await changePassword(session as Auth, owner, "prior", "abcdef")).toContain("account changed");
  }
  expect(updatePassword).not.toHaveBeenCalled();
});

it("does not claim success when the update cannot be confirmed", async () => {
  vi.mocked(updatePassword).mockRejectedValueOnce({ code: "auth/network-request-failed" });
  expect(await changePassword(auth, owner, "prior", "abcdef")).toContain("confirm");
});
