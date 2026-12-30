export function isNotebookEntry(pathname: string): boolean {
  return pathname === "/auth/sign-in" || pathname === "/auth/sign-up" ||
    pathname === "/shared-workout" || pathname.startsWith("/w/");
}

export function usesNotebookDesign(pathname: string): boolean {
  return isNotebookEntry(pathname) || ["experience", "availability", "nickname", "health", "welcome", "practice"].some(step => pathname === `/onboarding/${step}`) || pathname === "/home" || ["/workout", "/nutrition", "/sleep", "/profile", "/settings"].some((root) => pathname === root || pathname.startsWith(`${root}/`));
}

export function notebookTabBarHeight(bottomInset: number, fontScale: number): number {
  return (fontScale >= 1.5 ? 40 + 14 * fontScale : 60) + Math.max(bottomInset, 12) + 8;
}

export function offlineBannerLayout(inTabs: boolean, insets: { left: number; right: number; bottom: number }) {
  return { marginLeft: insets.left + 12, marginRight: insets.right + 12, marginBottom: 12 + (inTabs ? 0 : insets.bottom) };
}

export function notebookDialogTabHeight(pathname: string, bottomInset: number, fontScale: number): number | undefined {
  return usesNotebookDesign(pathname) && !isNotebookEntry(pathname) && !pathname.startsWith("/onboarding/") ? notebookTabBarHeight(bottomInset, fontScale) : undefined;
}
