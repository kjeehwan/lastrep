import { describe, expect, it } from "vitest";
import { notebookDark, notebookPaper, notebookFonts, notebookHeadingFont } from "../../ui/notebook/tokens";
import { isWorkoutPilot, appearanceKey, nextWorkoutSet, prefersWorkoutPilot, setPalette, workoutPalette } from "./workoutAppearance";

const exercise = (id: string, done: boolean[]) => ({
  id, name: id, sets: done.map(checked => ({ weightKg: 70, reps: "8", done: checked })),
});

describe("workout appearance", () => {
  const app = "com.kjeehwan.lastrep", project = "lastrep-ebac5";
  const fixture = "027a48c8a8727885a0aa7936d0d7e668b683c423";
  it.each(["58", "59", "60"])("limits the switch to the original pilot account on build %s", build => {
    expect(isWorkoutPilot("fixture", app, project, build, fixture)).toBe(true);
    expect(isWorkoutPilot("other", app, project, build, fixture)).toBe(false);
    expect(isWorkoutPilot("fixture", app, project, build, undefined)).toBe(false);
    expect(isWorkoutPilot("fixture", app, "demo-other", build, fixture)).toBe(false);
    expect(isWorkoutPilot("fixture", app + ".dev", project, build, fixture)).toBe(false);
  });
  it("keeps the pilot switch hidden on other builds", () => {
    for (const build of [null, "57", "61"]) {
      expect(isWorkoutPilot("fixture", app, project, build, fixture)).toBe(false);
    }
  });
  it("keeps Current by default and carries an existing opt-in forward to F3", () => {
    for (const choice of [null, "current", "unknown"]) expect(prefersWorkoutPilot(choice)).toBe(false);
    for (const choice of ["D", "F2", "F3"]) expect(prefersWorkoutPilot(choice)).toBe(true);
  });
  it("keeps local preferences separate and ignores unavailable accounts", () => {
    expect(appearanceKey(null, true)).toBeNull();
    expect(appearanceKey("one", false)).toBeNull();
    expect(appearanceKey("one", true)).not.toBe(appearanceKey("two", true));
  });
  it("uses warm surfaces with blue actions in F3 and keeps the existing dark colors", () => {
    const light = workoutPalette(notebookPaper, true);
    expect(light).toMatchObject({ canvas: "#F7F4ED", surface: "#FFFDF8", primary: "#2454C6" });
    expect(workoutPalette(notebookDark, true)).toMatchObject({
      canvas: "#11151E", surface: "#1C2331", primary: "#91B6FF",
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
