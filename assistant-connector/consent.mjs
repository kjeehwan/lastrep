import { readFile } from "node:fs/promises";

export const consentScript = await readFile(new URL("./consent-client.js", import.meta.url), "utf8");

const escape = value => value.replace(/[&"<>'`]/g, char => ({
  "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;", "'": "&#39;", "`": "&#96;",
}[char]));

export function consentPage(id, apiKey, provider, pilot) {
  const name = escape(provider);
  const heading = `Connect ${name} to Lastrep${pilot ? "" : " staging"}`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${heading}</title>
  <script src="/consent.js" defer></script>
</head>
<body>
<main data-flow="${escape(id)}" data-api-key="${escape(apiKey)}">
  <h1>${heading}</h1>
  <p>${pilot ? "Sign in with the email and password for your invited Lastrep account." : "Sign in with the Lastrep account provided for this test."}</p>
  <form id="sign-in" method="post">
    <p><label>Email <input name="email" type="email" autocomplete="username" required></label></p>
    <p><label>Password <input name="password" type="password" autocomplete="current-password" required></label></p>
    <button type="submit" disabled>Sign in</button>
  </form>
  <form id="consent" method="post" hidden>
    <p><label>Routine access <select name="routine" required></select></label></p>
    <p>To start a new routine, ${name} uses what you tell it and can read and revise the draft for up to one hour. Your saved routines stay private.</p>
    <p>For up to one hour, ${name} can read the selected routine’s name, exercises, sets, reps, weights, cardio targets, rest times, tempo, and effort targets. It can propose changes in a draft. You review the draft and choose whether to save it as a separate routine in Lastrep.</p>
    <p>Your personal exercise notes, workout history, and synced health data stay outside this connection. You can disconnect in Lastrep’s assistant review screen. Data already shared in the conversation is subject to ${name}’s privacy settings and policies.</p>
    <button type="submit">Share selected routine</button>
  </form>
  <p id="status" role="status"></p>
  <button id="cancel" type="button" disabled>Cancel</button>
</main>
</body>
</html>`;
}
