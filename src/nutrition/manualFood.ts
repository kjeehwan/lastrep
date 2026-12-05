export type ManualFood = { name: string; calories: number; proteinGrams: number; carbGrams: number; fatGrams: number };
export function parseManualFood(name: string, values: string[]): ManualFood | null {
  const clean = name.trim();
  if (!clean || clean.length > 80 || values.length !== 4) return null;
  const amounts = values.map((value) => {
    const input = value.trim();
    if (!input) return Number.NaN;
    return Number(/^\+?(?:\d+,\d*|,\d+)$/.test(input) ? input.replace(",", ".") : input);
  });
  if (amounts.some((amount) => !Number.isFinite(amount) || amount < 0)) return null;
  const [calories, proteinGrams, carbGrams, fatGrams] = amounts;
  return { name: clean, calories, proteinGrams, carbGrams, fatGrams };
}
