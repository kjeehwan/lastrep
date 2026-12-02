const main = document.querySelector("main");
const signIn = document.querySelector("#sign-in");
const consent = document.querySelector("#consent");
const cancel = document.querySelector("#cancel");
const status = document.querySelector("#status");
let identity;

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
  }, "Couldn't complete this request. Start again from your assistant.");
}

signIn.addEventListener("submit", async event => {
  event.preventDefault();
  const form = new FormData(signIn);
  signIn.querySelector("button").disabled = true;
  status.textContent = "Signing in…";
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
    }, "Open Workout → Review assistant draft in Lastrep and enable assistant linking. If the option is unavailable, check your pilot invitation.");
    signIn.reset();
    const select = consent.querySelector("select");
    select.replaceChildren(new Option("Choose routine access", ""),
      new Option("Start a new routine draft", "!new"), ...routines.map(r => new Option(r.name, r.id)));
    select.value = "";
    signIn.hidden = true;
    consent.hidden = false;
    status.textContent = "";
  } catch (error) {
    identity = undefined;
    status.textContent = error.message;
  } finally {
    signIn.querySelector("button").disabled = false;
  }
});

consent.querySelector("select").addEventListener("change", event => {
  consent.querySelector("button").textContent = event.target.value === "!new" ? "Allow new drafts" : "Share selected routine";
});

consent.addEventListener("submit", async event => {
  event.preventDefault();
  consent.querySelector("button").disabled = true;
  status.textContent = "Connecting…";
  try {
    const routineId = new FormData(consent).get("routine");
    const callback = await link("/link/approve", { routineId: routineId === "!new" ? null : routineId });
    location.assign(callback.redirect);
  } catch (error) {
    status.textContent = error.message;
    consent.querySelector("button").disabled = false;
  }
});

cancel.addEventListener("click", async () => {
  cancel.disabled = true;
  try {
    const callback = await link("/link/cancel");
    location.assign(callback.redirect);
  } catch (error) {
    status.textContent = error.message;
    cancel.disabled = false;
  }
});

signIn.querySelector("button").disabled = false;
cancel.disabled = false;
