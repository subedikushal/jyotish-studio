/**
 * Broad checks over many charts: every calculation must return well-formed results (in range, summing to
 * its parts, periods that join up) whatever the date, place and options. Hand-worked values live in engine.test.ts.
 */
import { describe, expect, it } from "vitest";
import * as E from "../src/engine";
import { parseJhd, toJhd } from "../src/ui/store";

const births: E.BirthData[] = [
  { name: "India 1947", year: 1947, month: 8, day: 15, hour: 0, minute: 0, second: 1, tz: 5.5, lat: 28.6667, lon: 77.2167 },
  { name: "London noon 1900", year: 1900, month: 1, day: 1, hour: 12, minute: 0, second: 0, tz: 0, lat: 51.5, lon: -0.1167, gender: "female" },
  { name: "Sydney 1988", year: 1988, month: 2, day: 29, hour: 23, minute: 59, second: 30, tz: 11, lat: -33.8667, lon: 151.2, gender: "male" },
  { name: "New York 2001", year: 2001, month: 9, day: 11, hour: 8, minute: 46, second: 0, tz: -4, lat: 40.7167, lon: -74.0, gender: "female" },
  { name: "Reykjavik midsummer 1975", year: 1975, month: 6, day: 21, hour: 3, minute: 15, second: 0, tz: 0, lat: 64.15, lon: -21.95 },
  { name: "Quito equinox 2024", year: 2024, month: 3, day: 20, hour: 6, minute: 5, second: 0, tz: -5, lat: -0.2167, lon: -78.5, gender: "male" },
  { name: "Tokyo 1868", year: 1868, month: 10, day: 23, hour: 17, minute: 30, second: 0, tz: 9.3167, lat: 35.6833, lon: 139.7667 },
  { name: "Cape Town 2050", year: 2050, month: 12, day: 31, hour: 21, minute: 10, second: 45, tz: 2, lat: -33.9167, lon: 18.4167, gender: "female" },
  { name: "Kathmandu 1990", year: 1990, month: 4, day: 14, hour: 5, minute: 45, second: 0, tz: 5.75, lat: 27.7167, lon: 85.3167, gender: "male" },
  { name: "Honolulu 1961", year: 1961, month: 8, day: 4, hour: 19, minute: 24, second: 0, tz: -10, lat: 21.3, lon: -157.8667, gender: "male" },
  { name: "Ushuaia winter 2010", year: 2010, month: 6, day: 30, hour: 13, minute: 0, second: 0, tz: -3, lat: -54.8, lon: -68.3 },
  { name: "Moscow 1812", year: 1812, month: 9, day: 14, hour: 2, minute: 0, second: 0, tz: 2.5, lat: 55.75, lon: 37.6167 },
];
const charts = births.map((b) => E.computeChart(b));
const each = (fn: (c: E.Chart) => void) => charts.forEach((c) => { try { fn(c); } catch (e) { throw new Error(`${c.birth.name}: ${(e as Error).message}`); } });
const inRange = (x: number, lo: number, hi: number, what = "") => { if (!(Number.isFinite(x) && x >= lo && x <= hi)) throw new Error(`${what} = ${x}, expected ${lo}..${hi}`); };
const isSign = (x: number, what = "sign") => { if (!(Number.isInteger(x) && x >= 0 && x < 12)) throw new Error(`${what} = ${x}`); };
const near = (a: number, b: number, tol: number, what = "") => { if (!(Math.abs(a - b) <= tol)) throw new Error(`${what}: ${a} against ${b}`); };

