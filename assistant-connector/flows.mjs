import { createHmac, timingSafeEqual } from "node:crypto";
import { InvalidFlow, secret, secretPattern } from "./store.mjs";

export const consentSessionSeconds = 300;

export function createFlows(signingKey) {
  if (!secretPattern.test(signingKey)) throw new Error("A 32-byte OAuth flow key is required.");
  const sign = (purpose, text) => createHmac("sha256", signingKey).update(`${purpose}:${text}`).digest("base64url");

  function start(query) {
    const browser = secret();
    const payload = Buffer.from(JSON.stringify({ query, expires: Date.now() + consentSessionSeconds * 1000 })).toString("base64url");
    return { browser, id: `${payload}.${sign("consent", `${browser}:${payload}`)}` };
  }

  function finish(id, browser) {
    if (typeof id !== "string" || id.length > 3500 || !secretPattern.test(browser)) throw new InvalidFlow();
    const parts = id.split(".");
    if (parts.length !== 2 || !secretPattern.test(parts[1])) throw new InvalidFlow();
    const [payload, proof] = parts;
    const expected = sign("consent", `${browser}:${payload}`);
    if (!timingSafeEqual(Buffer.from(expected), Buffer.from(proof))) throw new InvalidFlow();
    const { query, expires } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (expires <= Date.now()) throw new InvalidFlow();
    return { query, authorizationCode: sign("code", id), browserExpires: new Date(expires) };
  }

  return { start, finish };
}
