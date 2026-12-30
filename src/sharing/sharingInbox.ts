import { displayIdentity } from "./displayIdentity";
import { SHARING_LIMITS, type SharingDelivery, type SharingPerson, type SharingSent } from "./sharingContract";

export type SharingItem = SharingDelivery | SharingSent;

export function sharingSendNotice(enabled: boolean | undefined, username: string) {
  if (enabled === undefined) return "Waiting for sharing settings. Check your connection if this continues.";
  if (enabled) return null;
  return username
    ? "Turn on sharing in Settings to send in Lastrep."
    : "Choose a username and turn on sharing in Settings to send in Lastrep.";
}

export type SharingList = {
  key: string;
  items: SharingItem[];
  hasMore: boolean;
  state: "ready" | "cached" | "failed" | "retrying";
};

// Keep rows only for the same account, tab, page size and retention window.
export function failedSharingList(previous: SharingList | undefined, key: string): SharingList {
  return { key, items: previous?.key === key ? previous.items : [], hasMore: false, state: "failed" };
}

export function emptySharingState(
  list: SharingList | undefined,
  tab: "Inbox" | "Requests" | "Sent",
  enabled: boolean | undefined,
) {
  if (list?.state !== "ready" || list.items.length) return null;
  if (tab === "Sent") return "No plans sent yet.";
  if (enabled === false) return "off";
  return tab === "Requests" ? "No sharing requests." : "No shared plans yet.";
}

export function receiptSummary(recipients: SharingSent["recipients"]) {
  if (recipients.length < 2) return null;
  const counts = { viewed: 0, inbox: 0, request: 0 };
  for (const person of recipients) counts[person.status]++;
  return [
    counts.viewed && `${counts.viewed} viewed`,
    counts.inbox && `${counts.inbox} delivered`,
    counts.request && `${counts.request} pending`,
  ].filter(Boolean).join(" · ");
}

export function receiptLabel(status: SharingSent["recipients"][number]["status"]) {
  return status === "viewed" ? "Viewed" : status === "inbox" ? "Delivered" : "Awaiting acceptance";
}

export function sharingRowLabel(item: SharingItem) {
  const kind = item.kind === "program" ? "program" : "workout";
  const details = "sender" in item
    ? `${item.unread ? "Unread, " : ""}from ${displayIdentity(item.sender)}`
    : [receiptSummary(item.recipients), ...item.recipients.map(person =>
        `${displayIdentity(person)}, ${receiptLabel(person.status)}`)].filter(Boolean).join(". ");
  const prefix = "sender" in item && item.status === "request" ? "Request for" : "Open";
  return `${prefix} ${kind} ${item.title}. ${details}. ${new Date(item.createdAtMs).toLocaleString()}`;
}

export function unavailableLinkError(error: unknown) {
  return /^(functions\/)?not-found$/.test(String((error as { code?: string } | null)?.code ?? ""));
}

export function retryableLinkError(error: unknown) {
  return /^(functions\/)?(unavailable|internal|deadline-exceeded|unknown|resource-exhausted)$/.test(
    String((error as { code?: string } | null)?.code ?? ""),
  );
}

export function changeRecipients(people: SharingPerson[], person: SharingPerson, selected: boolean) {
  if (!selected) return people.filter(other => other.uid !== person.uid);
  if (people.length >= SHARING_LIMITS.recipients || people.some(other => other.uid === person.uid)) return people;
  return [...people, person];
}
