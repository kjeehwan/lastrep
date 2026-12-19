export type RestAlertWorkout = { uid: string; slot: string; exerciseId: string };

export function restAlertLinkToken(url: string) {
  return /^lastrep(?:-dev)?:\/\/rest-finished\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.exec(url)?.[1] ?? null;
}

let pending: { token: string; workout: RestAlertWorkout } | null = null;

export function requestRestAlertWorkout(token: string, workout: RestAlertWorkout) {
  pending = { token, workout };
}

export function takeRestAlertWorkout(token: string, uid: string) {
  if (pending?.token !== token) return null;
  const { workout } = pending;
  pending = null;
  return workout.uid === uid ? workout : null;
}

export function matchesRestAlertExercise(draft: Record<string, unknown> | undefined, exerciseId: string) {
  return !draft?.routineBuilderMode && !draft?.completedProgramWorkoutId &&
    Array.isArray(draft?.exercises) && draft.exercises.some(exercise => exercise?.id === exerciseId);
}
