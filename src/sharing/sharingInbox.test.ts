import { describe, expect, it } from "vitest";
import { changeRecipients, emptySharingState, failedSharingList, receiptSummary, retryableLinkError, unavailableLinkError, sharingRowLabel, sharingSendNotice, type SharingList } from "./sharingInbox";
import type { SharingDelivery } from "./sharingContract";

const sender = { uid: "demo", username: "coach", nickname: "Sam" };
const row: SharingDelivery = {
  id: "delivery", snapshotId: "plan", title: "Leg day", sender, status: "inbox", unread: true, createdAtMs: 123,
};
const list: SharingList = { key: "a:Inbox:40:0", state: "ready", items: [row], hasMore: true };
const empty = { ...list, items: [] };

describe("Sharing list recovery", () => {
  it("explains send availability without asking existing users to choose another name", () => {
    expect(sharingSendNotice(undefined, "")).toContain("connection");
    expect(sharingSendNotice(false, "")).toContain("Choose a username");
    expect(sharingSendNotice(false, "coach")).toMatch(/^Turn on sharing/);
    expect(sharingSendNotice(true, "coach")).toBeNull();
  });
  it("retains only the exact previous results, without stale pagination", () => {
    expect(failedSharingList(list, list.key)).toMatchObject({ items: [row], state: "failed", hasMore: false });
    for (const key of ["b:Inbox:40:0", "a:Sent:40:0", "a:Inbox:80:0", "a:Inbox:40:1"]) {
      expect(failedSharingList(list, key).items).toEqual([]);
    }
  });

  it("does not show empty or disabled guidance on failure, first load or retry", () => {
    expect(emptySharingState({ ...empty, state: "cached" }, "Inbox", false)).toBeNull();
    expect(emptySharingState(undefined, "Inbox", false)).toBeNull();
    expect(emptySharingState(failedSharingList(undefined, list.key), "Inbox", false)).toBeNull();
    expect(emptySharingState({ ...empty, state: "retrying" }, "Inbox", true)).toBeNull();
  });

  it("only suggests enabling receiving when confirmed off, keeping history available", () => {
    expect(emptySharingState(list, "Inbox", false)).toBeNull();
    expect(emptySharingState(empty, "Inbox", false)).toBe("off");
    expect(emptySharingState(empty, "Requests", false)).toBe("off");
    expect(emptySharingState(empty, "Sent", false)).toBe("No plans sent yet.");
    expect(emptySharingState(empty, "Inbox", undefined)).toBe("No shared plans yet.");
    expect(emptySharingState(empty, "Requests", true)).toBe("No sharing requests.");
  });

  it("announces sender, unread state and individual delivery receipts", () => {
    expect(sharingRowLabel({ ...row, status: "request", unread: false })).toContain("Request for workout Leg day. from @coach");
    expect(sharingRowLabel(row)).toContain("Leg day. Unread, from @coach");
    expect(sharingRowLabel({ ...row, unread: false })).not.toContain("Unread");
    expect(sharingRowLabel({
      id: "sent", snapshotId: "plan", title: row.title, kind: "program", createdAtMs: 123,
      recipients: [{ ...sender, status: "viewed" }, { ...sender, uid: "b", username: "bee", status: "request" }],
    })).toContain("program Leg day. 1 viewed · 1 pending. @coach, Viewed. @bee, Awaiting acceptance");
  });

  it("offers another link fetch on temporary failures only", () => {
    expect(unavailableLinkError({ code: "not-found" })).toBe(true);
    expect(unavailableLinkError({ code: "functions/not-found" })).toBe(true);
    expect(unavailableLinkError({ code: "functions/unavailable" })).toBe(false);
    expect(unavailableLinkError({ code: "functions/permission-denied" })).toBe(false);
    expect(retryableLinkError({ code: "functions/unavailable" })).toBe(true);
    expect(retryableLinkError({ code: "deadline-exceeded" })).toBe(true);
    expect(retryableLinkError({ code: "functions/not-found" })).toBe(false);
    expect(retryableLinkError({ code: "permission-denied" })).toBe(false);
  });
});

it("deduplicates by UID, enforces the send limit and allows removal at capacity", () => {
  const full = Array.from({ length: 10 }, (_, i) => ({ ...sender, uid: String(i) }));
  expect(changeRecipients([sender], { ...sender, username: "new" }, true)).toEqual([sender]);
  expect(changeRecipients(full, sender, true)).toBe(full);
  const reduced = changeRecipients(full, full[0], false);
  expect(reduced).toHaveLength(9);
  expect(changeRecipients(reduced, sender, true)).toEqual([...reduced, sender]);
  expect(full).toHaveLength(10);
});

it("summarizes distinct receipt states without counting views as deliveries twice", () => {
  expect(receiptSummary([{ ...sender, status: "viewed" }])).toBeNull();
  expect(receiptSummary([
    { ...sender, status: "viewed" },
    { ...sender, uid: "b", status: "inbox" },
    { ...sender, uid: "c", status: "request" },
  ])).toBe("1 viewed · 1 delivered · 1 pending");
});
