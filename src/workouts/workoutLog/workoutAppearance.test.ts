import { describe, expect, it } from "vitest";
import { notebookDark, notebookPaper, notebookFonts, notebookHeadingFont } from "../../ui/notebook/tokens";
import { hasRedesignedEntry, isWorkoutPilot, nextWorkoutSet, setPalette, workoutPalette } from "./workoutAppearance";

const exercise = (id: string, done: boolean[]) => ({
  id, name: id, sets: done.map(checked => ({ weightKg: 70, reps: "8", done: checked })),
});

describe("workout appearance", () => {
  const app = "com.kjeehwan.lastrep", project = "lastrep-ebac5";
  it.each(["61", "62", "63"])("themes production entry screens on build %s", build => {
    expect(hasRedesignedEntry(app, project, build)).toBe(true);
    expect(hasRedesignedEntry(app + ".dev", project, build)).toBe(false);
    expect(hasRedesignedEntry(app, "demo-other", build)).toBe(false);
    expect(isWorkoutPilot("", app, project, build, undefined)).toBe(false);
  });
  it("keeps the original entry screens on other builds", () => {
    for (const build of [null, "58", "59", "60", "64"]) {
      expect(hasRedesignedEntry(app, project, build)).toBe(false);
    }
  });
  const fixture = "027a48c8a8727885a0aa7936d0d7e668b683c423";
  it.each(["58", "59", "60"])("limits automatic pilot access to the original pilot account on build %s", build => {
    expect(isWorkoutPilot("fixture", app, project, build, fixture)).toBe(true);
    expect(isWorkoutPilot("other", app, project, build, fixture)).toBe(false);
    expect(isWorkoutPilot("fixture", app, project, build, undefined)).toBe(false);
    expect(isWorkoutPilot("fixture", app, "demo-other", build, fixture)).toBe(false);
    expect(isWorkoutPilot("fixture", app + ".dev", project, build, fixture)).toBe(false);
  });
  it.each(["61", "62", "63"])("enables the redesign for every signed-in production account on build %s", build => {
    for (const flag of [undefined, "", fixture]) {
      expect(isWorkoutPilot("fixture", app, project, build, flag)).toBe(true);
      expect(isWorkoutPilot("other", app, project, build, flag)).toBe(true);
      expect(isWorkoutPilot("", app, project, build, flag)).toBe(false);
      expect(isWorkoutPilot("other", app + ".dev", project, build, flag)).toBe(false);
      expect(isWorkoutPilot("other", app, "demo-other", build, flag)).toBe(false);
      expect(isWorkoutPilot("other", null, project, build, flag)).toBe(false);
      expect(isWorkoutPilot("other", app, undefined, build, flag)).toBe(false);
    }
  });
  it("keeps the pilot disabled on other builds", () => {
    for (const build of [null, "57", "64"]) {
      expect(isWorkoutPilot("fixture", app, project, build, fixture)).toBe(false);
    }
  });
  it("uses warm surfaces with blue actions in F3 and neutral charcoal in dark mode", () => {
    const light = workoutPalette(notebookPaper, true);
    expect(light).toMatchObject({ canvas: "#F7F4ED", surface: "#FFFDF8", primary: "#2454C6" });
    expect(workoutPalette(notebookDark, true)).toMatchObject({
      canvas: "#151516", surface: "#232325", primary: "#91B6FF",
    });
  });
  it.each([notebookPaper, notebookDark])("only replaces the palette in the pilot", base => {
    expect(workoutPalette(base, false)).toBe(base);
    expect(setPalette(base)).toBe(base);
    const d = workoutPalette(base, true);
    expect(notebookHeadingFont(base)).toBe(notebookFonts.editorial);
    expect(notebookHeadingFont(d)).toBe(notebookFonts.semibold);
    expect(notebookHeadingFont(setPalette(d))).toBe(notebookFonts.semibold);
    expect(d.canvas).not.toEqual(base.canvas);
    expect(setPalette(d).accent).not.toEqual(d.accent);
    expect(setPalette(d).primary).toBe(d.primary);
  });
  it("marks one pending row and follows the exercise being logged without changing the draft", () => {
    const exercises = [exercise("press", [true, false]), exercise("row", [true, false])];
    const original = JSON.stringify(exercises);
    expect(nextWorkoutSet(exercises, null)).toBe("press:1");
    expect(nextWorkoutSet(exercises, "row:0")).toBe("row:1");
    expect(nextWorkoutSet(exercises, "removed:1")).toBe("press:1");
    expect(JSON.stringify(exercises)).toBe(original);
    exercises[0].sets[1].done = true;
    expect(nextWorkoutSet(exercises, "press:1")).toBe("row:1");
    exercises[1].sets[1].done = true;
    expect(nextWorkoutSet(exercises, null)).toBeNull();
  });
});
