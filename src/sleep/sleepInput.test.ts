import { expect, it } from "vitest";
import { completeTime, dialHandles, dragTime, timeDraft } from "./sleepInput";
import { sleepMinutesTime, sleepTimeMinutes } from "./sleepSessionModel";

it("accepts short and full times, including a fourth digit after a valid short time", () => {
  expect(completeTime(timeDraft("700"))).toBe("07:00");
  expect(completeTime(timeDraft("7:05"))).toBe("07:05");
  expect(completeTime(timeDraft("0700"))).toBe("07:00");
  expect(completeTime(timeDraft(timeDraft("130") + "0"))).toBe("13:00");
  for (const input of ["", "7", "07", "799", "2400"]) {
    expect(sleepTimeMinutes(completeTime(timeDraft(input)))).toBeNull();
  }
});

it("keeps hit boxes apart around the whole dial, including midnight", () => {
  for (let start = 0; start < 1440; start += 5) {
    for (const length of [0, 1, 15, 30, 60, 180, 195, 480, 1435]) {
      const { bedtime: a, wakeTime: b } = dialHandles(start, (start + length) % 1440);
      if (Math.max(Math.abs(a.center.x - b.center.x), Math.abs(a.center.y - b.center.y)) < 48) {
        throw Error(`Overlapping hit boxes at ${start} + ${length}`);
      }
    }
  }
});

it("offset handles preserve the real start and end, including a drag past midnight", () => {
  const { bedtime, wakeTime } = dialHandles(1435, 10);
  for (const h of [bedtime, wakeTime]) {
    const angle = Math.atan2(h.center.x, -h.center.y);
    expect(sleepMinutesTime(dragTime(angle, h.offset))).toBe(h === bedtime ? "23:55" : "00:10");
    expect(sleepMinutesTime(dragTime(angle + Math.PI / 24, h.offset))).toBe(h === bedtime ? "00:25" : "00:40");
  }
});
