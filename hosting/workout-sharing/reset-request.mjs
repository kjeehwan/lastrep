// Firebase uses the same action handler for every email template.
const defaultHandler = "https://lastrep-ebac5.firebaseapp.com/__/auth/action";
export function emailAction(search) {
  const params = new URLSearchParams(search);
  const mode = params.get("mode");
  if (mode && mode !== "resetPassword") return { redirect: defaultHandler + search };
  if (mode !== "resetPassword" || params.getAll("oobCode").length !== 1 ||
      params.getAll("mode").length !== 1 || params.has("tenantId")) return {};
  return { code: params.get("oobCode")?.trim() };
}

const options = { cache: "no-store", credentials: "omit", redirect: "error" };

// Obtain the project key from Hosting, never from the email URL.
export async function projectKey() {
  const response = await fetch("/__/firebase/init.json", {
    ...options, signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("configuration");
  const config = await response.json();
  if (config.projectId !== "lastrep-ebac5" || !config.apiKey) throw new Error("configuration");
  return config.apiKey;
}

export async function resetRequest(key, code, newPassword) {
  const response = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=" + encodeURIComponent(key),
    {
      ...options, method: "POST", signal: AbortSignal.timeout(20000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ oobCode: code, newPassword }),
    },
  );
  const data = await response.json();
  if (response.ok) {
    if (data.requestType !== "PASSWORD_RESET" || !data.email) throw new Error("unexpected response");
    return { email: data.email };
  }
  switch (data.error?.message?.split(/[ :]/)[0]) {
    case "EXPIRED_OOB_CODE":
    case "INVALID_OOB_CODE":
    case "USER_DISABLED":
    case "EMAIL_NOT_FOUND": return { error: "invalid" };
    case "PASSWORD_DOES_NOT_MEET_REQUIREMENTS":
    case "WEAK_PASSWORD": return { error: "weak" };
    case "TOO_MANY_ATTEMPTS_TRY_LATER": return { error: "limited" };
    default: throw new Error("request failed");
  }
}
