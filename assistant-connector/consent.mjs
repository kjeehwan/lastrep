import { readFile } from "node:fs/promises";
import { consentSessionSeconds } from "./flows.mjs";

export const consentScript = await readFile(new URL("./consent-client.js", import.meta.url), "utf8");
export const consentStyles = await readFile(new URL("./consent.css", import.meta.url), "utf8");
export const consentAssets = new Map(await Promise.all([
  ["wordmark.svg", "image/svg+xml"],
  ["source-sans-3.ttf", "font/ttf"],
  ["source-sans-3-semibold.ttf", "font/ttf"],
  ["source-serif-4.ttf", "font/ttf"],
].map(async ([name, type]) => ["/consent-assets/" + name, { type, body: await readFile(new URL("./generated/" + name, import.meta.url)) }])));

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
  <link rel="stylesheet" href="/consent.css">
  <script src="/consent.js" defer></script>
</head>
<body>
<main data-flow="${escape(id)}" data-api-key="${escape(apiKey)}" data-provider="${name}" data-session-seconds="${consentSessionSeconds}">
  <img class="wordmark" src="/consent-assets/wordmark.svg" alt="Lastrep">
  <section class="card">
    <header class="intro">
      <h1>${heading}</h1>
      <p class="sign-in-intro">${pilot ? `Sign in on Lastrep to choose what ${name} can access. Your password is used to verify your Lastrep account.` : "Sign in with the Lastrep account provided for this test."}</p>
      <p class="consent-intro">Access lasts up to one hour. Review drafts in Lastrep and save them as separate routines.</p>
    </header>
    <div class="controls">
      <form id="sign-in" method="post">
        <div class="sign-in-field">
          <label for="email">Lastrep email</label>
          <input id="email" name="email" type="email" autocomplete="username" autocapitalize="none" required>
        </div>
        <div class="sign-in-field">
          <label for="password">Password</label>
          <div class="password-row">
            <input id="password" name="password" type="password" autocomplete="current-password" required>
            <button id="show-password" type="button" aria-label="Show password" aria-pressed="false" aria-controls="password">
              <svg data-eye="open" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.6"/></svg>
              <svg data-eye="closed" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M10.6 6.1C17.5 5.4 22 12 22 12a15 15 0 0 1-3 3.3M6.2 7.7A17 17 0 0 0 2 12s3.6 6 10 6c1.6 0 3-.4 4.2-1M3 3l18 18" stroke-linecap="round"/></svg>
            </button>
          </div>
        </div>
        <div class="actions">
          <button type="submit" class="primary" disabled>Sign in</button>
          <button class="secondary" type="button" data-cancel disabled>Cancel</button>
        </div>
      </form>
      <form id="consent" method="post" hidden>
        <fieldset>
          <legend>Choose what ${name} can access</legend>
          <label class="choice"><input type="radio" name="access" value="new" required><span>Start a new routine draft</span></label>
          <p class="choice-detail">${name} can create and revise a draft based on your chat. Your saved routines stay private.</p>
          <label class="choice" id="saved-choice" hidden><input type="radio" name="access" value="saved" required><span>Share one saved routine</span></label>
          <div id="routine-choice" hidden>
            <label for="routine">Routine</label>
            <select id="routine" name="routine" disabled></select>
            <p>${name} can suggest changes to this routine. You can review and save the result as a separate routine in Lastrep.</p>
            <p>For up to one hour, ${name} can read the selected routine’s name, exercises, sets, reps, weights, cardio targets, rest times, tempo, and effort targets.</p>
          </div>
        </fieldset>
        <details>
          <summary>Privacy and disconnecting</summary>
          <p>Your personal exercise notes, workout history, and synced health data stay in Lastrep. You can disconnect from Draft with Claude in Workout. Data already shared in the conversation is subject to ${name}’s privacy settings and policies.</p>
        </details>
        <div class="actions">
          <button type="submit" class="primary" disabled>Continue</button>
          <button class="secondary" type="button" data-cancel disabled>Cancel</button>
        </div>
      </form>
      <p id="status" role="status" aria-live="polite"></p>
    </div>
  </section>
</main>
</body>
</html>`;
}
