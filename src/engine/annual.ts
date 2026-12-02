/**
 * Annual and return charts: Tajaka (solar return) with muntha, Patyayini and Mudda dasas, and
 * Tithi / Nakshatra / Yoga Pravesha charts.
 */
import { diff180, norm360, searchAngle } from "./astro.js";
import { NAK_LORDS, NAK_SPAN, SEVEN, nakshatraOf, signLord } from "./base.js";
import { Chart, chartAt, grahaLongitude } from "./chart.js";
import { Period } from "./dasas.js";

const SIDEREAL_YEAR = 365.256364;

/** Moment in the `age`-th year (0 = birth) when the Sun returns to its natal sidereal longitude plus `monthIndex` signs. */
export function solarReturn(natal: Chart, age: number, monthIndex = 0): number {
  const target = norm360(natal.bodies.Sun.lon + 30 * monthIndex);
  let jd = natal.jd + (age + monthIndex / 12) * SIDEREAL_YEAR;
  for (let i = 0; i < 8; i++) jd -= diff180(grahaLongitude("Sun", jd, natal.opts), target) / 0.9856;
  return jd;
}

export interface Tajaka {
  chart: Chart;
  jd: number;
  age: number;
  /** Sign of the muntha: the natal lagna progressed one sign per completed year. */
  muntha: number;
  munthaLord: string;
  end: number;
  /** Seed of the Mudda dasa: the natal Moon moved on one star for every completed year, which keeps its place inside the star. */
  muddaSeed: number;
  /** Arc the Sun covers during the chart's term: 360 degrees for a year, 30 for a month. */
  arc: number;
}
/** Tajaka annual chart for the year that starts after `age` completed years, or its `monthIndex`-th monthly chart. */
export function tajaka(natal: Chart, age: number, monthIndex = 0): Tajaka {
  const jd = solarReturn(natal, age, monthIndex);
  const end = monthIndex === 0 ? solarReturn(natal, age + 1) : solarReturn(natal, age, monthIndex + 1);
  const muntha = (natal.bodies.Lagna.sign + age + monthIndex) % 12;
  return { chart: chartAt(jd, natal.birth, natal.opts, `${natal.birth.name}: Tajaka year ${age + 1}${monthIndex ? `, month ${monthIndex + 1}` : ""}`), jd, age, muntha, munthaLord: signLord(muntha), end, muddaSeed: norm360(natal.bodies.Moon.lon + age * NAK_SPAN), arc: monthIndex === 0 ? 360 : 30 };
}

/**
 * The periods of an annual (or monthly) chart are measured by the Sun, as every dasa is under the true
 * solar year: the fraction `f` of the year is over when the Sun has covered that fraction of its round.
 */
function atFraction(t: Tajaka, f: number): number {
  const o = t.chart.opts;
  const base = grahaLongitude("Sun", t.jd, o);
  const target = base + f * t.arc;
  let jd = t.jd + f * (t.end - t.jd);
  for (let i = 0; i < 6; i++) jd -= diff180(grahaLongitude("Sun", jd, o), target) / 0.9856;
  return jd;
}
/** Fraction of the year (or month) that has gone by at `jd`: the inverse of `atFraction`. */
function fractionAt(t: Tajaka, jd: number): number {
  const o = t.chart.opts;
  const base = grahaLongitude("Sun", t.jd, o);
  const estimate = (jd - t.jd) / (t.end - t.jd);
  const part = norm360(grahaLongitude("Sun", jd, o) - base) / t.arc;
  const turn = 360 / t.arc;
  return part + Math.round((estimate - part) / turn) * turn;
}
/** Consecutive periods from shares of a span of the year given as fractions. */
function spread(t: Tajaka, shares: [string, number][], from: number, to: number, level: number, path: string[]): Period[] {
  const total = shares.reduce((x, [, d]) => x + d, 0);
  const out: Period[] = [];
  let acc = 0;
  let start = atFraction(t, from);
  for (const [id, d] of shares) {
    acc += d;
    const end = atFraction(t, from + ((to - from) * acc) / total);
    out.push({ lord: id, start, end, level, path: [...path, id] });
    start = end;
  }
  return out;
}

