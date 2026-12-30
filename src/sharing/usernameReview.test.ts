import { expect, it } from "vitest";
import { usernameAction } from "./usernameReview";

it("requires confirmation again if either username changes", () => {
  const pair = { previous: "demo", next: "example" };
  expect(usernameAction(true, "demo", "example", null)).toBe("review");
  expect(usernameAction(true, "demo", "example", pair)).toBe("confirm");
  expect(usernameAction(true, "demo", "another", pair)).toBe("review");
  expect(usernameAction(true, "changed", "example", pair)).toBe("review");
  expect(usernameAction(true, "demo", "demo", pair)).toBe("unchanged");
});

it("keeps first-time setup and non-pilot saves direct", () => {
  expect(usernameAction(true, "", "example", null)).toBe("save");
  expect(usernameAction(false, "demo", "example", null)).toBe("save");
});
