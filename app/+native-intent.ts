import { restAlertLinkToken } from "../src/workouts/workoutLog/restAlertLink";

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  // The notification handler waits for normal auth routing before opening Workout.
  return restAlertLinkToken(path) ? (initial ? "/" : "") : path;
}