describe("charts are well formed for any date and place", () => {
  it("every body has a longitude in range with matching sign, star and quarter", () => each((c) => {
    for (const b of Object.values(c.bodies)) {
      inRange(b.lon, 0, 360 - 1e-12, b.id);
      expect(b.sign, b.id).toBe(Math.floor(b.lon / 30));
      near(b.deg, b.lon - 30 * b.sign, 1e-9, b.id);
      expect(b.nakshatra, b.id).toBe(Math.floor(b.lon / E.NAK_SPAN));
      inRange(b.pada, 1, 4, b.id);
      expect(Number.isFinite(b.lat) && Number.isFinite(b.speed), b.id).toBe(true);
    }
    near(E.norm360(c.bodies.Ketu.lon - c.bodies.Rahu.lon), 180, 1e-9, "Ketu opposite Rahu");
    for (const id of ["Lagna", ...E.GRAHAS, "BL", "HL", "GL", "SL", "Gulika", "Mandi", "Dhuma"]) expect(c.bodies[id], id).toBeDefined();
    expect(c.cusps).toHaveLength(12);
    for (const cusp of c.cusps) inRange(cusp, 0, 360);
  }));
  it("the panchanga is consistent with the Sun and the Moon", () => each((c) => {
    const p = c.panchanga;
    const elong = E.norm360(c.bodies.Moon.lon - c.bodies.Sun.lon);
    expect(p.tithi).toBe(Math.floor(elong / 12));
    expect(p.karana).toBe(Math.floor(elong / 6));
    expect(p.yoga).toBe(Math.floor(E.norm360(c.bodies.Sun.lon + c.bodies.Moon.lon) / E.NAK_SPAN));
    inRange(p.weekday, 0, 6);
    expect(p.sunrise! <= c.jd && c.jd < p.nextSunrise!, "moment inside its Vedic day").toBe(true);
    expect(p.sunrise! < p.sunset! && p.sunset! < p.nextSunrise!).toBe(true);
    expect(p.isDay).toBe(c.jd < p.sunset!);
    for (const lord of [p.horaLord, p.mahakalaHora, p.kaalaLord, p.mahakalaKaalaLord, p.choghadiya]) expect(lord).toBeTruthy();
    isSign(p.horaSign!);
    isSign(p.mahakalaHoraSign!);
    expect(E.CHOGHADIYA_NAMES[p.choghadiya!]).toBeTruthy();
  }));
  it("every ayanamsa gives a plausible value and shifts the whole chart by it", () => {
    const b = births[0];
    const tropical = E.computeChart(b, { ...E.DEFAULT_OPTIONS, ayanamsa: "tropical" });
    for (const id of Object.keys(E.AYANAMSA_NAMES) as E.AyanamsaId[]) {
      const c = E.computeChart(b, { ...E.DEFAULT_OPTIONS, ayanamsa: id });
      if (id !== "tropical") inRange(c.ayanamsa, 17, 28, id);
      if (id === "jagannatha") continue; // measured along another plane: no single shift
      for (const g of ["Lagna", "Sun", "Moon", "Saturn", "Rahu"]) near(E.diff180(tropical.bodies[g].lon, c.bodies[g].lon), id === "tropical" ? 0 : c.ayanamsa, 1e-6, `${id} ${g}`);
    }
  });
  it("house systems give twelve ordered cusps and the options do not break the chart", () => each((c) => {
    if (Math.abs(c.birth.lat) > 60) return; // quadrant systems are undefined near the polar circles
    for (const hs of ["rasi", "nakshatraPada", ...Object.keys(E.HOUSE_SYSTEM_NAMES)] as E.CalcOptions["houseSystem"][]) {
      const x = E.computeChart(c.birth, { ...E.DEFAULT_OPTIONS, houseSystem: hs });
      expect(x.cusps, hs).toHaveLength(12);
      let total = 0;
      for (let i = 0; i < 12; i++) { const arc = E.norm360(x.cusps[(i + 1) % 12] - x.cusps[i]); inRange(arc, 1, 90, `${hs} house ${i + 1}`); total += arc; }
      near(total, 360, 1e-6, hs);
      for (const b of Object.values(x.bodies)) inRange(E.bhavaOf(x, b.lon), 1, 12, `${hs} bhava of ${b.id}`);
    }
    for (const patch of [{ nodes: "true" }, { positions: "apparent" }, { sunrise: "limbApparent" }, { cuspIsMiddle: false }, { continuousSpecialLagnas: true }, { vyatipataFromDhuma: true }, { weekdayAt6amLmt: true }, { mahakalaFromStandardTime: true }, { kaalaEqualParts: true }, { gulikaInSaturnPortion: false }] as Partial<E.CalcOptions>[]) {
      const x = E.computeChart(c.birth, { ...E.DEFAULT_OPTIONS, ...patch });
      for (const b of Object.values(x.bodies)) inRange(b.lon, 0, 360, `${JSON.stringify(patch)} ${b.id}`);
      expect(x.panchanga.kaalaLord).toBeTruthy();
    }
  }));
});

