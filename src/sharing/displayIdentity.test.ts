import { expect, it } from "vitest";
import { displayIdentity } from "./displayIdentity";

it("uses the username recorded on each delivery even after a rename", () => {
  const original = { nickname: "Demo", username: "before" };
  const current = { ...original, username: "after" };
  expect(displayIdentity(current)).toBe("@after");
  expect(displayIdentity(original)).toBe("@before");
  expect(displayIdentity({ username: " @before " })).toBe("@before");
});

it("uses a single fallback when no username is available", () => {
  expect(displayIdentity({ nickname: " Demo ", username: " " })).toBe("Demo");
  expect(displayIdentity({ nickname: "Unavailable", username: "" })).toBe("Unavailable");
  expect(displayIdentity({})).toBe("Lastrep user");
  expect(displayIdentity({ nickname: null }, "Your profile")).toBe("Your profile");
});
