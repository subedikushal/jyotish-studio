/**
 * Values read from the running reference program (Jagannatha Hora 8.0 with the options it ships
 * with, unless a test says otherwise). The engine uses its own ephemeris here, so dates are allowed
 * a day or two and longitudes a few seconds of arc. `tests/ref/dasas.json` holds the lords and start
 * dates of the first mahadasas of all 49 dasas for three charts.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as E from "../src/engine";

const birth = (name: string, y: number, mo: number, d: number, h: number, mi: number, s: number, tz: number, lonDeg: number, lonMin: number, latDeg: number, latMin: number): E.BirthData => ({ name, year: y, month: mo, day: d, hour: h, minute: mi, second: s, tz, lon: lonDeg + lonMin / 60, lat: latDeg + latMin / 60 });
const BIRTHS: Record<string, E.BirthData> = {
  india: birth("India", 1947, 8, 15, 0, 0, 1, 5.5, 77, 13, 28, 40),
  gandhi: birth("Gandhi", 1869, 10, 2, 7, 20, 0, 4 + 39 / 60 + 16 / 3600, 69, 49, 21, 37),
  saibaba: birth("Sai Baba", 1926, 11, 23, 6, 23, 0, 5.5, 77, 45, 14, 15),
  raman: birth("Raman", 1912, 8, 8, 19, 38, 0, 5.5, 77, 35, 12, 59),
  mahesh: birth("Mahesh Yogi", 1917, 1, 12, 8, 50, 0, 5.5, 79, 57, 23, 10),
};
const chartOf = (slug: string, opts: Partial<E.CalcOptions> = {}) => E.computeChart(BIRTHS[slug], { ...E.DEFAULT_OPTIONS, ...opts });
const india = chartOf("india");
const SG = E.SIGN_ABBR;
const localDate = (jd: number, tz: number) => { const c = E.fromJulianDay(jd + tz / 24); return [c.year, c.month, c.day]; };
const jdOf = (tz: number, y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => E.julianDay(y, mo, d, h + mi / 60 + s / 3600 - tz);
const lon = (sign: string, d: number, m: number, s: number) => (SG as readonly string[]).indexOf(sign) * 30 + d + m / 60 + s / 3600;

describe("reference program: dasas", () => {
  const ref = JSON.parse(readFileSync(new URL("./ref/dasas.json", import.meta.url), "utf8")) as Record<string, Record<string, [string, number, number, number][]>>;
  const NAK4 = ["Aswi", "Bhar", "Krit", "Rohi", "Mrig", "Ardr", "Puna", "Push", "Asre", "Magh", "PPha", "UPha", "Hast", "Chit", "Swat", "Visa", "Anu", "Jye", "Mool", "PSha", "USha", "Srav", "Dhan", "Sata", "PBha", "UBha", "Reva"];
  const ABBR: Record<string, string> = { Sun: "Sun", Moon: "Moon", Mars: "Mars", Merc: "Mercury", Jup: "Jupiter", Ven: "Venus", Sat: "Saturn", Rah: "Rahu", Ket: "Ketu", Su: "Sun", Mo: "Moon", Ma: "Mars", Me: "Mercury", Ju: "Jupiter", Ve: "Venus", Sa: "Saturn", Ra: "Rahu", Ke: "Ketu", Asc: "Lagna" };
  const canon = (s: string): string => {
    const inParens = /\((\w+)\)/.exec(s);
    if (inParens) return inParens[1];
    const x = s.replace(/^(AK|AmK|BK|MK|PiK|PK|GK|DK|MK\/PK)\s+/, "");
    const star = E.NAKSHATRAS.indexOf(x as (typeof E.NAKSHATRAS)[number]);
    return star >= 0 ? NAK4[star] : x;
  };
  for (const slug of Object.keys(ref)) {
    it(`gives the program's mahadasas for all 49 dasas (${slug})`, () => {
      const chart = chartOf(slug);
      const tz = chart.birth.tz;
      // The Moon of the 1869 chart is 3 seconds of arc from the program's, which moves some of its dates by a few days.
      const days = slug === "gandhi" ? 6 : 2;
      expect(Object.keys(ref[slug])).toHaveLength(49);
      for (const [name, rows] of Object.entries(ref[slug])) {
        const sys = E.DASA_SYSTEMS.find((d) => d.id === (name === "navamsa" ? "navamsaDasa" : name));
        expect(sys, name).toBeDefined();
        const mine = sys!.periods(chart, E.DEFAULT_DASA_OPTIONS).filter((p) => p.end - p.start > 1e-4);
        const k = Math.min(rows.length, mine.length);
        expect(k, name).toBeGreaterThan(5);
        expect(mine.slice(0, k).map((p) => canon(p.lord)), name).toEqual(rows.slice(0, k).map((r) => ABBR[r[0]] ?? r[0]));
        // Patyayini dasa goes by the degrees of the lagna, which the program gives with the nutation left in (up to 18 seconds of arc, some days here).
        const allow = name === "patyayini" ? 9 : days;
        for (let i = 0; i < k; i++) expect(Math.abs(mine[i].start - jdOf(tz, rows[i][1], rows[i][2], rows[i][3], 12)), `${name} ${rows[i][0]}`).toBeLessThan(allow + 0.5);
      }
    });
  }
  it("measures a year of 360 tithis by the Moon's distance from the Sun", () => {
    const md = E.dasaSystem("vimsottari").periods(india, { ...E.DEFAULT_DASA_OPTIONS, year: "tithi" });
    // Saturn from 13 September 1946 (0:39:44), Mercury from 17 February 1965 (13:05:11).
    expect(Math.abs(md[0].start - jdOf(5.5, 1946, 9, 13, 0, 39, 44))).toBeLessThan(0.05);
    expect(Math.abs(md[1].start - jdOf(5.5, 1965, 2, 17, 13, 5, 11))).toBeLessThan(0.05);
  });
});

describe("reference program: annual charts", () => {
  it("finds the Tajaka chart of 1980, its muntha and its dasas (India)", () => {
    const t = E.tajaka(india, 1980 - 1947);
    expect(Math.abs(t.jd - jdOf(5.5, 1980, 8, 14, 10, 58, 20)) * 86400).toBeLessThan(60);
    expect(SG[t.muntha]).toBe("Aq");
    const pat = E.patyayiniDasa(t);
    expect(pat.map((p) => p.lord)).toEqual(["Saturn", "Lagna", "Moon", "Venus", "Mercury", "Jupiter", "Mars", "Sun"]);
    // The lagna of an annual chart moves a quarter of a degree in a minute of time, so these dates are allowed three days.
    const want = [[1980, 9, 8], [1980, 10, 13], [1980, 11, 6], [1981, 1, 25], [1981, 3, 1], [1981, 5, 9], [1981, 7, 30]];
    pat.slice(1).forEach((p, i) => expect(Math.abs(p.start - jdOf(5.5, want[i][0], want[i][1], want[i][2], 12)), p.lord).toBeLessThan(3.5));
    // Mudda dasa is seeded by the natal Moon moved on a star a year, and starts before the return.
    const mud = E.muddaDasa(t);
    expect(mud.map((p) => p.lord)).toEqual(["Mars", "Rahu", "Jupiter", "Saturn", "Mercury", "Ketu", "Venus", "Sun", "Moon"]);
    expect(mud.map((p) => localDate(p.start, 5.5))).toEqual([[1980, 8, 13], [1980, 9, 4], [1980, 10, 29], [1980, 12, 15], [1981, 2, 9], [1981, 4, 1], [1981, 4, 23], [1981, 6, 24], [1981, 7, 13]]);
    expect(E.tajakaSubPeriods(t, mud[1], "mudda").map((p) => p.lord)).toEqual(["Rahu", "Jupiter", "Saturn", "Mercury", "Ketu", "Venus", "Sun", "Moon", "Mars"]);
    expect(E.tajakaSubPeriods(t, pat[1], "patyayini").map((p) => p.lord)).toEqual(["Lagna", "Moon", "Venus", "Mercury", "Jupiter", "Mars", "Sun", "Saturn"]);
  });
  it("takes the return in the lunar month of birth when a pravesha angle returns twice in the solar month", () => {
    // India (new moon before birth with the Sun in Cancer) takes the later return, Gandhi and Raman the earlier one.
    const cases: [string, E.PraveshaKind, number, number, [number, number, number, number, number, number]][] = [
      ["india", "tithi", 1955, 5.5, [1955, 8, 16, 0, 0, 0]],
      ["india", "tithi", 1980, 5.5, [1980, 8, 8, 23, 31, 20]],
      ["india", "nakshatra", 1980, 5.5, [1980, 8, 9, 9, 19, 40]],
      ["india", "yoga", 1980, 5.5, [1980, 8, 9, 17, 49, 37]],
      ["gandhi", "tithi", 1884, BIRTHS.gandhi.tz, [1884, 9, 15, 16, 18, 25]],
      ["raman", "nakshatra", 1998, 5.5, [1998, 7, 20, 15, 35, 43]],
      ["raman", "yoga", 1998, 5.5, [1998, 7, 21, 22, 51, 48]],
    ];
    for (const [slug, kind, year, tz, [y, mo, d, h, mi, s]] of cases) {
      const natal = chartOf(slug);
      const p = E.pravesha(natal, year - natal.birth.year, kind)!;
      if (h === 0 && mi === 0 && s === 0) expect(localDate(p.jd, tz), `${slug} ${kind} ${year}`).toEqual([y, mo, d]);
      else expect(Math.abs(p.jd - jdOf(tz, y, mo, d, h, mi, s)) * 86400, `${slug} ${kind} ${year}`).toBeLessThan(90);
    }
  });
});

describe("reference program: chart factors", () => {
  it("compares the co-lords of Scorpio and Aquarius by their degrees in the rasi, in every divisional chart", () => {
    const c = chartOf("mahesh");
    // A6 in D-10 and in D-81: Mars and Saturn are ahead of the nodes in the rasi.
    expect(SG[E.bhavaArudhas(c, 10)[5]]).toBe("Cp");
    expect(SG[E.bhavaArudhas(c, 81)[5]]).toBe("Sc");
  });
  it("starts D-108 and D-144 from the navamsa and dwadasamsa that are chosen", () => {
    const o: E.VargaOptions = { ...E.DEFAULT_VARGA_OPTIONS, navamsa: "kalachakra", dwadasamsa: "evenReversal", ashtottaramsa: "navamsaDwadasamsa" };
    expect(SG[E.varga(lon("Ge", 7, 28, 43.15), 108, o).sign]).toBe("Ta");
    expect(SG[E.varga(lon("Li", 25, 53, 43.53), 108, o).sign]).toBe("Cn");
    expect(SG[E.varga(lon("Ta", 7, 47, 6.6), 144, o).sign]).toBe("Aq");
    expect(SG[E.varga(lon("Cn", 28, 0, 35.16), 144, o).sign]).toBe("Vi");
    // With the plain navamsa and dwadasamsa nothing changes.
    expect(SG[E.varga(lon("Ge", 7, 28, 43.15), 108).sign]).toBe("Aq");
  });
  it("judges combustion with one orb of six degrees, and war by longitude among all nine grahas", () => {
    // India: Venus 5.4 degrees from the Sun is direct, Saturn is 7.5 degrees away.
    expect(E.combustion(india).filter((x) => x.combust)).toEqual([]);
    expect(E.combustion(chartOf("india", { combustionRathRule: false })).filter((x) => x.combust).map((x) => x.graha)).toEqual(["Venus"]);
    expect(E.combustion(chartOf("india", { combustionOrbs: "suryaSiddhanta", combustionRathRule: false })).filter((x) => x.combust).map((x) => x.graha)).toEqual(["Venus", "Saturn"]);
    // Sai Baba: Venus 0.38 degrees ahead of the Sun wins.
    const sai = chartOf("saibaba");
    expect(E.grahaYuddha(sai).map((w) => [w.a, w.b, w.winner])).toEqual([["Sun", "Venus", "Venus"]]);
    expect(E.defeatedInWar(sai, "Sun")).toBe(true);
    expect(E.grahaYuddha(chartOf("saibaba", { yuddhaRule: "northern" }))).toEqual([]);
  });
  it("uses the program's tables of fatal and auspicious degrees", () => {
    const mb = Object.fromEntries(E.mrityuBhaga(india).map((x) => [x.id, x]));
    expect(mb.Moon.degree).toBe(22);
    expect(Math.abs(mb.Moon.distance)).toBeCloseTo(17.5009, 2);
    expect(Math.abs(mb.Sun.distance)).toBeCloseTo(22.5098, 2);
    expect(Object.keys(mb)).toHaveLength(22);
    expect(E.mrityuBhaga(chartOf("india", { mrityuBhagaMoon: "phalaDeepika" })).find((x) => x.id === "Moon")!.degree).toBe(25);
    const pk = Object.fromEntries(E.pushkara(india).map((x) => [x.id, x]));
    expect([pk.Jupiter.navamsa, pk.Jupiter.bhaga]).toEqual([true, false]);
    expect(pk.Jupiter.distance).toBeCloseTo(2.3954, 2);
    expect([pk["House 3"].navamsa, pk["House 3"].bhaga]).toEqual([true, true]);
    // Saturn at 20.5 Cancer: the bhaga of Cancer is the 8th degree in Jataka Parijata's list and the 7th in C.S. Patel's.
    expect(pk.Saturn.distance).toBeCloseTo(12.9957, 2);
    expect(E.pushkara(chartOf("india", { pushkaraBhaga: "patel" })).find((x) => x.id === "Saturn")!.distance).toBeCloseTo(13.9957, 2);
  });
  it("counts the special stars on 28 stars with Abhijit", () => {
    const t = E.specialTaras(india, "Moon");
    expect(t.map((x) => x.name)).toEqual(["Janma", "Karma", "Samudayika", "Sanghatika", "Jaati", "Naidhana", "Desa", "Abhisheka", "Aadhaana", "Vainasika", "Maanasa"]);
    // From Pushya: Pushya, Anuradha, Satabhisha, Sravana, Purva Phalguni, Chitra, Moola, Punarvasu, Purva Bhadrapada, Aswini, Rohini.
    expect(t.map((x) => x.star)).toEqual([7, 16, 24, 22, 10, 13, 18, 6, 25, 0, 3]);
    expect(E.specialTaras(india, "Lagna").map((x) => x.lord)).toEqual(["Sun", "Sun", "Venus", "Mercury", "Rahu", "Mercury", "Mars", "Venus", "Sun", "Mars", "Saturn"]);
    expect(E.star28Of(278)).toBe(21);
    expect(E.STAR28_NAMES[21]).toBe("Abhijit");
  });
  it("lists the 64th navamsa and the 22nd drekkanas from the lagna and the Moon", () => {
    const m = E.maliciousDivisions(india);
    const lords = (from: string, division: string) => m.find((x) => x.from === from && x.division === division)!.lords.join(" and ");
    expect(m).toHaveLength(12);
    expect(lords("Lagna", "64th navamsa")).toBe("Mercury");
    expect(lords("Lagna", "22nd drekkana (Parasara)")).toBe("Jupiter");
    expect(lords("Moon", "64th navamsa")).toBe("Mars and Ketu");
    expect(lords("Moon", "22nd drekkana (Parasara)")).toBe("Saturn and Rahu");
    expect(lords("Moon", "22nd drekkana (Somanatha)")).toBe("Moon");
  });
  it("names every planet that obstructs a transit, and gives the nodes no vedha", () => {
    // India, 22 November 2026, 6:30 IST: Mercury in the 4th from the Moon is good but obstructed by Venus in the 3rd.
    const rows = E.transitTable(india, jdOf(5.5, 2026, 11, 22, 6, 30), E.placeOf(india.birth));
    const row = (g: string) => rows.find((x) => x.graha === g)!;
    expect([row("Mercury").houseFromMoon, row("Mercury").favourable, row("Mercury").vedhaBy]).toEqual([4, true, ["Venus"]]);
    expect([row("Jupiter").houseFromMoon, row("Jupiter").favourable, row("Jupiter").vedhaBy]).toEqual([2, true, []]);
    expect(row("Venus").murthi.startsWith("T")).toBe(true);
    expect(E.TARA_NAMES[row("Sun").tara]).toBe("Janma");
    expect(row("Rahu").vedhaBy).toEqual([]);
    expect(row("Ketu").vedhaBy).toEqual([]);
  });
  it("reads the guna score of a match from the traditional table", () => {
    // India's Moon is in Pushya 1. A bride in Aswini 1 scores 31, in Rohini 2 26, in Bharani 1 23.
    const native = india.bodies.Moon.lon;
    const at = (star: number, pada: number) => star * E.NAK_SPAN + (pada - 0.5) * (E.NAK_SPAN / 4);
    expect(E.gunaScore(at(0, 1), native)).toEqual({ score: 31, level: "Excellent" });
    expect(E.gunaScore(at(3, 2), native)).toEqual({ score: 26, level: "Good" });
    expect(E.gunaScore(at(1, 1), native).score).toBe(23);
    // The same star and quarter on both sides always scores 28.
    for (let q = 0; q < 108; q += 7) expect(E.gunaScore((q + 0.5) * (E.NAK_SPAN / 4), (q + 0.5) * (E.NAK_SPAN / 4)).score).toBe(28);
  });
  it("refracts the rising Sun by the pressure and temperature of the place", () => {
    expect(E.refractionAtHorizon() * 60).toBeCloseTo(32.66, 2);
    expect(E.refractionAtHorizon(1010, 10) * 60).toBeCloseTo(34.46, 2);
    // India with "the tip of the disc appears on the horizon": sunrise 5:49:08, sunset 19:02:16.
    const c = chartOf("india", { sunrise: "limbApparent" });
    const clock = (jd: number) => (((jd + 0.5 + 5.5 / 24) % 1) + 1) % 1 * 86400;
    expect(Math.abs(clock(c.panchanga.sunrise!) - (5 * 3600 + 49 * 60 + 8))).toBeLessThan(1.6);
    expect(Math.abs(clock(c.panchanga.sunset!) - (19 * 3600 + 2 * 60 + 16))).toBeLessThan(1.6);
  });
});
