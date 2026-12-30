import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildExerciseProgressInsights } from "../exerciseProgressInsights";
import { appendHistory, missingLast, parsePastWorkouts } from "./exerciseHistory";
import { setRowPresentation } from "./setPresentation";
import { readHistoryPage } from "./useExerciseHistory";

const store = vi.hoisted(() => ({ recent: vi.fn(), older: vi.fn() }));
vi.mock("../exerciseCatalog", () => ({ EXERCISE_CATALOG: [{ name: "Run", group: "cardio" }] }));
vi.mock("../../config/firebaseConfig", () => ({ auth: { currentUser: { uid: "demo" } }, db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...path: string[]) => path.join("/"),
  query: (...args: unknown[]) => args,
  orderBy: (...args: unknown[]) => args,
  limit: (n: number) => n,
  startAfter: (cursor: unknown) => ({ cursor }),
  getDocs: store.recent,
  getDocsFromServer: store.older,
}));

const record = (i: number, name = "Bench Press", weight = 80, date = new Date(2026, 11, 24 - i)) => ({
  id: String(i),
  data: () => ({
    date: { toDate: () => date },
    exercises: [{ name, sets: [
      { weightKg: 40, reps: 10, setType: "warmup" },
      { weightKg: weight, reps: 6, rpe: 8, setType: "normal" },
    ] }],
  }),
});
const snapshot = (docs: ReturnType<typeof record>[], metadata = {}) => ({ size: docs.length, docs, metadata });
const recent = Array.from({ length: 20 }, (_, i) => record(i));
const target = [{ name: "Leg Press" }];
beforeEach(() => { vi.resetAllMocks(); });

describe("exercise history paging", () => {
  it("combines reviewed spellings across pages without renaming records or including grip variants", async () => {
    const docs = [record(0, "Seated Cable Rows", 80), record(1, "Wide Grip Seated Cable Row", 150), record(2, "Seated Cable Row", 90)];
    const parsed = parsePastWorkouts(docs);
    const first = appendHistory(undefined, parsed.slice(0, 1));
    expect(missingLast(first, [{ name: "Seated Cable Row" }])).toBe(false);
    const index = appendHistory(first, parsed);
    const sessions = index.sessions.get("seated cable row")!;
    expect(sessions).toHaveLength(2);
    expect(index.latest.get("seated cable row")?.[1].weightKg).toBe(80);
    expect(buildExerciseProgressInsights(sessions).best?.estimatedOneRepMaxKg).toBe(108);
    expect(parsed[0].exercises[0].name).toBe("Seated Cable Rows");
  });

  it("finds Last beyond 20, keeps the recent picker bounded and includes an older PR beyond 120", async () => {
    const docs = Array.from({ length: 126 }, (_, i) =>
      i === 20 ? record(i, " leg PRESS ", 95) : i === 65 ? record(i, "Leg Press", 75)
        : i === 125 ? record(i, "Leg Press", 120) : record(i));
    store.recent.mockResolvedValue(snapshot(docs.slice(0, 20)));
    for (let page = 20; page < docs.length; page += 50) store.older.mockResolvedValueOnce(snapshot(docs.slice(page, page + 50)));
    const first = await readHistoryPage("demo");
    expect(store.recent).toHaveBeenCalledWith(["users/demo/workouts", ["date", "desc"], 20]);
    expect(store.older).not.toHaveBeenCalled();
    expect(missingLast(first.index, target)).toBe(true);
    const next = await readHistoryPage("demo", first);
    expect(store.older).toHaveBeenCalledWith(["users/demo/workouts", ["date", "desc"], { cursor: docs[19] }, 50]);
    expect(missingLast(next.index, [...target, { name: "Bench Press" }])).toBe(false);
    expect(next.status).toBe("more");
    const last = next.index.latest.get("leg press")!;
    expect(setRowPresentation([{ setType: "warmup" }, { setType: "normal" }], last).map(r => r.previous?.weightKg)).toEqual([undefined, 95]);
    const final = await readHistoryPage("demo", await readHistoryPage("demo", next));
    expect(final.status).toBe("complete");
    expect(final.recent).toBe(first.recent);
    expect(final.recent).toHaveLength(20);
    expect(final.index.latest.get("leg press")).toBe(last);
    const entries = final.index.sessions.get("leg press")!;
    expect(entries.map(session => session.id)).toEqual(["20:0", "65:0", "125:0"]);
    const insights = buildExerciseProgressInsights(entries);
    expect(insights.best?.estimatedOneRepMaxKg).toBe(144);
    expect(insights.latest?.estimatedOneRepMaxKg).toBe(114);
    expect(insights.sessions.filter(s => s.isStrengthPr).map(s => s.key)).toEqual(["125:0"]);
  });

  it("retains the previous cursor on failed reads, rejects another account and confirms empty only at the end", async () => {
    store.recent.mockResolvedValue(snapshot(recent));
    const first = await readHistoryPage("demo");
    await expect(readHistoryPage("other", first)).rejects.toThrow("Invalid history cursor");
    expect(store.older).not.toHaveBeenCalled();
    store.older.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(snapshot([]));
    await expect(readHistoryPage("demo", first)).rejects.toThrow("offline");
    const retry = await readHistoryPage("demo", first);
    expect(store.older.mock.calls[0]).toEqual(store.older.mock.calls[1]);
    expect(retry.status).toBe("complete");
    expect(retry.index.sessions.has("leg press")).toBe(false);
  });

  it.each([{ fromCache: true }, { hasPendingWrites: true }])("does not certify partial data %j", async metadata => {
    store.recent.mockResolvedValueOnce(snapshot([], metadata)).mockResolvedValueOnce(snapshot(recent));
    expect((await readHistoryPage("demo")).status).toBe("error");
    const page = await readHistoryPage("demo");
    store.older.mockResolvedValue(snapshot([], metadata));
    const incomplete = await readHistoryPage("demo", page);
    expect(incomplete.status).toBe("error");
    expect(incomplete.cursor).toBe(page.cursor);
  });

  it("deduplicates document IDs without merging sessions that have identical timestamps", () => {
    const same = new Date(2026, 11, 1);
    const workouts = parsePastWorkouts([record(1, "Row", 85, same), record(2, "Row", 70, same)]);
    const index = appendHistory(appendHistory(undefined, workouts.slice(0, 1)), workouts);
    expect(index.sessions.get("row")?.map(session => session.id)).toEqual(["1:0", "2:0"]);
    expect(buildExerciseProgressInsights(index.sessions.get("row")!).sessions.map(s => s.isStrengthPr)).toEqual([true, false]);
  });

  it("keeps warmup history without masking a previous working set, and preserves cardio values", () => {
    const workouts = parsePastWorkouts([record(1), record(2)]);
    workouts[0].exercises[0].sets.pop();
    workouts[1].exercises.push({ name: "Run", mode: "cardio", sets: [{ weightKg: null, reps: "", distanceKm: 5, durationSec: 1500 }] });
    const index = appendHistory(undefined, workouts);
    expect(index.sessions.get("bench press")).toHaveLength(2);
    expect(index.latest.get("bench press")).toBe(workouts[1].exercises[0].sets);
    expect(index.latest.get("run")?.[0]).toMatchObject({ distanceKm: 5, durationSec: 1500 });
  });
});
