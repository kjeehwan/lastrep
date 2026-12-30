import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { collection, getDocs, getDocsFromServer, limit, orderBy, query, startAfter, type QueryDocumentSnapshot } from "firebase/firestore";
import { auth, db } from "../../config/firebaseConfig";
import { appendHistory, missingLast, parsePastWorkouts, type HistoryIndex } from "./exerciseHistory";
import { normalizeExerciseName, type Exercise, type PastWorkout } from "./workoutLogModel";

type History = {
  uid: string;
  recent: PastWorkout[];
  index: HistoryIndex;
  cursor?: QueryDocumentSnapshot;
  status: "more" | "complete" | "error";
};

export async function readHistoryPage(uid: string, previous?: History): Promise<History> {
  if (previous && (previous.uid !== uid || !previous.cursor)) throw new Error("Invalid history cursor");
  const size = previous ? 50 : 20;
  const ref = collection(db, "users", uid, "workouts");
  // The snapshot cursor also orders tied dates by document ID. Never advance
  // through a partial local cache or infer that its last document ends history.
  const search = query(ref, orderBy("date", "desc"),
    ...(previous?.cursor ? [startAfter(previous.cursor)] : []), limit(size));
  const snap = previous ? await getDocsFromServer(search) : await getDocs(search);
  const incomplete = snap.metadata.fromCache || snap.metadata.hasPendingWrites;
  if (incomplete && previous) return { ...previous, status: "error" };
  const workouts = parsePastWorkouts(snap.docs);
  return {
    uid,
    recent: previous?.recent ?? workouts,
    index: appendHistory(previous?.index, workouts),
    cursor: incomplete ? undefined : snap.docs.at(-1),
    status: incomplete ? "error" : snap.size < size ? "complete" : "more",
  };
}

const empty = appendHistory(undefined, []);
const noWorkouts: PastWorkout[] = [];

export function useExerciseHistory(uid: string | null, editorActive: boolean, exercises: Exercise[], selected: string | null) {
  const [history, setHistory] = useState<History>();
  const pending = useRef<AbortController | null>(null);
  if (history && history.uid !== uid) setHistory(undefined);
  const current = history?.uid === uid ? history : undefined;
  const index = current?.index ?? empty;
  const pastWorkouts = current?.recent ?? noWorkouts;
  const recentExercises = useMemo(() => [...new Set(pastWorkouts.flatMap(workout =>
    workout.exercises.map(exercise => exercise.name)))], [pastWorkouts]);

  useEffect(() => () => { pending.current?.abort(); }, [uid]);

  // Called after draft hydration and after saving. Keep this callback stable
  // so progress through older pages cannot restart hydration.
  const loadPastWorkouts = useCallback(async () => {
    const owner = auth.currentUser?.uid;
    if (!owner) return;
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setHistory(undefined);
    const result = await readHistoryPage(owner).catch(() => ({
      uid: owner, recent: noWorkouts, index: empty, status: "error" as const,
    }));
    if (!request.signal.aborted && auth.currentUser?.uid === owner) setHistory(result);
  }, []);

  const needsLast = missingLast(index, exercises);
  const more = editorActive && (needsLast || !!selected) && current?.status === "more";
  useEffect(() => {
    if (!more || !current || auth.currentUser?.uid !== current.uid) return;
    const request = pending.current;
    let active = true;
    void readHistoryPage(current.uid, current).catch(() => ({ ...current, status: "error" as const })).then(next => {
      if (active && !request?.signal.aborted && auth.currentUser?.uid === current.uid) setHistory(next);
    });
    return () => { active = false; };
  }, [more, current]);

  const retry = () => {
    if (current?.cursor) setHistory({ ...current, status: "more" });
    else void loadPastWorkouts();
  };

  return {
    loadPastWorkouts, pastWorkouts, recentExercises, retry,
    previousExerciseSetsByName: index.latest,
    entries: index.sessions.get(normalizeExerciseName(selected ?? "")),
    checkingLast: needsLast && current?.status !== "complete",
    unverifiedLast: current?.status === "error" && !current.cursor && exercises.length > 0,
    complete: current?.status === "complete", failed: current?.status === "error",
  };
}
