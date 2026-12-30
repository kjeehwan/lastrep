import { EXERCISE_CATALOG, type ExerciseCatalogItem } from "./exerciseCatalog";
import { mergeExerciseCatalog } from "./exerciseIdentity";
import { indexExerciseSearch, type ExerciseSearchIndex } from "./exerciseSearch";

const builtInOnly: ExerciseCatalogItem[] = [];
const prepared = new WeakMap<ExerciseCatalogItem[], {
  catalog: ExerciseCatalogItem[];
  index: ExerciseSearchIndex;
}>();

// The loader publishes a new array for each public catalog snapshot. Share
// only its derived data across screens. Favorites and recent history stay local.
export function workoutExerciseCatalog(remote: ExerciseCatalogItem[] | null) {
  const snapshot = remote?.length ? remote : builtInOnly;
  const cached = prepared.get(snapshot);
  if (cached) return cached;

  const catalog = mergeExerciseCatalog(EXERCISE_CATALOG, snapshot);
  const result = { catalog, index: indexExerciseSearch(catalog) };
  prepared.set(snapshot, result);
  return result;
}
