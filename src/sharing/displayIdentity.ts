type Identity = { username?: string | null; nickname?: string | null };

// Pass the identity embedded in a delivery for historical shares. A live
// directory lookup could attribute an old share to a reassigned username.
export function displayIdentity({ username, nickname }: Identity, fallback = "Lastrep user") {
  const handle = username?.trim().replace(/^@+/, "");
  return handle ? "@" + handle : nickname?.trim() || fallback;
}
