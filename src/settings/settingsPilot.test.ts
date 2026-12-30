import React from "react";
import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { notebookDark, notebookFonts, notebookPaper, workoutPalette } from "../ui/notebook/tokens";
import { SettingsGroup, SettingsSection, SettingsSwitch } from "./SettingsNotebookControls";
import { AccountNameWithAccess, type AccessLabel } from "../profile/AccountNameWithAccess";

const theme = vi.hoisted(() => ({ pilot: false, dark: false }));
vi.mock("../ui/notebook/Notebook", () => ({
  useNotebook: () => ({
    colors: workoutPalette(theme.dark ? notebookDark : notebookPaper, theme.pilot),
    dark: theme.dark,
  }),
}));
vi.mock("react-native", () => ({
  Platform: { OS: "android" },
  View: "div",
  Text: ({ style, children }: { style: React.CSSProperties; children: React.ReactNode }) =>
    React.createElement("h2", { style }, children),
  Switch: ({ thumbColor }: { thumbColor: string }) => React.createElement("span", { "data-thumb": thumbColor }),
}));
vi.mock("lucide-react-native", () => ({}));
vi.mock("react-native-svg", () => ({}));

it.each([false, true])("renders the same access treatment at both identity sizes in dark=%s", dark => {
  theme.pilot = true;
  theme.dark = dark;
  const palette = workoutPalette(dark ? notebookDark : notebookPaper, true);
  for (const fontSize of [20, 26]) {
    const render = (plan: AccessLabel) => renderToStaticMarkup(
      jsx(AccountNameWithAccess, { name: "@demo", plan, fontSize })
    );
    const checking = render("Checking access");
    expect(checking).toContain("Checking access");
    expect(checking).not.toMatch(/Free|Premium|background-color/);
    for (const plan of ["Free", "Premium"] as const) {
      const html = render(plan);
      expect(html).toContain(plan);
      expect(html).toContain(`background-color:${plan === "Premium" ? palette.accentSoft : palette.subtle}`);
      expect(html).toContain(`color:${plan === "Premium" ? palette.accent : palette.muted}`);
      expect(html).toContain("flex-wrap:wrap");
      expect(html).not.toContain("button");
    }
  }
});

it.each([false, true])("keeps standard headings and isolates the featured group in dark=%s", dark => {
  theme.dark = dark;
  const base = dark ? notebookDark : notebookPaper;
  const render = (featured: boolean) => renderToStaticMarkup(
    jsx(SettingsGroup, {
      title: "Preferences", featured,
      children: jsx(SettingsSwitch, { label: "Sound", value: true, disabled: false, onValueChange: vi.fn() }),
    })
  );
  theme.pilot = false;
  const ordinary = render(true);
  expect(ordinary).toContain(notebookFonts.editorial);
  expect(ordinary).toContain(`data-thumb="${base.surface}"`);
  expect(ordinary).toEqual(render(false));

  theme.pilot = true;
  const palette = workoutPalette(base, true);
  const pilot = render(true);
  expect(pilot).toContain(notebookFonts.semibold);
  expect(pilot).toContain(`background-color:${palette.surface}`);
  expect(pilot).toContain(`data-thumb="${dark ? palette.ink : palette.surface}"`);
  expect(render(false)).not.toContain("background-color:");
  expect(renderToStaticMarkup(jsx(SettingsSection, { first: true, title: "Workout", children: null })))
    .toContain(notebookFonts.editorial);
  theme.pilot = false;
  expect(render(true)).toEqual(ordinary);
});
