/** What the kundali pages state: birth details, the twelve houses, the conditions commonly noted and the Vimsottari periods. */
import { describe, expect, it } from "vitest";
import * as E from "../src/engine";

const india: E.BirthData = { name: "India", year: 1947, month: 8, day: 15, hour: 0, minute: 0, second: 1, tz: 5.5, lat: 28 + 40 / 60, lon: 77 + 13 / 60 };
const chart = E.computeChart(india);
const date = (jd: number) => { const d = E.fromJulianDay(jd + 5.5 / 24); return [d.year, d.month, d.day]; };

describe("birth details", () => {
  it("lists what a kundali opens with (India 1947)", () => {
    const j = E.janmaDetails(chart);
    // Taurus lagna, Moon in Cancer in the first quarter of Pushya, born on Krishna Trayodasi, a Thursday night.
    expect([E.SIGNS[j.lagna], j.lagnaLord, E.SIGNS[j.rashi], j.rashiLord, E.SIGNS[j.sunSign]]).toEqual(["Taurus", "Venus", "Cancer", "Moon", "Cancer"]);
    expect([E.NAKSHATRAS[j.nakshatra], j.pada, j.nakshatraLord, j.syllable, j.syllableDevanagari]).toEqual(["Pushya", 1, "Saturn", "Hu", "हू"]);
    expect([j.tithi, j.paksha, j.weekday, j.dayBirth, j.gandamoola]).toEqual(["Krishna Trayodasi", "Krishna", "Thursday", false, false]);
    // Pushya is a deva star of the middle nadi with the sheep as its yoni; Cancer is a Brahmin, water-dwelling sign.
    expect([j.gana, j.nadi, j.yoni, j.varna, j.vashya]).toEqual(["Deva", "Madhya", "Sheep", "Brahmin", "Jalachara"]);
  });
  it("has a syllable for each of the 108 quarters and marks the gandamoola stars", () => {
    expect(E.NAME_SYLLABLES).toHaveLength(27);
    expect(E.NAME_SYLLABLES_DEVANAGARI).toHaveLength(27);
    for (const row of [...E.NAME_SYLLABLES, ...E.NAME_SYLLABLES_DEVANAGARI]) expect(row.filter((x) => x.length > 0)).toHaveLength(4);
    expect([E.NAME_SYLLABLES[0], E.NAME_SYLLABLES[21], E.NAME_SYLLABLES[26]]).toEqual([["Chu", "Che", "Cho", "La"], ["Khi", "Khu", "Khe", "Kho"], ["De", "Do", "Cha", "Chi"]]);
    // Ten days later the Moon is in Jyeshtha, one of the six gandamoola stars.
    const later = E.computeChart({ ...india, year: 1947, month: 8, day: 25 });
    expect(E.NAKSHATRAS[later.bodies.Moon.nakshatra]).toBe("Jyeshtha");
    expect(E.janmaDetails(later).gandamoola).toBe(true);
  });
});

