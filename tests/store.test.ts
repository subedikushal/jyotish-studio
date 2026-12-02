import { describe, expect, it } from "vitest";
import { SAMPLE, chartFromJson, parseJhd, toJhd } from "../src/ui/store";

describe("reading saved kundalis from JSON", () => {
  it("keeps a valid kundali as it is", () => {
    expect(chartFromJson(JSON.parse(JSON.stringify(SAMPLE)))).toEqual(SAMPLE);
  });

  it("rejects values that are not a kundali", () => {
    for (const value of [null, 3, "chart", [], {}, { ...SAMPLE, lat: 91 }, { ...SAMPLE, month: 13 }, { ...SAMPLE, hour: "12" }, { ...SAMPLE, tz: Number.NaN }, { ...SAMPLE, year: 1.5 }]) {
      expect(chartFromJson(value), JSON.stringify(value)).toBeNull();
    }
  });

  it("drops unknown fields, wrong types and over-long text", () => {
    const c = chartFromJson({ ...SAMPLE, extra: "<script>", name: { toString: 1 }, place: "x".repeat(1000), alt: "high", gender: "other", __proto__: { polluted: true } });
    expect(c).not.toBeNull();
    expect(c).not.toHaveProperty("extra");
    expect(c?.name).toBe("");
    expect(c?.place).toHaveLength(200);
    expect(c).not.toHaveProperty("alt");
    expect(c?.gender).toBe("unknown");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("gives an id to a kundali that has none", () => {
    const { id: _id, ...rest } = SAMPLE;
    expect(chartFromJson(rest)?.id).toMatch(/^c-/);
  });

  it("reads back what it writes as .jhd", () => {
    const back = parseJhd(toJhd(SAMPLE), SAMPLE.name);
    expect(back).toMatchObject({ year: 2026, month: 3, day: 27, hour: 12, minute: 34 });
    expect(back?.lat).toBeCloseTo(SAMPLE.lat, 3);
    expect(back?.lon).toBeCloseTo(SAMPLE.lon, 3);
  });
});
