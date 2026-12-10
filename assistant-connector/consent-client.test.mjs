import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { consentSessionSeconds } from "./flows.mjs";

const script = await readFile(new URL("./consent-client.js", import.meta.url), "utf8");

test("an expired consent page sends the user back to the assistant instead of submitting again", async () => {
  const handlers = new Map();
  const status = { scrollIntoView() { this.revealed = true; } };
  const control = { value: "new" };
  const form = {
    querySelector: () => control,
    addEventListener: (type, listener) => handlers.set(type, listener),
  };
  const elements = {
    main: { dataset: { sessionSeconds: String(consentSessionSeconds), provider: "Claude" } },
    "#sign-in": { ...form, addEventListener() {} },
    "#consent": form,
    "#status": status,
    "#routine-choice": {},
    "#routine": {},
    "#show-password": { addEventListener() {} },
  };
  let now = 0;
  let requests = 0;
  runInNewContext(script, {
    Date: { now: () => now },
    document: { querySelector: selector => elements[selector], querySelectorAll: () => [] },
    fetch: async () => {
      requests += 1;
      throw new Error("An expired page must not send a request");
    },
  });

  now = consentSessionSeconds * 1000;
  await handlers.get("submit")({ preventDefault() {} });
  assert.equal(requests, 0);
  assert.match(status.textContent, /expired.*Connect beside Lastrep in Claude/);
  assert.equal(status.revealed, true);
});