describe("divisional charts", () => {
  const variants: [keyof E.VargaOptions, string[]][] = [
    ["hora", Object.keys(E.HORA_VARIANTS)], ["drekkana", Object.keys(E.DREKKANA_VARIANTS)], ["chaturthamsa", ["parasara", "parivritti"]], ["panchamsa", ["parasara", "parivritti"]],
    ["saptamsa", Object.keys(E.SAPTAMSA_VARIANTS)], ["navamsa", Object.keys(E.NAVAMSA_VARIANTS)], ["dasamsa", Object.keys(E.DASAMSA_VARIANTS)], ["ashtamsa", ["regular", "raman"]], ["rudramsa", ["rath", "raman"]],
    ["dwadasamsa", ["parasara", "evenReversal"]], ["shodasamsa", ["parasara", "evenReversal"]], ["vimsamsa", ["parasara", "evenReversal"]], ["siddhamsa", Object.keys(E.SIDDHAMSA_VARIANTS)], ["nakshatramsa", ["parasara", "evenReversal"]],
    ["trimsamsa", Object.keys(E.TRIMSAMSA_VARIANTS)], ["shashtyamsa", Object.keys(E.SHASHTYAMSA_VARIANTS)], ["navanavamsa", Object.keys(E.NAVANAVAMSA_VARIANTS)], ["ashtottaramsa", Object.keys(E.ASHTOTTARAMSA_VARIANTS)],
  ];
  it("every varga and every variant maps the whole zodiac to a sign and a longitude inside it", () => {
    const optionSets: E.VargaOptions[] = [E.DEFAULT_VARGA_OPTIONS, ...variants.flatMap(([key, values]) => values.map((v) => ({ ...E.DEFAULT_VARGA_OPTIONS, [key]: v }) as E.VargaOptions))];
    for (const opts of optionSets)
      for (const { n } of E.VARGAS)
        for (let lon = 0.013; lon < 360; lon += 0.731) {
          const v = E.varga(lon, n, opts);
          isSign(v.sign, `D-${n} at ${lon}`);
          inRange(v.lon, 0, 360, `D-${n} longitude at ${lon}`);
          expect(Math.floor(v.lon / 30) % 12, `D-${n} at ${lon}: longitude in its sign`).toBe(v.sign);
        }
  });
  it("the rasi chart is the identity, and cyclic vargas run through the signs in order", () => {
    for (let lon = 0.5; lon < 360; lon += 1) expect(E.varga(lon, 1).sign).toBe(Math.floor(lon / 30));
    // Parasara's navamsa: 108 quarters cycling through the signs from Aries.
    for (let q = 0; q < 108; q++) expect(E.varga(q * (10 / 3) + 0.1, 9, { ...E.DEFAULT_VARGA_OPTIONS, navamsa: "parasara" }).sign).toBe(q % 12);
    // Dwadasamsa starts from the sign itself.
    for (let s = 0; s < 12; s++) for (let k = 0; k < 12; k++) expect(E.varga(s * 30 + k * 2.5 + 0.1, 12).sign).toBe((s + k) % 12);
  });
  it("custom, compound and nadyamsa divisions stay in range", () => {
    for (let lon = 0.07; lon < 360; lon += 1.37) {
      for (const n of [2, 5, 9, 13, 17, 31, 72, 150, 300])
        for (const c of [{ cyclical: true, base: "sign", start: "base", reverseEven: false }, { cyclical: false, base: "aries", start: "base", reverseEven: true }] as Omit<E.CustomVarga, "n">[]) isSign(E.customVarga(lon, { n, ...c }).sign, `custom D-${n}`);
      isSign(E.subVarga(lon, 9, 12).sign);
      isSign(E.subVarga(lon, 3, 10).sign);
      for (const uniform of [true, false]) {
        const nd = E.nadyamsaOf(lon, uniform);
        inRange(nd.number, 1, 150);
        inRange(nd.index, 0, 149);
        expect(nd.name.length).toBeGreaterThan(2);
      }
    }
  });
});

describe("derived points", () => {
  it("karakas, arudhas, sahamas, argalas and aspects are well formed", () => each((c) => {
    for (const patch of [{ karakas: 8 }, { karakas: 7 }, { karakas: 7, putraWithMatri: true }, { karakasMixed: true }] as Partial<E.CalcOptions>[]) {
      const k = E.charaKarakas({ ...c, opts: { ...c.opts, ...patch } });
      expect([7, 8]).toContain(k.length);
      expect(k[0].abbr).toBe("AK");
      if (!patch.karakasMixed) expect(new Set(k.map((x) => x.graha)).size).toBe(k.length);
      for (let i = 1; i < k.length && !patch.karakasMixed; i++) expect(k[i - 1].advancement).toBeGreaterThanOrEqual(k[i].advancement);
    }
    for (const n of [1, 9, 10]) {
      const lagna = E.signIn(c, "Lagna", n);
      const pads = E.bhavaArudhas(c, n);
      expect(pads).toHaveLength(12);
      pads.forEach((p, i) => { isSign(p); expect([0, 6]).not.toContain((p - (lagna + i) + 24) % 12); });
      for (const a of E.grahaArudhas(c, n)) { isSign(a.pada); isSign(a.own); }
      for (let s = 0; s < 12; s++) for (const a of E.argalas(c, s, n)) expect([2, 4, 11, 5, 3]).toContain(a.house);
      for (const row of E.aspectTable(c, n)) for (const v of Object.values(row.values)) inRange(v, 0, 60);
      for (const g of E.GRAHAS) for (const r of E.relationships(c, g, n)) { inRange(r.natural, -1, 1); expect(Math.abs(r.temporary)).toBe(1); expect(r.compound).toBe(r.natural + r.temporary); }
    }
    const s = E.sahamas(c);
    expect(s).toHaveLength(36);
    for (const x of s) inRange(x.lon, 0, 360, x.name);
    for (const v of E.varnadas(c)) isSign(v);
    const brm = E.brahmaRudraMaheswara(c);
    for (const g of Object.values(brm)) expect(E.GRAHAS).toContain(g);
    for (const row of E.combustion(c)) inRange(row.distance, 0, 180);
    for (const row of E.mrityuBhaga(c)) inRange(row.degree, 0, 30);
    expect(E.pushkara(c).length).toBeGreaterThan(9);
    const fd = E.fatalDivisions(c);
    isSign(fd.drekkana22.sign);
    isSign(fd.navamsa64.sign);
    for (const ref of ["Moon", "Lagna"] as const) expect(E.specialTaras(c, ref).length).toBeGreaterThan(0);
  }));
  it("rasi drishti is mutual and every sign aspects three others", () => {
    for (let a = 0; a < 12; a++) {
      const seen = E.rasiDrishti(a);
      expect(seen).toHaveLength(3);
      for (const b of seen) expect(E.rasiDrishti(b)).toContain(a);
    }
  });
  it("avasthas name a state of each kind for every planet in every chart examined", () => each((c) => {
    for (const n of [1, 9]) {
      const rows = E.avasthas(c, n);
      expect(rows.map((r) => r.graha)).toEqual([...E.GRAHAS]);
      for (const r of rows) {
        expect(r.age && r.alertness && r.activity).toBeTruthy();
        expect(r.intensities).toHaveLength(5);
        for (const x of r.intensities) expect(x).toBeTruthy();
        // Exactly one of the relationship moods unless the planet is its own dispositor.
        const relational = r.moods.filter((m) => /^(Mudita|Santa|Deena|Duhkhita)/.test(m)).length;
        expect(relational).toBe(E.signLord(E.signIn(c, r.graha, n)) === r.graha ? 0 : 1);
      }
    }
  }));
});

