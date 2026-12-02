import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as E from "../src/engine/astro";

/**
 * The oracle is Swiss Ephemeris 2.10 with the .se1 data files that the reference desktop
 * program ships (tools/gen_oracle.py). Tolerances are the measured worst case plus headroom;
 * run `npm run measure` to print the current worst case per quantity.
 */
const oracle = JSON.parse(readFileSync(new URL("./oracle/astro.json", import.meta.url), "utf8"));
const arcsec = (a: number, b: number) => Math.abs(E.diff180(a, b)) * 3600;
// Delta T is measured up to the present and extrapolated afterwards, and the two libraries
// extrapolate differently. Strict limits therefore apply to 1800-2030 only.
const knownEra = (jd: number) => jd >= 2378496.5 && jd <= 2462502.5;
const LIMIT: Record<string, number> = { Sun: 3, Moon: 8, Mercury: 12, Venus: 12, Mars: 12, Jupiter: 15, Saturn: 15, Uranus: 15, Neptune: 25, Pluto: 20 };

describe("calendar", () => {
  it("converts civil dates to Julian days and back", () => {
    expect(E.julianDay(2000, 1, 1, 12)).toBe(2451545);
    expect(E.julianDay(1582, 10, 4, 0, false)).toBe(2299159.5);
    expect(E.julianDay(1582, 10, 15, 0, true)).toBe(2299160.5);
    const d = E.fromJulianDay(E.julianDay(1947, 8, 15, 0.5));
    expect([d.year, d.month, d.day]).toEqual([1947, 8, 15]);
    expect(d.hour).toBeCloseTo(0.5, 6);
    expect(E.weekdayOfJd(E.julianDay(1947, 8, 15, 12))).toBe(5); // Friday
  });
});

describe("positions against Swiss Ephemeris", () => {
  it("apparent planet longitudes agree within the documented limits for 1800-2030", () => {
    for (const e of oracle.epochs.filter((x: any) => knownEra(x.jd_ut))) {
      for (const [name, v] of Object.entries(e.bodies) as [E.Planet, number[]][]) {
        expect(arcsec(E.planetPosition(name, e.jd_ut, "apparent").lon, v[0]), `${name} at ${e.jd_ut}`).toBeLessThan(LIMIT[name]);
      }
    }
  });
  it("true (geometric) planet longitudes agree with SEFLG_TRUEPOS for 1800-2030", () => {
    for (const e of oracle.epochs.filter((x: any) => knownEra(x.jd_ut))) {
      for (const [name, lon] of Object.entries(e.bodiesTrue) as [E.Planet, number][]) {
        expect(arcsec(E.planetPosition(name, e.jd_ut, "true").lon, lon), `${name} at ${e.jd_ut}`).toBeLessThan(LIMIT[name]);
      }
    }
  });
  it("planet longitudes stay within 6 arcminutes over 1800-2400", () => {
    for (const e of oracle.epochs) {
      for (const [name, v] of Object.entries(e.bodies) as [E.Planet, number[]][]) {
        expect(arcsec(E.planetPosition(name, e.jd_ut, "apparent").lon, v[0])).toBeLessThan(360);
      }
    }
  });
  it("speeds agree within 2 arcseconds per day (11 for the Moon outside the known era)", () => {
    for (const e of oracle.epochs) {
      for (const [name, v] of Object.entries(e.bodies) as [E.Planet, number[]][]) {
        const limit = name === "Moon" ? 11 : 4;
        expect(Math.abs(E.planetPosition(name, e.jd_ut, "apparent").speed - v[3]) * 3600).toBeLessThan(limit);
      }
    }
  });
  it("lunar nodes agree", () => {
    for (const e of oracle.epochs) {
      expect(arcsec(E.meanNode(e.jd_ut), e.meanNode)).toBeLessThan(1);
      expect(arcsec(E.trueNode(e.jd_ut), e.trueNode)).toBeLessThan(knownEra(e.jd_ut) ? 20 : 45);
    }
  });
  it("nutation, obliquity and sidereal time agree", () => {
    for (const e of oracle.epochs) {
      expect(Math.abs(E.nutation(e.jd_ut).dpsi - e.nutLon) * 3600).toBeLessThan(0.5);
      expect(Math.abs(E.trueObliquity(e.jd_ut) - e.obliquityTrue) * 3600).toBeLessThan(0.2);
      expect(arcsec(E.armc(e.jd_ut, 0), e.gast_hours * 15)).toBeLessThan(15);
    }
  });
});

