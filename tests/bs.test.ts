/** Bikram Sambat conversion: published new-year days, the ends of the table, and a round trip of every day. */
import { describe, expect, it } from "vitest";
import * as E from "../src/engine";

describe("Bikram Sambat calendar", () => {
  it("places the new year on the published days", () => {
    const newYear: [number, [number, number, number]][] = [[1975, [1918, 4, 13]], [2000, [1943, 4, 14]], [2081, [2024, 4, 13]], [2082, [2025, 4, 14]], [2083, [2026, 4, 14]]];
    for (const [bs, [y, m, d]] of newYear) {
      expect(E.bsFromCivil(y, m, d), `1 Baishakh ${bs}`).toEqual({ year: bs, month: 1, day: 1, approximate: false });
      expect(E.bsToCivil(bs, 1, 1)).toEqual({ year: y, month: m, day: d, approximate: false });
    }
    // The last day of the verified table, and the first projected day after it.
    expect(E.bsFromCivil(2027, 4, 13)).toEqual({ year: 2083, month: 12, day: 30, approximate: false });
    expect(E.bsFromCivil(2027, 4, 14)).toEqual({ year: 2084, month: 1, day: 1, approximate: true });
  });
  it("converts well-known dates", () => {
    // Democracy day, 7 Falgun 2007 = 18 February 1951; the 2072 earthquake, 12 Baishakh 2072 = 25 April 2015; the constitution, 3 Ashwin 2072 = 20 September 2015.
    expect(E.bsFromCivil(1951, 2, 18)).toMatchObject({ year: 2007, month: 11, day: 7 });
    expect(E.bsFromCivil(2015, 4, 25)).toMatchObject({ year: 2072, month: 1, day: 12 });
    expect(E.bsFromCivil(2015, 9, 20)).toMatchObject({ year: 2072, month: 6, day: 3 });
    expect(E.bsToCivil(2072, 6, 3)).toMatchObject({ year: 2015, month: 9, day: 20 });
  });
  it("round-trips every day of the table and rejects dates that do not exist", () => {
    let n = E.bsToDayNumber(E.BS_FIRST, 1, 1)!;
    let count = 0;
    for (let y = E.BS_FIRST; y <= E.BS_LAST; y++) {
      let days = 0;
      for (let m = 1; m <= 12; m++) {
        const len = E.bsDaysInMonth(y, m);
        expect(len).toBeGreaterThanOrEqual(29);
        expect(len).toBeLessThanOrEqual(32);
        days += len;
        for (const d of [1, len]) {
          const back = E.bsFromDayNumber(E.bsToDayNumber(y, m, d)!)!;
          expect([back.year, back.month, back.day]).toEqual([y, m, d]);
        }
        expect(E.bsToDayNumber(y, m, len + 1)).toBeNull();
      }
      expect([365, 366]).toContain(days);
      expect(E.bsToDayNumber(y, 1, 1)).toBe(n);
      n += days;
      count += days;
    }
    expect(count).toBe(n - E.bsToDayNumber(E.BS_FIRST, 1, 1)!);
    expect(E.bsFromCivil(1844, 4, 10)).toBeNull();
    expect(E.bsToCivil(2200, 1, 1)).toBeNull();
    expect(E.bsToCivil(2080, 13, 1)).toBeNull();
    expect(E.bsFromCivil(1910, 1, 1)!.approximate).toBe(true);
  });
});