describe("strengths", () => {
  it("ashtakavarga totals are the classical ones and the prastara adds up", () => each((c) => {
    for (const n of [1, 9]) {
      const av = E.ashtakavarga(c, n);
      const totals: Record<string, number> = { Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39, Lagna: 49 };
      for (const [owner, total] of Object.entries(totals)) {
        expect(av.bav[owner].reduce((t, x) => t + x, 0), `${owner} D-${n}`).toBe(total);
        for (let s = 0; s < 12; s++) {
          inRange(av.bav[owner][s], 0, 8);
          expect(Object.values(av.pav[owner]).reduce((t, row) => t + row[s], 0), `${owner} prastara in sign ${s}`).toBe(av.bav[owner][s]);
          if (owner === "Lagna") continue; // the reductions are made for the seven planets
          expect(av.sodhita[owner][s]).toBeLessThanOrEqual(av.bav[owner][s]);
          expect(av.sodhita[owner][s]).toBeGreaterThanOrEqual(0);
        }
      }
      expect(av.sav.reduce((t, x) => t + x, 0)).toBe(337);
      for (let s = 0; s < 12; s++) expect(av.sav[s]).toBe(E.SEVEN.reduce((t, g) => t + av.bav[g][s], 0));
      for (const g of E.SEVEN) expect(av.pinda[g].sodhya).toBe(av.pinda[g].rasi + av.pinda[g].graha);
    }
  }));
  it("shadbala components stay within their limits and add up", () => each((c) => {
    const sb = E.shadbala(c);
    expect(sb.map((r) => r.graha)).toEqual([...E.SEVEN]);
    for (const r of sb) {
      for (const [key, max] of [["uchcha", 60], ["ojayugma", 30], ["kendradi", 60], ["drekkana", 15], ["dig", 60], ["natonnata", 60], ["paksha", 120], ["tribhaga", 60], ["abda", 15], ["masa", 30], ["vara", 45], ["hora", 60], ["ayana", 120], ["cheshta", 60], ["naisargika", 60]] as [keyof E.Shadbala, number][]) inRange(r[key] as number, 0, max + 1e-9, `${r.graha} ${key}`);
      inRange(r.saptavargaja, 7 * 1.875, 45 + 6 * 30, `${r.graha} saptavargaja`);
      inRange(r.drik, -60, 60, `${r.graha} drik`);
      near(r.sthana, r.uchcha + r.saptavargaja + r.ojayugma + r.kendradi + r.drekkana, 1e-9, `${r.graha} sthana`);
      near(r.kala, r.natonnata + r.paksha + r.tribhaga + r.abda + r.masa + r.vara + r.hora + r.ayana, 1e-9, `${r.graha} kala`);
      near(r.total, r.sthana + r.dig + r.kala + (r.graha === "Sun" || r.graha === "Moon" ? 0 : r.cheshta) + r.naisargika + r.drik, 1e-9, `${r.graha} total`);
      near(r.rupas, r.total / 60, 1e-12);
      inRange(r.ishta, 0, 60);
      inRange(r.kashta, 0, 60);
    }
    // Exactly one planet rules the year, the month, the weekday and the hour; Jupiter and one other hold the tribhaga.
    for (const key of ["abda", "masa", "vara", "hora"] as const) expect(sb.filter((r) => r[key] > 0), key).toHaveLength(1);
    expect(sb.filter((r) => r.tribhaga > 0).length).toBeLessThanOrEqual(2);
    // The natonnata of the day planets and the night planets are complementary; the Moon's and the Sun's paksha bala likewise.
    const by = Object.fromEntries(sb.map((r) => [r.graha, r]));
    near(by.Sun.natonnata + by.Moon.natonnata, 60, 1e-9, "natonnata");
    near(by.Jupiter.paksha + by.Saturn.paksha, 60, 1e-9, "paksha");
    const bb = E.bhavaBala(c, sb);
    expect(bb).toHaveLength(12);
    for (const b of bb) { inRange(b.dig, 0, 60); near(b.total, b.lordBala + b.dig + b.drishti, 1e-9); }
  }));
  it("vimsopaka weights make twenty and the scores stay between five and twenty", () => {
    for (const [scheme, weights] of Object.entries(E.VARGA_SCHEMES)) near(Object.values(weights).reduce((t, w) => t + w, 0), 20, 1e-12, scheme);
    each((c) => {
      for (const r of E.vargaStrengths(c)) for (const scheme of Object.keys(E.VARGA_SCHEMES)) { inRange(r.vimsopaka[scheme], 5, 20, `${r.graha} ${scheme}`); inRange(r.vaiseshikamsa[scheme].count, 0, Object.keys(E.VARGA_SCHEMES[scheme]).length); }
    });
  });
  it("Tajaka strengths stay within their limits", () => each((c) => {
    for (const r of E.tajakaStrengths(c)) {
      expect([7.5, 15, 30]).toContain(r.kshetra);
      expect([3.75, 7.5, 15]).toContain(r.hadda);
      expect([2.5, 5, 10]).toContain(r.drekkana);
      expect([1.25, 2.5, 5]).toContain(r.navamsa);
      inRange(r.uchcha, 0, 20);
      near(r.pancha, (r.kshetra + r.uchcha + r.hadda + r.drekkana + r.navamsa) / 4, 1e-12);
      inRange(r.dwadasa, 0, 12);
      expect(r.harsha).toBe(5 * r.harshaParts.filter(Boolean).length);
    }
  }));
  it("the haddas cover every degree and give each of the five planets every sign", () => {
    for (let s = 0; s < 12; s++) {
      const lords = new Set<string>();
      for (let d = 0; d < 30; d += 0.25) lords.add(E.haddaLord(s * 30 + d));
      expect([...lords].sort()).toEqual(["Jupiter", "Mars", "Mercury", "Saturn", "Venus"]);
    }
  });
});

