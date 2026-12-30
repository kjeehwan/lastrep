import { emailAction, projectKey, resetRequest } from "./reset-request.mjs";

const action = emailAction(location.search);
history.replaceState(null, "", location.pathname);
const heading = document.querySelector("h1");
const message = document.querySelector("#message");
const retry = document.querySelector("#retry");
const form = document.querySelector("form");
const input = document.querySelector("#password");
const reveal = document.querySelector("#reveal");
const submit = document.querySelector('button[type="submit"]');
const error = document.querySelector("#error");
let key;

function finish(title, text) {
  input.value = "";
  form.hidden = true;
  retry.hidden = true;
  action.code = null;
  document.title = title + " · Lastrep";
  heading.textContent = title;
  message.textContent = text;
  heading.focus();
}

function invalidLink() {
  finish("This link is no longer valid",
    "It may have expired or already been used. Open Lastrep on your phone, go to Sign in and select Forgot password? to request a new link.");
}

const limited = "Too many attempts. Wait a while and try again.";
async function checkLink() {
  retry.hidden = true;
  message.textContent = "Checking your reset link…";
  try {
    key = await projectKey();
    const result = await resetRequest(key, action.code);
    if (result.error === "invalid") return invalidLink();
    if (result.email) {
      message.textContent = result.email;
      form.hidden = false;
      return;
    }
    message.textContent = limited;
  } catch {
    message.textContent = "We couldn’t check the link. Check your connection and try again.";
  }
  retry.hidden = false;
}

function showPassword(visible) {
  input.type = visible ? "text" : "password";
  reveal.textContent = visible ? "Hide" : "Show";
  reveal.setAttribute("aria-label", reveal.textContent + " password");
}
reveal.onclick = () => showPassword(input.type === "password");
retry.onclick = checkLink;
input.oninput = () => {
  error.textContent = "";
  input.removeAttribute("aria-invalid");
};
form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled || form.hidden || !action.code) return;
  if (input.value.length < 6) {
    input.setAttribute("aria-invalid", "true");
    error.textContent = "Enter at least 6 characters.";
    input.focus();
    return;
  }
  showPassword(false);
  submit.disabled = reveal.disabled = input.disabled = true;
  submit.textContent = "Resetting…";
  error.textContent = "";
  try {
    const result = await resetRequest(key, action.code, input.value);
    if (result.error === "invalid") return invalidLink();
    if (result.error === "weak") {
      input.setAttribute("aria-invalid", "true");
      error.textContent = "Choose a stronger password and try again.";
    } else if (result.error === "limited") {
      error.textContent = limited;
    } else {
      finish("Password changed", "Open Lastrep on your phone and sign in with your new password.");
    }
  } catch {
    error.textContent = "We couldn’t confirm the change. Reconnect and try signing in to Lastrep with your new password before trying again.";
  } finally {
    submit.disabled = reveal.disabled = input.disabled = false;
    submit.textContent = "Reset password";
    if (input.hasAttribute("aria-invalid")) input.focus();
  }
};

if (action.redirect) location.replace(action.redirect);
else if (!action.code) invalidLink();
else checkLink();
