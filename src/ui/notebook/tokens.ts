export const notebookPaper = {
  canvas: "#F6F2E9", surface: "#FFFCF5", input: "#FFFCF5", subtle: "#ECE7DC",
  ink: "#242720", muted: "#625F55", rule: "#D8D1C3", border: "#817B6E",
  accent: "#A33F24", accentSoft: "#F3E4D8", primary: "#242720", onPrimary: "#FFFCF5",
  danger: "#A12E2B", success: "#3E6248", warning: "#795000", overlay: "rgba(0,0,0,0.4)",
};
export type NotebookColors = typeof notebookPaper & { headingFont?: string; pilot?: "F3" };
export const notebookDark: NotebookColors = {
  canvas: "#191A18", surface: "#242521", input: "#242521", subtle: "#2D2E29",
  ink: "#F3F0E6", muted: "#BBB7AC", rule: "#41433A", border: "#8E9083",
  accent: "#F2A07D", accentSoft: "#3B2D25", primary: "#F3F0E6", onPrimary: "#191A18",
  danger: "#FFAAA2", success: "#A6C6A6", warning: "#E8C376", overlay: "rgba(0,0,0,0.6)",
};
export const notebookFonts = { body: "NotebookSans", semibold: "NotebookSansSemibold", editorial: "NotebookSerif" };
export function notebookHeadingFont(colors: NotebookColors) {
  return colors.headingFont ?? notebookFonts.editorial;
}
export const notebookGeometry = { inset: 20, contentWidth: 760, icon: 20, headerIcon: 22, target: 48, headerTarget: 44 };
// Initial estimate only; Android reports its measured rows (including margins).
export function notebookRowHeight(fontScale: number) { return fontScale >= 1.5 ? Math.ceil(340 * Math.min(fontScale, 3) / 2) : Math.ceil(56 * Math.max(1, fontScale)); }

const light: NotebookColors = {
  ...notebookPaper, pilot: "F3", headingFont: notebookFonts.semibold, canvas: "#F7F4ED", surface: "#FFFDF8", input: "#FFFDF8", subtle: "#EEEAE1",
  ink: "#141E34", muted: "#516078", rule: "#DEDAD1", border: "#B9B6AF",
  accent: "#2454C6", accentSoft: "#E8EEFF", primary: "#2454C6", onPrimary: "#FFFFFF",
};
const dark: NotebookColors = {
  ...notebookDark, pilot: "F3", headingFont: notebookFonts.semibold, canvas: "#151516", surface: "#232325", input: "#232325", subtle: "#29292B",
  ink: "#F3F5FF", muted: "#B1BBD0", rule: "#39393B", border: "#78787D",
  accent: "#91B6FF", accentSoft: "#232E4F", primary: "#91B6FF", onPrimary: "#0E1322",
};

export function workoutPalette(base: NotebookColors, versionF2: boolean) {
  return versionF2 ? (base === notebookDark || base === dark ? dark : light) : base;
}

export function setPalette(colors: NotebookColors) {
  return colors === light || colors === dark
    ? { ...colors, accent: colors === dark ? "#B4A2FF" : "#583DCC" }
    : colors;
}
