import { afterEach, describe, expect, it, vi } from "vitest";
import { toDateKey } from "../workouts/homeInsights";
import { groupHistory, historyGrid, historyMetrics, readWorkouts, setLabel } from "./workoutHistory";
import { subscribeToHistory } from "./useWorkoutHistory";

const mock = vi.hoisted(() => ({
  user: { uid: "demo" }, watch: vi.fn(), stop: vi.fn(),
}));
vi.mock("../config/firebaseConfig", () => ({ auth: { currentUser: mock.user }, db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...path: string[]) => path.join("/"),
  where: (...args: unknown[]) => args,
  orderBy: (...args: unknown[]) => args,
  query: (...args: unknown[]) => args,
  onSnapshot: mock.watch,
}));

const grid = historyGrid(new Date(2026, 11, 1));
const doc = (id: string, date: Date, exercises: unknown[] = []) => ({
  id, data: () => ({ date: { toDate: () => date }, exercises }),
});
const units = { distance: "km", weight: "kg" } as const;
const listen = () => {
  const publish = vi.fn();
  mock.watch.mockReturnValue(mock.stop);
  const close = subscribeToHistory("demo", grid, publish);
  const [query, , next, error] = mock.watch.mock.calls.at(-1)!;
  return { publish, close, query, next, error };
};

afterEach(() => {
  mock.user.uid = "demo";
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("workout calendar coverage", () => {
  it("requests every visible day with an exclusive local midnight across years", () => {
    const { query, close } = listen();
    expect(query).toEqual(["users/demo/workouts", ["date", ">=", new Date(2026, 10, 30)],
      ["date", "<", new Date(2027, 0, 11)], ["date", "desc"]]);
    expect(grid.weeks).toHaveLength(6);
    expect(historyGrid(new Date(2021, 1, 1)).weeks).toHaveLength(6);
    close();
  });

  it("keeps records past 120 and multiple sessions on the same local date", () => {
    const { next, publish, close } = listen();
    const docs = Array.from({ length: 121 }, (_, i) => doc(String(i), new Date(2026, 11, i < 119 ? 3 : 1, 23, 59)));
    next({ docs, metadata: { fromCache: false } });
    expect(publish.mock.lastCall![0].days.get("2026-12-01").map((w: { id: string }) => w.id)).toEqual(["119", "120"]);
    close();
  });

  it("never confirms cached or pending emptiness and recovers after timeout", () => {
    vi.useFakeTimers();
    const { next, publish, close } = listen();
    next({ docs: [], metadata: { fromCache: true } });
    expect(publish.mock.lastCall![0].status).toBe("loading");
    vi.advanceTimersByTime(8000);
    expect(publish.mock.lastCall![0].status).toBe("error");
    next({ docs: [], metadata: { hasPendingWrites: true } });
    expect(publish.mock.lastCall![0].status).toBe("loading");
    next({ docs: [], metadata: { fromCache: false } });
    expect(publish.mock.lastCall![0].status).toBe("ready");
    close();
  });

  it("rejects old callbacks after retry, navigation or account change", () => {
    const first = listen();
    first.error();
    expect(first.publish.mock.lastCall![0].status).toBe("error");
    first.close();
    expect(mock.stop).toHaveBeenCalledOnce();
    const second = listen();
    const fresh = { docs: [], metadata: { fromCache: false } };
    first.next(fresh);
    expect(first.publish.mock.lastCall![0].status).toBe("error");
    second.next(fresh);
    expect(second.publish.mock.lastCall![0].status).toBe("ready");
    mock.user.uid = "other";
    second.error();
    expect(second.publish.mock.lastCall![0].status).toBe("ready");
    second.close();
  });

  it("regroups a moved record without leaving its original marker", () => {
    const date = new Date(2026, 11, 1);
    const [workout] = readWorkouts([doc("a", date)]);
    const days = groupHistory([{ ...workout, date: new Date(2026, 10, 30) }]);
    expect(days.has(toDateKey(date))).toBe(false);
    expect(days.get("2026-11-30")?.[0].id).toBe("a");
  });
});

describe("history labels", () => {
  it("separates cardio from lifting volume and respects display units", () => {
    const workouts = readWorkouts([
      doc("run", new Date(), [{ mode: "cardio", sets: [{ distanceKm: 5, durationSec: 1552 }] }]),
      doc("lift", new Date(), [{ sets: [{ weightKg: 50, reps: 6 }] }]),
    ]);
    expect(historyMetrics([workouts[0]], units)).toBe("5 km · 25:52");
    expect(historyMetrics(workouts, units)).toBe("5 km · 25:52 · 1 set · 300 kg volume");
    expect(historyMetrics(workouts, units, "day")).toBe("");
    expect(historyMetrics([...workouts, workouts[0]], units, "day")).toBe("10 km · 51:44");
    expect(historyMetrics([...workouts, workouts[1]], units, "day")).toBe("2 sets · 600 kg volume");
    expect(historyMetrics(workouts, { weight: "lbs", distance: "mi" })).toBe("3.11 mi · 25:52 · 1 set · 661 lbs volume");
  });
  it("requires two contributors per metric, including sessions with several sets", () => {
    const workouts = readWorkouts([
      doc("run", new Date(), [{ mode: "cardio", sets: [{ distanceKm: 2, durationSec: 600 }, { distanceKm: 3, durationSec: 900 }] }]),
      doc("bike", new Date(), [{ mode: "cardio", sets: [{ durationSec: 600 }] }]),
      doc("lift", new Date(), [{ sets: [{ weightKg: 50, reps: 6 }] }]),
      doc("pull-ups", new Date(), [{ sets: [{ reps: 6 }] }]),
    ]);
    expect(historyMetrics(workouts, units, "day")).toBe("35:00 · 2 sets");
    expect(historyMetrics([workouts[0]], units)).toBe("5 km · 25:00");
  });
  it("names special sets and avoids invented weight for bodyweight exercises", () => {
    expect(setLabel("warmup", 0)).toBe("Warm-up 1");
    expect(setLabel("backoff", 2)).toBe("Back-off 3");
    expect(historyMetrics(readWorkouts([doc("x", new Date(), [{ sets: [{ reps: 6 }] }])]), units)).toBe("1 set");
  });
});
