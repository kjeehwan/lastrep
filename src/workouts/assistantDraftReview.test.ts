import { beforeEach, expect, it, vi } from "vitest";
import type { AssistantRoutineDraft } from "./assistantDraftContract";
import { assistantDraftChanges, finishAssistantDraftReview, watchAssistantDraft } from "./assistantDraftReview";

const mock = vi.hoisted(() => {
  vi.stubGlobal("__DEV__", true);
  return { current: undefined as AssistantRoutineDraft | undefined, set: vi.fn(), update: vi.fn(), watch: vi.fn() };
});
vi.mock("expo-application", () => ({ applicationId: "com.kjeehwan.lastrep.dev" }));
vi.mock("../config/firebaseConfig", () => {
  const app = { options: { projectId: "lastrep-assistant-staging" } };
  return { auth: { app, currentUser: { uid: "owner" }, emulatorConfig: null }, db: { app } };
});
vi.mock("firebase/firestore", () => ({
  doc: (base: unknown, ...parts: string[]) => parts.length ? parts.join("/") : `${base}/generated`,
  collection: (base: string, name: string) => `${base}/${name}`,
  serverTimestamp: () => "server-time",
  onSnapshot: mock.watch,
  runTransaction: async (_db: unknown, operation: (transaction: unknown) => Promise<unknown>) => operation({
    get: async () => ({ exists: () => true, get: (field: string) => field === "assistantRoutineDraft" ? mock.current : undefined }),
    set: mock.set,
    update: mock.update,
  }),
}));

const plan: AssistantRoutineDraft["plan"] = {
  version: 1, title: "Short pull day", effortScale: "rpe",
  exercises: [{ name: "Cable Row", mode: "resistance", unit: "kg", restSec: 90, tempo: "", instructions: "",
    targets: { minReps: 8, maxReps: 12, targetRpe: null },
    sets: [{ reps: "8", weightKg: 25, targetRpe: 8, setType: "normal", distanceKm: null, durationSec: null }] }],
};

beforeEach(() => {
  mock.current = { draftId: "draft", revision: 2, status: "pending", original: null, plan, exerciseIds: ["exercise-1"] };
  mock.set.mockClear();
  mock.update.mockClear();
  mock.watch.mockClear();
});

it("shows live draft revisions only after Firestore confirms them", () => {
  const onDraft = vi.fn();
  const onError = vi.fn();
  watchAssistantDraft("owner", onDraft, onError);
  const receive = mock.watch.mock.calls[0][2];
  const snapshot = {
    exists: () => true,
    get: (field: string) => field === "assistantRoutineDraft" ? mock.current : field === "weightUnit" ? "lbs" : undefined,
  };
  receive({ ...snapshot, metadata: { fromCache: true, hasPendingWrites: false } });
  receive({ ...snapshot, metadata: { fromCache: false, hasPendingWrites: true } });
  expect(onDraft).not.toHaveBeenCalled();
  receive({ ...snapshot, metadata: { fromCache: false, hasPendingWrites: false } });
  expect(onDraft).toHaveBeenCalledWith(mock.current, "lbs");
  mock.current = { ...mock.current!, revision: 3 };
  receive({ ...snapshot, metadata: { fromCache: false, hasPendingWrites: false } });
  expect(onDraft).toHaveBeenLastCalledWith(mock.current, "lbs");
  expect(onError).not.toHaveBeenCalled();
});

it("saves a new draft under its proposed name and leaves an already-reviewed revision alone", async () => {
  mock.current = await finishAssistantDraftReview("owner", { draftId: "draft", revision: 2 }, "saved");
  expect(mock.current.status).toBe("saved");
  expect(mock.set).toHaveBeenCalledExactlyOnceWith("users/owner/routines/generated", expect.objectContaining({
    assistantDraftId: "draft", name: "Short pull day", exercises: [expect.objectContaining({ name: "Cable Row", restSec: 90, targets: plan.exercises[0].targets,
      sets: [expect.objectContaining({ reps: "8", defaultWeightKg: 25, targetRpe: 8 })] })],
  }));
  expect(mock.update).toHaveBeenCalledExactlyOnceWith("users/owner", { "assistantRoutineDraft.status": "saved" });
  await finishAssistantDraftReview("owner", { draftId: "draft", revision: 2 }, "saved");
  expect(mock.set).toHaveBeenCalledTimes(1);
});

it("identifies renamed and replaced exercises and saves a revised plan under a new routine ID", async () => {
  const current = mock.current!;
  const original = { ...plan, title: "Original", exercises: [{ ...plan.exercises[0], name: "Dumbbell Row" }] };
  mock.current = { ...current, original };
  expect(assistantDraftChanges(mock.current).map(change => change.detail)).toEqual([
    "Original → Short pull day", "Replaced with Cable Row",
  ]);
  await finishAssistantDraftReview("owner", { draftId: "draft", revision: 2 }, "saved");
  expect(mock.set).toHaveBeenCalledExactlyOnceWith("users/owner/routines/generated", expect.objectContaining({
    name: "Short pull day (assistant draft)",
  }));
});