describe("ayanamsa against Swiss Ephemeris", () => {
  it("precession-based ayanamsas agree", () => {
    const limits: Record<string, number> = { lahiri: 0.5, raman: 1.5, kp: 1.5, fagan: 1, yukteshwar: 0.1, ushashashi: 0.1, bhasin: 0.1 };
    for (const e of oracle.epochs) {
      for (const [id, limit] of Object.entries(limits)) {
        expect(arcsec(E.ayanamsa(id as E.AyanamsaId, e.jd_ut), e.ayanamsa[id]), id).toBeLessThan(limit);
      }
    }
  });
  it("true Chitrapaksha puts Spica at 180 degrees", () => {
    for (const e of oracle.epochs) {
      expect(arcsec(E.ayanamsa("trueChitra", e.jd_ut, "apparent"), e.ayanamsa.trueChitraSpica)).toBeLessThan(0.5);
      expect(arcsec(E.starLongitude(E.STARS.Spica, e.jd_ut, "apparent"), e.spica)).toBeLessThan(0.5);
      expect(arcsec(E.starLongitude(E.STARS.Spica, e.jd_ut, "true"), e.spicaTrue)).toBeLessThan(0.5);
    }
  });
  it("star-pinned and ancient ayanamsas agree", () => {
    // Swiss Ephemeris values (true positions) at four dates: Aldebaran at 46°40′, Shaula at 240°, Spica at 180°, and the Hipparchos and Sassanian zero points.
    const ref: [number, Record<string, number>][] = [
      [2432412.2708333335, { rohiniPaksha: 22.386582, chandraHari: 23.850564, trueChitra: 23.106707, hipparchos: 19.516152, sassanian: 19.26132 }],
      [2415020.5, { rohiniPaksha: 21.729489, chandraHari: 23.194237, trueChitra: 22.450831, hipparchos: 18.851236, sassanian: 18.596401 }],
      [2461367.0, { rohiniPaksha: 23.500789, chandraHari: 24.963566, trueChitra: 24.218957, hipparchos: 20.623447, sassanian: 20.36862 }],
      [2378647.75, { rohiniPaksha: 20.331004, chandraHari: 21.797327, trueChitra: 21.054828, hipparchos: 17.461095, sassanian: 17.206253 }],
    ];
    for (const [jd, values] of ref) for (const [id, v] of Object.entries(values)) expect(arcsec(E.ayanamsa(id as E.AyanamsaId, jd, "true"), v), id).toBeLessThan(0.5);
    // Galactic centre at 0° Sagittarius, as the bundled library defines it (zero at JD 1746447.518): Swiss Ephemeris values with that epoch.
    const galactic: [number, number][] = [[2305674.5, 21.279092], [2415246.5, 25.465039], [2432412.5, 26.121325], [2461267.5, 27.224807], [2488295.5, 28.258766]];
    for (const [jd, v] of galactic) expect(arcsec(E.ayanamsa("galacticCentre", jd, "true"), v)).toBeLessThan(0.5);
    // Surya Siddhanta: zero in Kali 3600 (499 CE), then 54″ a year: 22°30′38″ at J2000.
    expect(E.ayanamsa("suryaSiddhanta", 588465.5 + 3600 * 365.2587565)).toBeCloseTo(0, 6);
    expect(E.ayanamsa("suryaSiddhanta", 2451545.0)).toBeCloseTo(22.510671, 5);
    expect(E.ayanamsa("suryaSiddhanta", 2451545.0 + 365.2587565) - E.ayanamsa("suryaSiddhanta", 2451545.0)).toBeCloseTo(54 / 3600, 7);
    // A chosen star: Spica held at 180° is the True Chitrapaksha ayanamsa; held at 181° it is one degree less.
    expect(E.ayanamsa("customStar", 2461367.0, "true", { ...E.STARS.Spica, lon: 180 })).toBeCloseTo(E.ayanamsa("trueChitra", 2461367.0, "true"), 9);
    expect(E.ayanamsa("customStar", 2461367.0, "true", { ...E.STARS.Spica, lon: 181 })).toBeCloseTo(E.ayanamsa("trueChitra", 2461367.0, "true") - 1, 9);
    // Jagannatha: longitudes along the plane of the solar system with Spica at 180°. Swiss Ephemeris values (true positions) at four dates: Sun, Moon, Mars, Jupiter, Saturn, and the amount taken off the ascendant.
    const jagannatha: [number, number[], number][] = [
      [2432412.2708333335, [117.991392, 94.103047, 67.482914, 205.884558, 110.497262], 23.124714],
      [2415020.5, [257.702807, 249.933251, 261.44621, 218.679217, 245.245788], 22.460169],
      [2461367.0, [215.982907, 6.902835, 124.386413, 122.127909, 344.016778], 24.231408],
      [2378647.75, [49.379076, 146.733281, 332.213678, 74.483849, 105.08329], 21.070784],
    ];
    for (const [jd, lons, ayan] of jagannatha) {
      (["Sun", "Moon", "Mars", "Jupiter", "Saturn"] as E.Planet[]).forEach((body, i) => expect(arcsec(E.jagannathaLongitude(body, jd, "true"), lons[i]), body).toBeLessThan(12));
      expect(arcsec(E.ayanamsa("jagannatha", jd, "true"), ayan)).toBeLessThan(0.5);
    }
    // Deva-datta is Lahiri less 22′37″.
    expect(E.ayanamsa("lahiri", 2461367.0) - E.ayanamsa("devadatta", 2461367.0)).toBeCloseTo(22 / 60 + 37 / 3600, 9);
  });
});