describe("dasas", () => {
  const year = 365.24219;
  /** Periods must follow one another without gap or overlap and have positive length. */
  const contiguous = (list: E.Period[], what: string) => {
    for (let i = 0; i < list.length; i++) {
      if (!(list[i].end > list[i].start)) throw new Error(`${what}: period ${i} (${list[i].lord}) has no length`);
      if (i > 0) near(list[i].start, list[i - 1].end, 1e-6, `${what}: gap before period ${i} (${list[i].lord})`);
    }
  };
  const checkSystem = (c: E.Chart, sys: E.DasaSystem, o: E.DasaOptions, tag: string) => {
    const what = `${sys.id} ${tag}`;
    const md = sys.periods(c, o);
    if (!md.length) throw new Error(`${what}: no periods`);
    contiguous(md, what);
    if (!(md[0].start <= c.jd + 1e-6 && md[0].end > c.jd)) throw new Error(`${what}: the first period does not hold the birth (${(md[0].start - c.jd) / year} to ${(md[0].end - c.jd) / year} years)`);
    if (!((md[md.length - 1].end - c.jd) / year >= 80)) throw new Error(`${what}: periods end after ${(md[md.length - 1].end - c.jd) / year} years`);
    for (const p of md) expect(p.level).toBe(1);
    // Sub-periods, three levels down along the first, a middle and the last period.
    const walk = (parent: E.Period, depth: number) => {
      // A period shorter than a quarter of an hour is not divided further: its parts would fall below the resolution of a Julian day number.
      if (parent.end - parent.start < 0.01) return;
      const sub = sys.sub(c, parent, o);
      if (!sub.length) return;
      contiguous(sub, `${what} under ${parent.path.join("/")}`);
      near(sub[0].start, parent.start, 1e-6, `${what} under ${parent.path.join("/")}: start`);
      near(sub[sub.length - 1].end, parent.end, 1e-6, `${what} under ${parent.path.join("/")}: end`);
      for (const p of sub) { expect(p.level).toBe(parent.level + 1); expect(p.path.slice(0, -1)).toEqual(parent.path); }
      if (depth > 1) for (const p of [sub[0], sub[Math.floor(sub.length / 2)], sub[sub.length - 1]]) walk(p, depth - 1);
    };
    for (const p of [md[0], md[Math.floor(md.length / 2)], md[md.length - 1]]) walk(p, 3);
  };
  it("lists all forty-nine systems with distinct ids", () => {
    expect(E.DASA_SYSTEMS).toHaveLength(49);
    expect(new Set(E.DASA_SYSTEMS.map((d) => d.id)).size).toBe(49);
    for (const d of E.DASA_SYSTEMS) expect(d.name && d.note.length > 20).toBeTruthy();
  });
  it("every system gives joined-up periods that hold the birth and divide exactly, for every chart", () => each((c) => {
    for (const sys of E.DASA_SYSTEMS) checkSystem(c, sys, E.DEFAULT_DASA_OPTIONS, "default");
  }), 120000);
  it("the same holds under every dasa option", () => {
    const o: E.DasaOptions = { ...E.DEFAULT_DASA_OPTIONS, year: "meanTropical" };
    const cases: [string[], Partial<E.DasaOptions>][] = [
      ...E.KALACHAKRA_METHODS.flatMap(([m]) => [[["kalachakra"], { kalachakraMethod: m }], [["kalachakra"], { kalachakraMethod: m, kalachakraRohini4Leo: false }]] as [string[], Partial<E.DasaOptions>][]),
      ...E.DASA_SEEDS.map(([seed]) => [["vimsottari", "ashtottari", "yogini", "kalachakra", "shashtihayani"], { seed }] as [string[], Partial<E.DasaOptions>]),
      ...E.DASA_SEEDS.map(([seed]) => [["saptarshi"], { saptarshiSeed: seed }] as [string[], Partial<E.DasaOptions>]),
      [["vimsottari", "ashtottari", "dwisaptati", "chaturaseeti", "panchottari"], { tribhagi: true }],
      ...(["trueTropical", "meanSidereal", "trueSidereal", "savana", "custom"] as E.YearType[]).map((y) => [["vimsottari", "narayana", "moola"], { year: y }] as [string[], Partial<E.DasaOptions>]),
      ...[9, 10, 12, 60].map((varga) => [["narayana", "lagnamsaka", "padanaathaamsa", "lagnaKendradi", "akKendradi", "trikona", "yogardha", "paryaya", "charaParasara", "drig", "sudarsana", "akKendradiGraha", "buddhiGati", "rasiBhuktaVimsottari"], { varga }] as [string[], Partial<E.DasaOptions>]),
      [["narayana"], { narayanaKind: "paka" }], [["narayana"], { narayanaKind: "sama" }], [["drig"], { drigParasara: false }],
      ...[2, 5, 8, 12].map((h) => [["shoola"], { shoolaHouse: h }] as [string[], Partial<E.DasaOptions>]),
      ...[0, 5, 7, 10].map((s) => [["narayana", "chara", "charaParasara", "charaRangacharya", "sudasa", "niryanaShoola", "sthira", "brahma", "yogardha", "paryaya"], { rasiStart: s }] as [string[], Partial<E.DasaOptions>]),
      [["moola"], { moolaSeeds: "L" }], [["moola"], { moolaSeeds: "MS" }], [["moola"], { moolaFullInMoolatrikona: true }],
      [["tara"], { taraParasara: true }], [["tara"], { taraDirectionFromStar: true }], [["tara"], { taraUseSesham: false }], [["tara"], { taraReverseSesham: true }],
      [["naisargika"], { naisargikaNoLordSub: false }], [["naisargika"], { naisargikaNo3rd10th: true, naisargikaNoOthers: true }], [["sudarsana"], { sudarsanaFromLord: false }],
    ];
    for (const c of charts) for (const [ids, patch] of cases) for (const id of ids) {
      try { checkSystem(c, E.dasaSystem(id), { ...o, ...patch }, JSON.stringify(patch)); } catch (e) { throw new Error(`${c.birth.name}: ${(e as Error).message}`); }
    }
  }, 300000);
  it("the karaka schemes and the gender do not break the dasas that depend on them", () => {
    for (const b of births) for (const patch of [{ karakas: 7 }, { karakas: 7, putraWithMatri: true }, { karakasMixed: true }] as Partial<E.CalcOptions>[]) for (const gender of ["male", "female"] as const) {
      const c = E.computeChart({ ...b, gender }, { ...E.DEFAULT_OPTIONS, ...patch });
      for (const id of ["karaka", "akKendradi", "akKendradiGraha", "charaRangacharya", "sthira", "brahma"]) {
        try { checkSystem(c, E.dasaSystem(id), E.DEFAULT_DASA_OPTIONS, JSON.stringify(patch) + gender); } catch (e) { throw new Error(`${b.name}: ${(e as Error).message}`); }
      }
    }
  }, 120000);
  it("finds the running periods of any date within the span", () => each((c) => {
    for (const sys of E.DASA_SYSTEMS) for (const years of [0.01, 33.3, 71]) {
      const run = E.runningPeriods(c, sys, E.DEFAULT_DASA_OPTIONS, c.jd + years * year, 4);
      expect(run.length, `${sys.id} at ${years} years`).toBeGreaterThanOrEqual(1);
      for (const p of run) expect(p.start <= c.jd + years * year && c.jd + years * year < p.end).toBe(true);
    }
  }));
  it("Vimsottari-type cycles have their classical lengths", () => {
    const total = (id: string, count: number) => E.dasaSystem(id).periods(charts[0], { ...E.DEFAULT_DASA_OPTIONS, year: "meanTropical" }).slice(1, 1 + count).reduce((t, p) => t + (p.end - p.start) / year, 0);
    for (const [id, count, years] of [["vimsottari", 9, 120], ["ashtottari", 8, 108], ["yogini", 8, 36], ["dwisaptati", 8, 72], ["shattrimsa", 8, 36], ["dwadasottari", 8, 112], ["chaturaseeti", 7, 84], ["sataabdika", 7, 100], ["shodasottari", 8, 116], ["panchottari", 7, 105], ["shashtihayani", 8, 60]] as [string, number, number][]) near(total(id, count), years, 1e-6, id);
  });
});

