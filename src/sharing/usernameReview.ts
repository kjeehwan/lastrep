export type UsernameReview = { previous: string; next: string };

// A confirmation only covers the exact name pair the person reviewed.
export function usernameAction(pilot: boolean, previous: string, next: string, review: UsernameReview | null) {
  if (!pilot || !previous) return "save";
  if (next === previous) return "unchanged";
  return review?.previous === previous && review.next === next ? "confirm" : "review";
}
