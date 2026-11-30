import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Timestamp } from "firebase/firestore";
import { loadWorkoutPlanContext } from "./loadWorkoutPlanContext";
import { getNutritionProfile, parseNutritionProfile } from "../../nutrition/meals";
import { getSleepProfile, parseSleepProfile } from "../../sleep/sleep";
import { toLocalDateKey } from "./todayPlanContext";
import { homeSleepSummary } from "../../home/homeSleep";
import { recentDailyPeriods } from "../../home/notebookPresentation";
import { providerSleepEntry } from "../../sleep/healthSleepImport";
import { deriveSleepDays, sleepDurationText } from "../../sleep/sleepSessionModel";
import { sleepSummary, summarizeSleepDays } from "../../sleep/sleepJournalSummary";

const fake = vi.hoisted(() => ({ users: {} as Record<string, any>, reads: vi.fn() }));
vi.mock("../../config/firebaseConfig", () => ({ db: {}, auth: {} }));
vi.mock("react-native", () => ({ Platform: { OS: "web" }, Linking: {} }));
vi.mock("expo-application", () => ({ applicationId: "test" }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));
vi.mock("../../ui/appDialog", () => ({ confirmAppDialog: vi.fn() }));
vi.mock("firebase/firestore", async original => ({
  ...await original<typeof import("firebase/firestore")>(),
  doc: (_db: unknown, ...path: string[]) => path.join("/"),
  collection: (_db: unknown, ...path: string[]) => path.join("/"),
  query: (ref: unknown) => ref, where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(),
  getDoc: async (path: string) => {
    fake.reads(path);
    return { exists: () => path in fake.users, data: () => fake.users[path] };
  },
  getDocs: async () => ({ docs: [], forEach: () => {} }),
}));
const planned = { source: "draft" as const, title: "Synthetic bench", exerciseNames: ["Bench press"] };
beforeEach(() => {
  fake.users = {}; fake.reads.mockClear();
  vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-11-06T10:00Z"));
});
afterEach(() => vi.useRealTimers());

it("derives nutrition, sleep and recovery from one profile read", async () => {
  const now = Timestamp.now();
  fake.users["users/alice"] = {
    trainingPhase: "Strength", dietPhase: "Maintain",
    nutritionProfile: { calorieTargetsByDietPhase: { Cut: 2400, Maintain: 2900, Bulk: 3200 }, proteinTargetGrams: 150 },
    sleepSettings: { targetHours: 9 },
    sleepProfile: { latestSleepHours: 2, source: "manual", journalSummary: {
      latestSleepHours: 8, source: "health", sampleRecordedAt: now, recentNightlyHours: [],
    } },
    recoveryCheckIn: { dateKey: toLocalDateKey(new Date()), ratings: { soreness: 2, fatigue: 3, motivation: 8 }, painAnswered: true },
  };
  const result = await loadWorkoutPlanContext("alice", planned);
  expect(fake.reads.mock.calls).toEqual([["users/alice"]]);
  expect(result.inputs).toMatchObject({ trainingPhase: "Strength", sleepHours: 8, sleepSource: "health",
    soreness: 2, fatigue: 3, motivation: 8, nutrition: { calorieTarget: 2900 } });
  expect(result.sleepTargetHours).toBe(9);
});

it("preserves standalone loader parsing, including journal-summary precedence", async () => {
  const user = { nutritionProfile: { proteinTargetGrams: 150.6, mealSections: ["Lunch", "", 1] },
    sleepProfile: { latestSleepHours: 2, journalSummary: { latestSleepHours: 8, source: "manual" } } };
  fake.users["users/alice"] = user;
  expect(await getNutritionProfile("alice")).toEqual(parseNutritionProfile(user.nutritionProfile));
  expect(await getSleepProfile("alice")).toEqual(parseSleepProfile(user.sleepProfile));
  expect(parseSleepProfile(user.sleepProfile).latestSleepHours).toBe(8);
  expect(parseNutritionProfile(user.nutritionProfile)).toMatchObject({ proteinTargetGrams: 151, mealSections: ["Lunch"] });
});

it("displays an imported daily duration consistently while keeping the readiness average separate", () => {
  const imported = (id: string, day: string, end: string) => providerSleepEntry({
    startTime: `${day}T00:00:00Z`, endTime: `${day}T${end}Z`,
    endZoneOffset: { totalSeconds: 0 },
    metadata: { id, dataOrigin: "synthetic-tracker" },
  }, "test-device");
  const { days } = deriveSleepDays([
    imported("previous", "2026-11-03", "05:30:00"),
    imported("latest", "2026-11-05", "06:30:00"),
  ]);
  const profile = parseSleepProfile({ journalSummary: sleepSummary(summarizeSleepDays(days)) });
  const { latest, history, readinessAverage } = homeSleepSummary(profile.recentNightlyHours, "2026-11-06");

  expect(readinessAverage).toBe(6);
  expect(latest?.dateKey).toBe("2026-11-05");
  expect(sleepDurationText(latest!.sleepHours)).toBe(sleepDurationText(days[0].hours));
  expect(sleepDurationText(history[1].value, "clock")).toBe("6:30");
  const [week] = recentDailyPeriods(history, new Date(2026, 10, 6, 12), true);
  expect(week.average).toBe(6);
  expect(week.recordedDays).toBe(2);
});

it("retains saved minutes for Home and distinguishes missing sleep from recorded zero", () => {
  const profile = parseSleepProfile({ latestSleepHours: 6.483, recentNightlyHours: [
    { dateKey: "2026-11-05", sleepHours: 6.483, source: "health" },
    { dateKey: "2026-11-04", sleepHours: 0, source: "health" },
    { dateKey: "2026-11-31", sleepHours: 8, source: "manual" },
  ] });
  const { latest, history } = homeSleepSummary(profile.recentNightlyHours, "2026-11-06");
  expect(profile.latestSleepHours).toBe(6.5);
  expect(sleepDurationText(latest!.sleepHours)).toBe("6 h 29 min");
  expect(history.map((point) => point.key)).toEqual(["2026-11-04", "2026-11-05"]);
  const [week] = recentDailyPeriods(history, new Date(2026, 10, 6, 12), true);
  expect(week.days.slice(0, 3).map((day) => day.value)).toEqual([null, 6.483, 0]);
  const empty = homeSleepSummary([], "2026-11-06");
  expect(empty).toEqual({ latest: null, history: [], readinessAverage: null });
});

it("retains defaults without carrying another account's targets", async () => {
  fake.users["users/alice"] = { sleepSettings: { targetHours: 9 } };
  fake.users["users/bob"] = {};
  expect((await loadWorkoutPlanContext("alice", planned)).sleepTargetHours).toBe(9);
  const bob = await loadWorkoutPlanContext("bob", planned);
  expect(bob.sleepTargetHours).toBe(7);
  expect(bob.inputs.sleepHours).toBe(7);
  expect(bob.inputs.nutrition?.calorieTarget).toBeNull();
  expect(fake.reads.mock.calls).toEqual([["users/alice"], ["users/bob"]]);
});

it("rejects missing accounts rather than deriving a fabricated profile", async () => {
  await expect(loadWorkoutPlanContext("missing", planned)).rejects.toThrow("profile is unavailable");
});