describe("the twelve houses", () => {
  const rows = E.houseTable(chart);
  it("gives the sign, lord, occupants and aspects of each house (India 1947)", () => {
    expect(rows.map((r) => r.house)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(rows.map((r) => r.name)).toEqual(["Tanu", "Dhana", "Sahaja", "Bandhu", "Putra", "Ari", "Yuvati", "Randhra", "Dharma", "Karma", "Labha", "Vyaya"]);
    expect(rows.map((r) => E.SIGNS[r.sign])).toEqual(["Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces", "Aries"]);
    // Taurus lagna: Venus, its lord, is in Cancer, the 3rd, with the Sun, Moon, Mercury and Saturn; Rahu is in the lagna.
    expect(rows[0]).toMatchObject({ lord: "Venus", lordHouse: 3, lordSign: 3, occupants: ["Rahu"] });
    expect(rows[2].occupants).toEqual(["Sun", "Moon", "Mercury", "Venus", "Saturn"]);
    // Aquarius, the 10th: Saturn its lord is in Cancer, a great enemy's sign, and Jupiter in Libra aspects it by its 5th-house aspect.
    expect(rows[9]).toMatchObject({ lord: "Saturn", lordHouse: 3, lordDignity: "greatEnemy", occupants: [], aspectedBy: ["Jupiter"] });
    // Sagittarius, the 8th, is opposite Gemini, where Mars stands: Mars aspects it by the 7th-house aspect every graha has.
    expect(rows[7].aspectedBy).toContain("Mars");
    expect(rows.reduce((t, r) => t + r.points, 0)).toBe(337);
  });
  it("never lists an occupant among the grahas that aspect a house", () => {
    for (const r of rows) for (const g of r.aspectedBy) expect(r.occupants).not.toContain(g);
    // Every graha casts its 7th-house aspect: the sign opposite an occupied sign is aspected by its occupants.
    for (const r of rows) for (const g of r.occupants) expect(rows[(r.house + 5) % 12].aspectedBy).toContain(g);
  });
});

describe("the conditions commonly noted", () => {
  it("finds Mangal dosha from the lagna, the Moon and Venus", () => {
    // Mars in Gemini: 2nd from the Taurus lagna, 12th from the Moon and Venus in Cancer.
    expect(E.mangalDosha(chart)).toEqual([{ from: "Lagna", house: 2, present: true }, { from: "Moon", house: 12, present: true }, { from: "Venus", house: 12, present: true }]);
    const other = E.computeChart({ ...india, year: 1990, month: 1, day: 1, hour: 12 });
    for (const m of E.mangalDosha(other)) expect(m.present).toBe([1, 2, 4, 7, 8, 12].includes(m.house));
  });
  it("finds Kaal Sarpa when all seven grahas are on one side of the nodes", () => {
    // India 1947: everything from Taurus (Rahu) to Libra, Ketu in Scorpio.
    expect(E.kaalSarpa(chart)).toEqual({ present: true, side: "from Rahu to Ketu" });
    expect(E.kaalSarpa(E.computeChart({ ...india, year: 1990, month: 1, day: 1, hour: 12 })).present).toBe(false);
  });
  it("dates Sade Sati and dhaiya from Saturn's passage over the Moon", () => {
    const spans = E.saturnPeriods(chart, 100);
    const sade = spans.filter((s) => s.phase === "Sade Sati");
    // Moon in Cancer: Saturn was in Gemini, Cancer and Leo from 23 July 2002 to 9 September 2009.
    const third = sade.find((s) => date(s.start)[0] === 2002)!;
    expect(date(third.start)).toEqual([2002, 7, 23]);
    expect(date(third.end)).toEqual([2009, 9, 9]);
    expect(sade.map((s) => date(s.start)[0])).toEqual([1947, 1973, 2002, 2032]);
    // A return to the sign behind while retrograde does not split a span.
    const eighth = spans.filter((s) => s.phase === "Dhaiya (8th from the Moon)").map((s) => [date(s.start)[0], date(s.end)[0]]);
    expect(eighth).toEqual([[1964, 1966], [1993, 1996], [2022, 2025]]);
    for (let i = 1; i < spans.length; i++) expect(spans[i].start).toBeGreaterThanOrEqual(spans[i - 1].end - 1e-6);
    // On 23 November 2026 Saturn is in Pisces, the 9th from the Moon: no phase.
    expect(E.saturnFromMoon(chart, E.julianDay(2026, 11, 23, 6))).toMatchObject({ house: 9, phase: null, part: null });
    expect(E.saturnFromMoon(chart, E.julianDay(2005, 1, 1, 6))).toMatchObject({ house: 1, phase: "Sade Sati", part: "middle" });
  });
});

describe("the Vimsottari periods", () => {
  it("gives the houses each lord rules and the house it occupies", () => {
    const now = E.runningPeriodFacts(chart, E.julianDay(2026, 11, 23, 6));
    expect(now.map((n) => n.lord)).toEqual(["Mars", "Rahu", "Venus"]);
    // Mars rules Scorpio and Aries, the 7th and 12th from Taurus, and stands in Gemini, the 2nd, a neutral's sign.
    expect(now[0]).toMatchObject({ rules: [7, 12], house: 2, sign: 2, dignity: "neutral", dispositor: null });
    // Rahu owns no sign; it stands in Taurus, whose lord is Venus.
    expect(now[1]).toMatchObject({ rules: [], house: 1, dispositor: "Venus" });
    const life = E.lifePeriods(chart);
    expect(life.slice(0, 4).map((p) => p.period.lord)).toEqual(["Saturn", "Mercury", "Ketu", "Venus"]);
    expect(life[0].facts).toMatchObject({ lord: "Saturn", rules: [9, 10], house: 3 });
    expect(life[0].ageFrom).toBe(0);
    expect(life[0].ageTo).toBeCloseTo(18.1, 1);
    for (let i = 1; i < life.length; i++) expect(life[i].ageFrom).toBeCloseTo(life[i - 1].ageTo, 6);
  });
});
