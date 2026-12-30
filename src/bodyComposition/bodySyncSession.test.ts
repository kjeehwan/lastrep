import { expect, it, vi } from "vitest";
import { createBodySyncSession } from "./bodySyncSession";

it("coalesces activation, cancels queued background work and retires the session on logout", async () => {
  const tasks: (() => void | Promise<void>)[] = [];
  const cancel = vi.fn();
  const sync = vi.fn(async () => {});
  const session = createBodySyncSession("a", () => true, sync, task => {
    tasks.push(task);
    return { cancel };
  });
  session.activate();
  session.activate();
  expect(tasks).toHaveLength(1);
  session.cancelPending();
  expect(cancel).toHaveBeenCalledOnce();
  session.activate();
  const running = tasks[1]();
  session.activate();
  expect(tasks).toHaveLength(2);
  await running;
  session.activate();
  session.close();
  await tasks[2]();
  expect(sync).toHaveBeenCalledOnce();
});
