import { describe, expect, it } from "vitest";
import { createMealSelections, mealSelectionKey, type SelectionDraft } from "./mealSelections";

const lunch = mealSelectionKey("2026-12-21", "Lunch");
function selection(key: string): SelectionDraft {
  return {
    key, mode: "grams", value: "150",
    food: { id: key, name: key, aliases: [], servingLabel: "1 serving", servingGrams: 100, caloriesPer100g: 89, proteinPer100g: 1 },
  };
}

describe("pending meal selections", () => {
  it("survives leaving search but separates dates, slots and signed-in sessions", () => {
    const session = createMealSelections();
    const unsubscribe = session.subscribe(() => {});
    session.edit(lunch, () => ({ banana: selection("banana") }));
    unsubscribe();
    expect(session.read(lunch).entries.banana.value).toBe("150");
    expect(session.read(mealSelectionKey("2026-12-20", "Lunch")).entries).toEqual({});
    expect(session.read(mealSelectionKey("2026-12-21", "Dinner")).entries).toEqual({});
    expect(createMealSelections().read(lunch).entries).toEqual({});
  });
  it("blocks global slot removal across dates until every selection is gone", () => {
    const session = createMealSelections();
    const other = mealSelectionKey("2026-12-20", "Lunch");
    for (const key of [lunch, other]) session.edit(key, () => ({ fruit: selection("fruit") }));
    session.edit(lunch, () => ({}));
    expect(session.pendingSections().get("Lunch")).toEqual(["2026-12-20"]);
    const [item] = session.begin(other)!;
    session.saved(other, item);
    expect(session.pendingSections().has("Lunch")).toBe(true);
    session.finish(other);
    expect(session.pendingSections().size).toBe(0);
  });
  it("locks during save and only retries unfinished foods after a partial failure", () => {
    const session = createMealSelections();
    const banana = selection("banana"), oats = selection("oats");
    session.edit(lunch, () => ({ banana, oats }));
    expect(session.begin(lunch)).toEqual([banana, oats]);
    expect(session.begin(lunch)).toBeNull();
    session.edit(lunch, () => ({}));
    session.saved(lunch, banana);
    session.finish(lunch);
    expect(session.begin(lunch)).toEqual([oats]);
    session.saved(lunch, oats);
    session.finish(lunch);
    expect(session.read(lunch)).toEqual({ entries: {}, saving: false });
  });
});
