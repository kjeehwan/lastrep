export type ProfileTab = "home" | "workout" | "nutrition" | "sleep/index";

type ProfileLeaveGuardState = {
  hasUnsavedChanges: boolean;
  navigateToTab?: (name: ProfileTab) => void;
  isSaving?: () => boolean;
  save?: () => Promise<boolean>;
  discard?: () => void;
};

let state: ProfileLeaveGuardState = {
  hasUnsavedChanges: false,
};

export function setProfileLeaveGuard(next: ProfileLeaveGuardState) {
  state = next;
}

export function clearProfileLeaveGuard() {
  state = {
    hasUnsavedChanges: false,
  };
}

export function getProfileLeaveGuard() {
  return state;
}

export async function leaveProfileForTab(guard: ProfileLeaveGuardState, target: ProfileTab, choice: "save" | "discard") {
  if (guard !== state || guard.isSaving?.() || !guard.navigateToTab) return;
  if (choice === "save") {
    if (!(await guard.save?.())) return;
  } else {
    if (!guard.discard) return;
    guard.discard();
  }
  guard.navigateToTab(target);
}
