import { expect, it } from "vitest";
import { feetAndInchesFromCm, tdeeHeightCmFromFeetAndInches } from "./tdeeHeight";

it("converts height while carrying a rounded 12 inches into feet", () => {
  expect(feetAndInchesFromCm("175.26")).toEqual({ feet: "5", inches: "9" });
  expect(feetAndInchesFromCm("182.85")).toEqual({ feet: "6", inches: "0" });
  expect(feetAndInchesFromCm("")).toEqual({ feet: "", inches: "" });
  expect(tdeeHeightCmFromFeetAndInches("5", "9")).toBe("175.26");
  expect(tdeeHeightCmFromFeetAndInches("5", "8,5")).toBe("173.99");
  expect(tdeeHeightCmFromFeetAndInches("6", "")).toBe("182.88");
  for (const [feet, inches] of [["", "8"], ["5", "12"], ["5", "-1"], ["5", "1.2.3"], ["5.5", "0"]]) {
    expect(tdeeHeightCmFromFeetAndInches(feet, inches)).toBe("");
  }
});
