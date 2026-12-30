import { scheduleAfterInteractions } from "../utils/scheduleAfterInteractions";

// Each online session owns its queued work. A stale read must not commit after
// sign-out, even if the same account signs back in before it finishes.
export function createBodySyncSession(
  uid: string,
  isSignedIn: () => boolean,
  sync: (uid: string, current: () => boolean) => Promise<unknown>,
  schedule = scheduleAfterInteractions
) {
  let closed = false;
  let running = false;
  let queued: ReturnType<typeof schedule> | undefined;
  const current = () => !closed && isSignedIn();
  return {
    activate() {
      if (!current() || queued || running) return;
      queued = schedule(async () => {
        queued = undefined;
        if (!current()) return;
        running = true;
        try {
          await sync(uid, current);
        } finally {
          running = false;
        }
      });
    },
    cancelPending() {
      queued?.cancel();
      queued = undefined;
    },
    close() {
      closed = true;
      queued?.cancel();
    },
  };
}
