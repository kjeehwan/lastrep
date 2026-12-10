const main = document.querySelector("main");
const signIn = document.querySelector("#sign-in");
const consent = document.querySelector("#consent");
const cancelButtons = document.querySelectorAll("[data-cancel]");
const status = document.querySelector("#status");
const signInButton = signIn.querySelector('button[type="submit"]');
const consentButton = consent.querySelector('button[type="submit"]');
const routineChoice = document.querySelector("#routine-choice");
const routine = document.querySelector("#routine");
const password = document.querySelector("#password");
const showPassword = document.querySelector("#show-password");
const sessionExpiresAt = Date.now() + Number(main.dataset.sessionSeconds) * 1000;
const expiredMessage = `This connection request expired. Close this page and tap Connect beside Lastrep in ${main.dataset.provider} to start again.`;
let identity;
let busy = false;

function setPasswordVisible(visible) {
  password.type = visible ? "text" : "password";
  showPassword.setAttribute("aria-pressed", String(visible));
  showPassword.setAttribute("aria-label", visible ? "Hide password" : "Show password");
}

const choice = () => consent.querySelector('input[name="access"]:checked')?.value;
function renderActions() {
  const mode = choice();
  routineChoice.hidden = mode !== "saved";
  routine.disabled = busy || mode !== "saved";
  routine.required = mode === "saved";
  consent.querySelector("fieldset").disabled = busy;
  consentButton.textContent = mode === "new" ? "Allow new drafts" : mode === "saved" ? "Share selected routine" : "Continue";
  consentButton.disabled = busy || !(mode === "new" || (mode === "saved" && routine.value));
  signInButton.disabled = busy;
  cancelButtons.forEach(button => { button.disabled = busy; });
}

function showError(message) {
  status.textContent = message;
  status.scrollIntoView({ block: "nearest" });
}

function start(message) {
  if (busy) return false;
  if (Date.now() >= sessionExpiresAt) {
    showError(expiredMessage);
    return false;
  }
  busy = true;
  status.textContent = message;
  renderActions();
  return true;
}

function finish() {
  busy = false;
  renderActions();
}

async function request(path, options, fallback) {
  const response = await fetch(path, options);
  if (!response.ok) throw new Error(fallback);
  return response.json();
}

async function link(path, details) {
  return request(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(identity && { Authorization: `Bearer ${identity}` }),
    },
    body: JSON.stringify({ flow: main.dataset.flow, ...details }),
  }, `Couldn't complete this request. Close this page and tap Connect beside Lastrep in ${main.dataset.provider} to try again.`).catch(error => {
    if (Date.now() >= sessionExpiresAt) throw new Error(expiredMessage);
    throw error;
  });
}

signIn.addEventListener("submit", async event => {
  event.preventDefault();
  if (!start("Signing in…")) return;
  const form = new FormData(signIn);
  try {
    const account = await request(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(main.dataset.apiKey)}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        email: form.get("email"), password: form.get("password"), returnSecureToken: true,
      }) },
      "Couldn't sign in. Check your Lastrep email and password and try again.",
    );
    identity = account.idToken;
    const { routines } = await request("/link/routines", {
      headers: { Authorization: `Bearer ${identity}` },
    }, "Open Workout in Lastrep, choose Draft with Claude, then tap Set up Claude. If you’re using an older Lastrep build, open Review assistant draft.");
    signIn.reset();
    setPasswordVisible(false);
    routine.replaceChildren(new Option("Choose a routine", ""), ...routines.map(r => new Option(r.name, r.id)));
    document.querySelector("#saved-choice").hidden = routines.length === 0;
    signIn.hidden = true;
    consent.hidden = false;
    main.dataset.step = "consent";
    status.textContent = "";
  } catch (error) {
    identity = undefined;
    showError(error.message);
  } finally {
    finish();
    if (!consent.hidden) consent.querySelector('input[value="new"]').focus();
  }
});

showPassword.addEventListener("click", () => {
  setPasswordVisible(password.type === "password");
});

consent.addEventListener("change", renderActions);
consent.addEventListener("submit", async event => {
  event.preventDefault();
  const mode = choice();
  if (mode !== "new" && !(mode === "saved" && routine.value)) return;
  const routineId = mode === "new" ? null : routine.value;
  if (!start("Connecting…")) return;
  try {
    const callback = await link("/link/approve", { routineId });
    location.assign(callback.redirect);
  } catch (error) {
    showError(error.message);
    finish();
  }
});

async function cancel() {
  if (!start("Returning to your assistant…")) return;
  try {
    const callback = await link("/link/cancel");
    location.assign(callback.redirect);
  } catch (error) {
    showError(error.message);
    finish();
  }
}

cancelButtons.forEach(button => { button.addEventListener("click", cancel); });

renderActions();
