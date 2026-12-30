import type { SharedWorkoutPlan } from "./sharingService";
// Only the navigation token travels in route params. Keep the routine tied to its owner.
let nextRoutineToken = 0;
let savedRoutine: { uid: string; id: string; token: string } | null = null;
export function queueSavedRoutine(uid: string, id: string) {
  const token = `shared-routine-${Date.now()}-${++nextRoutineToken}`;
  savedRoutine = { uid, id, token };
  return token;
}
export function savedRoutineFor(uid: string, token: string) {
  return savedRoutine?.uid === uid && savedRoutine.token === token ? savedRoutine.id : null;
}
export function clearSavedRoutine(token?: string) {
  if (!token || savedRoutine?.token === token) savedRoutine = null;
}

let pending: { uid: string; plan: SharedWorkoutPlan } | null = null;
export function queueSharedWorkout(uid: string, plan: SharedWorkoutPlan) {
  pending = { uid, plan };
}
export function popSharedWorkout(uid: string) {
  const value = pending;
  pending = null;
  return value?.uid === uid ? value.plan : null;
}