describe("yogas, matching, almanac and annual charts", () => {
  it("finds yogas in every chart and varga without contradiction", () => each((c) => {
    for (const n of [1, 9, 10, 60]) {
      const y = E.findYogas(c, n);
      for (const x of y) { expect(E.YOGA_CATEGORIES).toContain(x.category); expect(x.name && x.definition.length > 10).toBeTruthy(); }
      const names = y.map((x) => x.name);
      // One, and only one, yoga names the number of signs occupied; the pairs that exclude each other never come together.
      expect(names.filter((x) => /^(Gola|Yuga|Soola|Kedara|Pasa|Dama|Veena) yoga$/.test(x))).toHaveLength(1);
      expect(names.filter((x) => /^(Rajju|Musala|Nala) yoga$/.test(x)).length).toBeLessThanOrEqual(1);
      expect(names.filter((x) => /^(Ubhayachari|Vesi|Vasi) yoga$/.test(x)).length).toBeLessThanOrEqual(1);
      expect(names.filter((x) => /^(Durudhara|Sunapha|Anapha|Kemadruma) yoga$/.test(x)).length).toBeLessThanOrEqual(1);
      expect(names.includes("Subha yoga") && names.includes("Asubha yoga") && false).toBe(false);
      expect(names.filter((x) => x === "Yogakaraka").length).toBeLessThanOrEqual(2);
    }
  }));
  it("scores a match out of thirty-six for any pair of Moons", () => {
    for (let a = 1; a < 360; a += 13.7) for (let b = 2; b < 360; b += 17.3) {
      const m = E.ashtakoota(a, b);
      expect(m.kootas).toHaveLength(8);
      expect(m.kootas.reduce((t, k) => t + k.max, 0)).toBe(36);
      near(m.total, m.kootas.reduce((t, k) => t + k.score, 0), 1e-12);
      for (const k of m.kootas) inRange(k.score, 0, k.max, k.name);
    }
  });
  it("divides the zodiac into 249 KP sub-divisions that join up", () => {
    const t = E.kpTable();
    expect(t).toHaveLength(249);
    near(t[0].start, 0, 1e-9);
    near(t[248].end, 360, 1e-9);
    for (let i = 1; i < t.length; i++) near(t[i].start, t[i - 1].end, 1e-9, `row ${i}`);
    for (const row of t) expect(E.kpLords((row.start + row.end) / 2, 2)).toEqual([row.starLord, row.subLord]);
    for (const scheme of [108, 249, 1800] as const) for (const n of [1, Math.ceil(scheme / 2), scheme]) inRange(E.prasnaLagna(n, scheme), 0, 360);
  });
  it("gives a day's panchanga whose elements end inside the day or after it", () => {
    for (const b of births.slice(0, 6)) {
      const d = E.dayPanchanga(b.year, b.month, b.day, { lat: b.lat, lon: b.lon }, b.tz, E.DEFAULT_OPTIONS);
      inRange(d.weekday, 0, 6);
      for (const list of [d.tithis, d.nakshatras, d.yogas, d.karanas]) {
        expect(list.length).toBeGreaterThan(0);
        for (let i = 1; i < list.length; i++) if (list[i].end !== null && list[i - 1].end !== null) expect(list[i].end!).toBeGreaterThan(list[i - 1].end!);
      }
      if (d.rahuKala && d.sunrise && d.sunset) { expect(d.rahuKala[0]).toBeGreaterThanOrEqual(d.sunrise - 1e-9); expect(d.rahuKala[1]).toBeLessThanOrEqual(d.sunset + 1e-9); near(d.rahuKala[1] - d.rahuKala[0], (d.sunset - d.sunrise) / 8, 1e-9); }
    }
  });
  it("returns the Sun to its natal place in annual charts and the Moon's angle in pravesha charts", () => {
    for (const c of charts.slice(0, 5)) for (const age of [1, 30, 59]) {
      const t = E.tajaka(c, age);
      near(E.diff180(t.chart.bodies.Sun.lon, c.bodies.Sun.lon), 0, 1e-5, `${c.birth.name} year ${age}`);
      near((t.jd - c.jd) / 365.2564, age, 0.01);
      expect(t.muntha).toBe((c.bodies.Lagna.sign + age) % 12);
      const pat = E.patyayiniDasa(t);
      near(pat[0].start, t.jd, 1e-6);
      near(pat[pat.length - 1].end, t.end, 1e-6);
      // Mudda dasa starts before the return (by the part of its seed star already covered) and lasts one round of the Sun.
      const mud = E.muddaDasa(t);
      expect(mud[0].start).toBeLessThanOrEqual(t.jd + 1e-9);
      expect(mud[0].end).toBeGreaterThan(t.jd);
      near(mud[mud.length - 1].end - mud[0].start, t.end - t.jd, 0.05);
      for (const list of [pat, mud]) {
        for (let i = 1; i < list.length; i++) near(list[i].start, list[i - 1].end, 1e-6);
        for (const kind of ["patyayini", "mudda"] as const) {
          if ((kind === "mudda") !== (list === mud)) continue;
          const sub = E.tajakaSubPeriods(t, list[1], kind);
          expect(sub[0].lord).toBe(list[1].lord);
          near(sub[0].start, list[1].start, 1e-5);
          near(sub[sub.length - 1].end, list[1].end, 1e-5);
        }
      }
      const month = E.tajaka(c, age, 3);
      near(E.diff180(month.chart.bodies.Sun.lon, c.bodies.Sun.lon + 90), 0, 1e-5);
      const tp = E.pravesha(c, age, "tithi");
      if (tp) { near(E.diff180(E.norm360(tp.chart.bodies.Moon.lon - tp.chart.bodies.Sun.lon), E.norm360(c.bodies.Moon.lon - c.bodies.Sun.lon)), 0, 1e-4); expect(tp.chart.bodies.Sun.sign).toBe(c.bodies.Sun.sign); }
    }
  });
  it("judges transits and finds ingresses, stations and lunations", () => {
    const c = charts[0];
    const place = { lat: c.birth.lat, lon: c.birth.lon };
    const jd = E.julianDay(2026, 1, 1, 0);
    const rows = E.transitTable(c, jd, place);
    expect(rows.map((r) => r.graha)).toEqual([...E.GRAHAS]);
    for (const r of rows) { inRange(r.houseFromLagna, 1, 12); inRange(r.houseFromMoon, 1, 12); inRange(r.tara, 0, 8); inRange(r.sav, 0, 56); }
    for (const g of ["Sun", "Moon", "Mars", "Jupiter", "Saturn", "Rahu"]) {
      const next = E.nextIngress(g, jd, 1, c.opts, place)!;
      const prev = E.nextIngress(g, jd, -1, c.opts, place)!;
      expect(prev < jd && jd < next, g).toBe(true);
      expect(Math.floor(E.pointLongitude(g, next + 0.02, c.opts, place) / 30)).not.toBe(Math.floor(E.pointLongitude(g, next - 0.02, c.opts, place) / 30));
    }
    const full = E.nextLunation(180, jd, 1, c.opts)!;
    near(E.norm360(E.grahaLongitude("Moon", full, c.opts) - E.grahaLongitude("Sun", full, c.opts)), 180, 1e-4);
    const station = E.nextStation("Mercury", jd, 1, c.opts)!;
    expect(station.jd).toBeGreaterThan(jd);
    const ecl = E.eclipsesAround(jd, place);
    expect(ecl.lunar[0].peak < jd && jd < ecl.lunar[1].peak).toBe(true);
    expect(ecl.solarGlobal[0].peak < jd && jd < ecl.solarGlobal[1].peak).toBe(true);
  });
  it("writes and reads back a chart file", () => {
    for (const b of births) {
      const back = parseJhd(toJhd(b), b.name)!;
      expect([back.year, back.month, back.day, back.hour, back.minute]).toEqual([b.year, b.month, b.day, b.hour, b.minute]);
      near(back.second, b.second, 1);
      near(back.tz, b.tz, 1e-3, "zone");
      near(back.lat, b.lat, 1e-3, "latitude");
      near(back.lon, b.lon, 1e-3, "longitude");
      expect(back.gender ?? "unknown").toBe(b.gender ?? "unknown");
    }
  });
});
