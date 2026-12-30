import { expect, it } from "vitest";
import { recordedAverage } from "./recordedAverage";

it("uses logged days for sparse weeks without hiding actual zeros", () => {
  const blanks = Array.from({ length: 6 }, () => ({ value: 0, missing: true }));
  expect(recordedAverage(blanks)).toEqual({ average: null, recordedDays: 0 });
  expect(recordedAverage([...blanks, { value: 1156 }])).toEqual({ average: 1156, recordedDays: 1 });
  expect(recordedAverage([{ value: 0 }, { value: 1156 }, { value: null }])).toEqual({ average: 578, recordedDays: 2 });
});
