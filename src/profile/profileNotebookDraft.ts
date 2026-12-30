import { tdeeHeightRangeLabel } from "./tdeeHeight";

export const profileEditorFields = {
  identity: ["nickname", "description", "profilePhotoUri"],
  training: ["trainingPhase", "trainingPhaseEdit"], diet: ["dietPhase", "dietPhaseEdit"], availability: ["availabilityDays"],
  units: ["weightUnit", "distanceUnit", "heightUnit", "energyUnit", "effortScale", "bodyWeight", "muscleMass", "leanMass", "cutCalories", "maintainCalories", "bulkCalories"],
  body: ["bodyWeight", "bodyFatPercent", "muscleMass", "leanMass"],
  tdee: ["bodyWeight", "tdeeAge", "tdeeHeightCm", "tdeeSex", "tdeeActivity", "cutCalories", "maintainCalories", "bulkCalories"],
  nutrition: ["cutCalories", "maintainCalories", "bulkCalories", "proteinTargetGrams"],
  sleep: ["sleepTargetHours"],
} as const;
export type ProfileEditor = keyof typeof profileEditorFields;

export function profileMeasurementChanged(raw: string, saved: string | undefined, previousUnit: string, nextUnit: string, mass = true): boolean {
  if (!raw.trim() || !Number.isFinite(Number(raw))) return false;
  if (!saved?.trim()) return true;
  let expected = Number(saved);
  if (mass && previousUnit !== nextUnit) {
    const kg = previousUnit === "lbs" ? expected * 0.453592 : expected;
    expected = Math.round((nextUnit === "lbs" ? kg * 2.20462 : kg) * 100) / 100;
  }
  return Math.abs(Number(raw) - expected) > 0.000001;
}

/** Cancelling one sheet must not revert remote updates or drafts in other sections. */
export function cancelProfileSection(current: string, before: string, section: ProfileEditor): string {
  const result = JSON.parse(current), original = JSON.parse(before);
  for (const key of profileEditorFields[section]) result[key] = original[key];
  return JSON.stringify(result);
}

const metricLabels = {
  bodyWeight: "Weight", bodyFatPercent: "Body fat", leanMass: "Lean body mass", muscleMass: "Skeletal muscle",
  cutCalories: "Cut", maintainCalories: "Maintain", bulkCalories: "Bulk", proteinTargetGrams: "Protein",
};

export function profileMetricError(section: ProfileEditor, snapshot: string, beforeSnapshot?: string) {
  const value = JSON.parse(snapshot);
  const before = beforeSnapshot ? JSON.parse(beforeSnapshot) : null;
  const keys = section === "body" || section === "nutrition" ? profileEditorFields[section]
    : section === "tdee" && !before?.bodyWeight ? ["bodyWeight"] as const : [];
  for (const key of keys) {
    const label = metricLabels[key];
    const raw = value[key]?.trim() ?? "";
    const number = Number(raw);
    if (!raw) {
      if (section === "body" && before?.[key]?.trim()) return { label, message: "To remove a measurement, use Progress on Home." };
      continue;
    }
    if (!Number.isFinite(number) || number <= 0) return { label, message: label + " must be greater than zero." };
    if (key === "bodyFatPercent" && number > 100) return { label, message: "Body fat cannot exceed 100%." };
    if (section !== "nutrition" && key !== "bodyFatPercent" && number * (value.weightUnit === "lbs" ? 0.453592 : 1) > 500) {
      return { label, message: label + " cannot exceed 500 kg (1,102 lb)." };
    }
  }
  return null;
}

export function validateProfileEditor(section: ProfileEditor, snapshot: string, beforeSnapshot?: string): string | null {
  const value = JSON.parse(snapshot);
  if (section === "sleep") {
    const hours = Number(value.sleepTargetHours);
    if (!value.sleepTargetHours.trim() || !Number.isFinite(hours) || Math.round(hours * 10) <= 0 || hours > 24) return "Enter a sleep target from 0.1 to 24 hours.";
  }
  const metricError = profileMetricError(section, snapshot, beforeSnapshot);
  if (metricError) return metricError.message;
  if (section === "tdee" && (value.tdeeAge.trim() || value.tdeeHeightCm.trim())) {
    const age = Number(value.tdeeAge), height = Number(value.tdeeHeightCm);
    if (!Number.isFinite(age) || age < 13 || age > 100 || !Number.isFinite(height) || height < 100 || height > 250) {
      return `Enter an age from 13 to 100 and a height from ${tdeeHeightRangeLabel(value.heightUnit)}.`;
    }
  }
  return null;
}
