/** What a cheena records: the eras, the lunar month as Nepal names it, the limbs of the panchanga, ghatis from sunrise and the dasha balance. */
import { describe, expect, it } from "vitest";
import * as E from "../src/engine";

const india: E.BirthData = { name: "India", year: 1947, month: 8, day: 15, hour: 0, minute: 0, second: 1, tz: 5.5, lat: 28 + 40 / 60, lon: 77 + 13 / 60 };
/** A moment in Kathmandu on Nepal's clock. */
const kathmandu = (year: number, month: number, day: number, hour: number, minute = 0): E.BirthData => ({ name: "", year, month, day, hour, minute, second: 0, tz: 5.75, lat: 27.7017, lon: 85.3206, alt: 1317 });
const at = (b: E.BirthData) => E.cheena(E.computeChart(b));

describe("ghatis and the dasha balance", () => {
  it("counts sixty ghatis to the day and sixty palas to the ghati", () => {
    expect(E.ghatiPala(0.25)).toEqual({ ghati: 15, pala: 0 });
    // 18 hours 7 minutes: 45 ghatis and 17.5 palas, written to the nearest pala.
    expect(E.ghatiPala((18 + 7 / 60) / 24)).toEqual({ ghati: 45, pala: 18 });
    expect(E.ghatiPala(1)).toEqual({ ghati: 60, pala: 0 });
  });
  it("writes years as years, months of thirty days and days", () => {
    expect(E.yearsMonthsDays(18.0516)).toEqual({ years: 18, months: 0, days: 18 });
    expect(E.yearsMonthsDays(0.9484)).toEqual({ years: 0, months: 11, days: 11 });
    expect(E.yearsMonthsDays(7)).toEqual({ years: 7, months: 0, days: 0 });
  });
});

describe("the cheena of India's independence", () => {
  const c = at(india);
  it("gives the year in the three eras", () => {
    // 31 Shrawan 2004 B.S.; Shaka 1869 (1947 less 78); Nepal Sambat 1067, which began in November 1946.
    expect([c.bs?.year, c.bs?.month, c.bs?.day, c.vikram, c.shaka, c.nepalSambat]).toEqual([2004, 4, 31, 2004, 1869, 1067]);
  });
  it("names the half-year, season and lunar month", () => {
    // The Sun at 28 degrees of Karkata: the southern course, the rains.
    expect([E.AYANAS_NE[c.ayana], E.RITUS_NE[c.ritu]]).toEqual(["दक्षिणायन", "वर्षा"]);
    // The new moons of 18 July and 16 August 1947 both fell with the Sun in Karkata, so the month between them was the added Shravana; the birth was on its dark thirteenth.
    expect([c.adhika, E.LUNAR_MONTHS_NE[c.lunarMonth], E.PAKSHA_NE[c.paksha], E.tithiNe(c.tithi)]).toEqual([true, "श्रावण", "कृष्ण", "त्रयोदशी"]);
    expect([E.WEEKDAYS_NE[c.weekday], E.NAKSHATRAS_NE[c.nakshatra], c.pada, E.YOGAS_NE[c.yoga], E.karanaNe(c.karana)]).toEqual(["बिहीबार", "पुष्य", 1, "सिद्धि", "वणिज"]);
  });
  it("measures the day and the time of birth from sunrise", () => {
    // Sunrise at Delhi on 14 August was at 05:53 and sunset at 18:58; midnight is 18 hours 7 minutes after sunrise.
    expect(c.ishta!.ghati).toBe(45);
    expect(c.ishta!.pala).toBeGreaterThanOrEqual(15);
    expect(c.ishta!.pala).toBeLessThanOrEqual(20);
    expect(c.dinamana!.ghati).toBe(32);
    const whole = c.dinamana!.ghati * 60 + c.dinamana!.pala + c.ratrimana!.ghati * 60 + c.ratrimana!.pala;
    expect(Math.abs(whole - 3600)).toBeLessThanOrEqual(3);
    // The Moon had been in Pushya for under a ghati in a hundred of its stay: 39′56″ of 13°20′.
    const stay = c.bhabhoga!.ghati * 60 + c.bhabhoga!.pala;
    const passed = c.bhayat!.ghati * 60 + c.bhayat!.pala;
    expect(passed / stay).toBeGreaterThan(0.04);
    expect(passed / stay).toBeLessThan(0.06);
    for (const end of Object.values(c.ends)) expect(end).toBeGreaterThan(E.computeChart(india).jd);
  });
  it("gives the balance of the dasha at birth", () => {
    // Moon at 3°59′56″ of Karkata, 0°39′56″ into Pushya: 0.0499 of Saturn's 19 years had passed.
    expect(c.dasha.lord).toBe("Saturn");
    expect(c.dasha.elapsed).toEqual({ years: 0, months: 11, days: 11 });
    expect(c.dasha.balance).toEqual({ years: 18, months: 0, days: 18 });
    expect(c.dasha.mahadashas.slice(0, 4).map((p) => p.lord)).toEqual(["Saturn", "Mercury", "Ketu", "Venus"]);
    expect(c.dasha.mahadashas[0].start).toBe(E.computeChart(india).jd);
    expect(c.dasha.antardashas).toHaveLength(c.dasha.mahadashas.length);
    expect(c.dasha.antardashas[1].map((p) => p.lord)).toEqual(["Mercury", "Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn"]);
  });
  it("lists the lagna and the nine grahas", () => {
    expect(c.grahas.map((g) => g.id)).toEqual(["Lagna", "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"]);
    expect(c.grahas[0]).toMatchObject({ sign: 1, nakshatra: 2, pada: 4, retrograde: false, combust: false });
    expect(Math.floor(c.grahas[0].deg)).toBe(7);
    expect(c.grahas.filter((g) => g.retrograde).map((g) => g.id)).toEqual(["Rahu", "Ketu"]);
  });
});

