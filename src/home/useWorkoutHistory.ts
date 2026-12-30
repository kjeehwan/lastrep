import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { auth, db } from "../config/firebaseConfig";
import { groupHistory, historyGrid, readWorkouts } from "./workoutHistory";

type HistoryState = {
  request: object;
  status: "ready" | "loading" | "error";
  days: ReturnType<typeof groupHistory>;
};

export function useWorkoutHistory(uid: string, month: Date) {
  const [attempt, setAttempt] = useState(0);
  const grid = useMemo(() => historyGrid(month), [month]);
  const request = useMemo(() => ({ uid, grid, attempt }), [uid, grid, attempt]);
  const [state, setState] = useState<HistoryState>();
  useEffect(() => subscribeToHistory(request.uid, request.grid, result => {
    setState({ request, ...result });
  }), [request]);

  const current = state?.request === request ? state : undefined;
  return { grid, days: current?.days, status: current?.status ?? "loading", retry: () => setAttempt(n => n + 1) };
}

export function subscribeToHistory(uid: string, grid: ReturnType<typeof historyGrid>,
  update: (result: Omit<HistoryState, "request">) => void) {
  let active = true;
  let days: HistoryState["days"] = new Map();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const publish = (status: HistoryState["status"]) => {
    if (active && auth.currentUser?.uid === uid) update({ status, days });
  };
  const fail = () => { clearTimeout(timer); publish("error"); };
  const pending = () => {
    publish("loading");
    clearTimeout(timer);
    timer = setTimeout(fail, 8000);
  };
  pending();
  const ref = collection(db, "users", uid, "workouts");
  const unsubscribe = onSnapshot(query(ref, where("date", ">=", grid.start),
    where("date", "<", grid.end), orderBy("date", "desc")),
  { includeMetadataChanges: true }, snapshot => {
    clearTimeout(timer);
    // A cache hit can be only a fraction of the month, even when it has records.
    try {
      days = groupHistory(readWorkouts(snapshot.docs));
    } catch {
      fail();
      return;
    }
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) pending();
    else publish("ready");
  }, fail);
  return () => { active = false; clearTimeout(timer); unsubscribe(); };
}
