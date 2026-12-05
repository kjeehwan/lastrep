const centimetersPerInch = 2.54;
const inchesPerFoot = 12;

export function tdeeHeightRangeLabel(unit: unknown): string {
  return unit === "ft/in" ? "about 3 ft 3.4 in to 8 ft 2.4 in" : "100 to 250 cm";
}

export function feetAndInchesFromCm(raw: string) {
  const cm = Number(raw);
  if (!Number.isFinite(cm) || cm <= 0) return { feet: "", inches: "" };
  const tenthsOfAnInch = Math.round(cm / centimetersPerInch * 10);
  const tenthsPerFoot = inchesPerFoot * 10;
  return {
    feet: String(Math.floor(tenthsOfAnInch / tenthsPerFoot)),
    inches: String(tenthsOfAnInch % tenthsPerFoot / 10),
  };
}

export function tdeeHeightCmFromFeetAndInches(feet: string, inches: string): string {
  const wholeFeet = feet.trim();
  const inchText = inches.trim().replace(",", ".");
  if (!/^\d{1,2}$/.test(wholeFeet) || (inchText && !/^(?:\d{1,2}(?:\.\d*)?|\.\d+)$/.test(inchText))) return "";
  const inchValue = Number(inchText);
  if (inchValue >= inchesPerFoot) return "";
  const totalInches = Number(wholeFeet) * inchesPerFoot + inchValue;
  return String(Math.round(totalInches * centimetersPerInch * 100) / 100);
}