describe("the lunar month as it is named in Nepal", () => {
  // Festivals are known by their month, half and tithi: the dark half belongs to the month that follows the bright half before it.
  const name = (b: E.BirthData) => { const c = at(b); return `${c.adhika ? "अधिक " : ""}${E.LUNAR_MONTHS_NE[c.lunarMonth]} ${E.PAKSHA_NE[c.paksha]} ${E.tithiNe(c.tithi)}`; };
  it("names the days of well-known festivals", () => {
    expect(name(kathmandu(2025, 10, 2, 10))).toBe("आश्विन शुक्ल दशमी"); // Vijaya Dashami
    expect(name(kathmandu(2025, 10, 20, 20))).toBe("कार्तिक कृष्ण औंसी"); // Laxmi Puja
    expect(name(kathmandu(2025, 8, 16, 12))).toBe("भाद्र कृष्ण अष्टमी"); // Krishna Janmashtami
    expect(name(kathmandu(2026, 2, 15, 22))).toBe("फाल्गुन कृष्ण चतुर्दशी"); // Maha Shivaratri
    expect(name(kathmandu(2026, 5, 1, 10))).toBe("वैशाख शुक्ल पूर्णिमा"); // Buddha Jayanti
  });
});

describe("the eras", () => {
  it("begins the Nepal Sambat year on the morning after the new moon of Kartika", () => {
    // Nepal Sambat 1146 began on 22 October 2025, 1145 on 2 November 2024, 1144 on 14 November 2023.
    expect([at(kathmandu(2025, 10, 21, 12)).nepalSambat, at(kathmandu(2025, 10, 22, 12)).nepalSambat]).toEqual([1145, 1146]);
    expect([at(kathmandu(2024, 11, 1, 12)).nepalSambat, at(kathmandu(2024, 11, 2, 12)).nepalSambat]).toEqual([1144, 1145]);
    expect([at(kathmandu(2023, 11, 13, 12)).nepalSambat, at(kathmandu(2023, 11, 14, 12)).nepalSambat]).toEqual([1143, 1144]);
    expect(at(kathmandu(1995, 8, 31, 10, 30)).nepalSambat).toBe(1115);
  });
  it("counts the Shaka year 135 behind the Vikram year, and both from the Sun outside the B.S. table", () => {
    expect([at(kathmandu(2025, 10, 22, 12)).vikram, at(kathmandu(2025, 10, 22, 12)).shaka]).toEqual([2082, 1947]);
    // The table begins in B.S. 1901. In June 1800 the Sun had entered Mesha (Vikram 1857); in February it had not (1856).
    const june = at({ ...kathmandu(1800, 6, 1, 12), tz: 5.6878 });
    const february = at({ ...kathmandu(1800, 2, 1, 12), tz: 5.6878 });
    expect([june.bs, june.vikram, june.shaka, february.vikram, february.shaka]).toEqual([null, 1857, 1722, 1856, 1721]);
  });
  it("puts the seasons two solar months apart, beginning with Chaitra", () => {
    const season = (month: number) => E.RITUS_NE[at(kathmandu(2025, month, 25, 12)).ritu];
    // The 25th of a Gregorian month falls near the tenth of the Nepali month: Chaitra in March, then Baishakh, Jestha and so on.
    expect([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2].map(season)).toEqual(["वसन्त", "वसन्त", "ग्रीष्म", "ग्रीष्म", "वर्षा", "वर्षा", "शरद", "शरद", "हेमन्त", "हेमन्त", "शिशिर", "शिशिर"]);
    expect([at(kathmandu(2026, 1, 10, 12)).ayana, at(kathmandu(2026, 1, 20, 12)).ayana, at(kathmandu(2026, 7, 10, 12)).ayana, at(kathmandu(2026, 7, 20, 12)).ayana]).toEqual([1, 0, 0, 1]);
  });
});