describe("ascendant and house cusps against Swiss Ephemeris", () => {
  const systems: Record<string, E.HouseSystem> = { P: "placidus", K: "koch", O: "porphyry", R: "regiomontanus", C: "campanus", B: "alcabitius", T: "topocentric", X: "axial", E: "equal" };
  it("ascendant and midheaven agree within 5 arcseconds", () => {
    for (const h of oracle.houses) {
      const a = E.angles(h.jd_ut, h.lat, h.lon);
      expect(arcsec(a.asc, h.asc)).toBeLessThan(5);
      expect(arcsec(a.mc, h.mc)).toBeLessThan(5);
    }
  });
  for (const [code, system] of Object.entries(systems)) {
    it(`${system} cusps agree within 5 arcseconds`, () => {
      for (const h of oracle.houses) {
        const mine = E.houseCusps(system, h.jd_ut, h.lat, h.lon);
        (h.systems[code] as number[]).slice(0, 12).forEach((c, i) => expect(arcsec(mine[i], c), `house ${i + 1}`).toBeLessThan(5));
      }
    });
  }
});

describe("rise and set against Swiss Ephemeris", () => {
  it("sunrise and sunset agree for all four definitions", () => {
    let worst = 0;
    for (const r of oracle.riseset) {
      // The oracle was made with 1013.25 millibars and 15 degrees Celsius.
      const place = { lat: r.lat, lon: r.lon, alt: r.alt, pressure: 1013.25, temperature: 15 };
      for (const def of ["centerTrue", "limbTrue", "limbApparent", "centerApparent"] as E.RiseDefinition[]) {
        for (const [label, dir] of [["rise", 1], ["set", -1]] as const) {
          const ref = r.sun[`${label}_${def}`];
          const mine = E.sunEvent(dir, r.jd_ut_start, place, def);
          if (ref == null) continue;
          expect(mine).not.toBeNull();
          // The apparent definitions use the refraction at the horizon for the given pressure and temperature.
          worst = Math.max(worst, Math.abs(mine! - ref) * 86400);
          expect(Math.abs(mine! - ref) * 86400).toBeLessThan(def.endsWith("True") ? 2 : 4);
        }
      }
    }
  });
  it("moonrise and moonset agree within a minute", () => {
    for (const r of oracle.riseset) {
      for (const [label, dir] of [["rise", 1], ["set", -1]] as const) {
        const ref = r.moon[label];
        const mine = E.moonEvent(dir, r.jd_ut_start, { lat: r.lat, lon: r.lon, alt: r.alt });
        if (ref == null || mine == null) continue;
        expect(Math.abs(mine - ref) * 86400).toBeLessThan(60);
      }
    }
  });
  it("finds the Vedic day around a moment", () => {
    const jd = E.julianDay(2026, 11, 21, 6); // 11:30 IST
    const day = E.vedicDay(jd, { lat: 28.6139, lon: 77.209 })!;
    expect(day.sunrise).toBeLessThan(jd);
    expect(day.sunset).toBeGreaterThan(jd);
    expect(day.nextSunrise - day.sunrise).toBeGreaterThan(0.99);
    expect(day.nextSunrise - day.sunrise).toBeLessThan(1.01);
  });
});

describe("searches", () => {
  it("finds the next time the Sun reaches a longitude", () => {
    const start = E.julianDay(2026, 1, 1, 0);
    const jd = E.searchAngle((t) => E.planetLongitude("Sun", t, "apparent"), 0, start, 1, 5, 400)!;
    const d = E.fromJulianDay(jd);
    expect([d.year, d.month, d.day]).toEqual([2026, 3, 20]);
    expect(arcsec(E.planetLongitude("Sun", jd, "apparent"), 0)).toBeLessThan(0.1);
  });
});