/** Shares of the Patyayini dasa: the lagna and seven planets in order of degrees within their signs, each ruling by the degrees it adds to the one before. */
function patyayiniShares(t: Tajaka): [string, number][] {
  const rows = ["Lagna", ...SEVEN].map((id) => ({ id, deg: t.chart.bodies[id].deg })).sort((a, b) => a.deg - b.deg);
  return rows.map((r, i) => [r.id, r.deg - (i ? rows[i - 1].deg : 0)]);
}
/** Patyayini dasa of an annual chart, spread over the year. */
export const patyayiniDasa = (t: Tajaka): Period[] => spread(t, patyayiniShares(t), 0, 1, 1, []);

const VIMSOTTARI_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
/**
 * Mudda dasa: Vimsottari compressed into the year, seeded by the natal Moon moved on one star for
 * each completed year. The first period begins before the return by the part of the star already covered.
 */
export function muddaDasa(t: Tajaka): Period[] {
  const first = nakshatraOf(t.muddaSeed) % 9;
  const elapsed = (((t.muddaSeed % NAK_SPAN) / NAK_SPAN) * VIMSOTTARI_YEARS[first]) / 120;
  return spread(t, Array.from({ length: 9 }, (_, k) => [NAK_LORDS[(first + k) % 9], VIMSOTTARI_YEARS[(first + k) % 9]] as [string, number]), -elapsed, 1 - elapsed, 1, []);
}
/** Sub-periods of a Patyayini or Mudda period: the same order begun from the period's own lord, in the same proportions. */
export function tajakaSubPeriods(t: Tajaka, parent: Period, kind: "patyayini" | "mudda"): Period[] {
  const shares: [string, number][] = kind === "mudda" ? NAK_LORDS.map((g, i) => [g, VIMSOTTARI_YEARS[i]]) : patyayiniShares(t);
  const i = Math.max(0, shares.findIndex(([l]) => l === parent.lord));
  return spread(t, [...shares.slice(i), ...shares.slice(0, i)], fractionAt(t, parent.start), fractionAt(t, parent.end), parent.level + 1, parent.path.slice(0, -1).concat(parent.lord));
}

export type PraveshaKind = "tithi" | "nakshatra" | "yoga";
/**
 * Pravesha (return) chart for the `age`-th year: the moment, while the Sun is in its natal sign,
 * when the tithi angle (Moon minus Sun), the Moon's longitude, or the yoga angle (Sun plus Moon)
 * returns to its natal value. When that happens twice in the solar month, the return that falls in
 * the lunar month of birth is taken (the month named by the Sun's sign at the new moon before it),
 * and failing that the later one.
 */
export function pravesha(natal: Chart, age: number, kind: PraveshaKind = "tithi"): { chart: Chart; jd: number } | null {
  const o = natal.opts;
  const sun = (jd: number) => grahaLongitude("Sun", jd, o);
  const moon = (jd: number) => grahaLongitude("Moon", jd, o);
  const angle = kind === "tithi" ? (jd: number) => norm360(moon(jd) - sun(jd)) : kind === "nakshatra" ? moon : (jd: number) => norm360(sun(jd) + moon(jd));
  const target = norm360(angle(natal.jd));
  const centre = solarReturn(natal, age);
  // Every return from a month and a half before the solar return to a month and a half after it.
  const candidates: number[] = [];
  let from = centre - 46;
  for (let k = 0; k < 6; k++) {
    const jd = searchAngle(angle, target, from, 1, 0.25, 35);
    if (jd === null || jd > centre + 46) break;
    candidates.push(jd);
    from = jd + 1;
  }
  if (!candidates.length) return null;
  const natalSign = natal.bodies.Sun.sign;
  const inSign = candidates.filter((jd) => Math.floor(sun(jd) / 30) === natalSign);
  let jd: number;
  if (inSign.length === 0) jd = [...candidates].sort((a, b) => Math.abs(a - centre) - Math.abs(b - centre))[0];
  else if (inSign.length === 1) jd = inSign[0];
  else {
    const lunarMonth = (t: number): number => {
      const newMoon = searchAngle((x) => norm360(moon(x) - sun(x)), 0, t, -1, 0.25, 31);
      return newMoon === null ? -1 : Math.floor(sun(newMoon) / 30);
    };
    const natalMonth = lunarMonth(natal.jd);
    jd = inSign.filter((t) => lunarMonth(t) === natalMonth).at(-1) ?? inSign[inSign.length - 1];
  }
  return { chart: chartAt(jd, natal.birth, o, `${natal.birth.name}: ${kind} pravesha, year ${age + 1}`), jd };
}
