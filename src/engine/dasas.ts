/**
 * Dasa systems. Every system produces mahadasas from the moment of the chart; sub-periods are
 * generated on demand down to any level.
 *
 * Mahadasa boundaries honour the chosen definition of a year. Sub-periods divide their parent
 * period in proportion, which for the solar definitions is a close approximation of measuring
 * every level by the Sun.
 */
import { diff180, norm360, planetLongitude } from "./astro.js";
import { GRAHAS, Graha, NAKSHATRAS, NAK_SPAN, SIGN_ABBR, STAR28_START, signLord } from "./base.js";
import { Chart, occupants, signIn } from "./chart.js";
import { atmakaraka, bhavaArudhas, charaKarakas, brahmaRudraMaheswara, charaCoLord, dasaLord, kendraStronger, sortStrongestFirst, exaltationSign, jaiminiLord, lordYears, raoCoLord, signsLinked, strongerPlanet, strongerSign } from "./points.js";

export interface Period {
  /** Planet name or sign abbreviation. */
  lord: string;
  start: number;
  end: number;
  /** 1 = mahadasa, 2 = antardasa, and so on. */
  level: number;
  /** Lords of the enclosing periods, outermost first, ending with this one. */
  path: string[];
  /** For dasas whose second cycle follows different proportions: 0 for the first cycle, 1 for the second. */
  cycle?: number;
  /** For Kalachakra dasa: the period's position in the table of 216 signs. For Buddhi gati dasa: its place among the twelve entries. */
  index?: number;
}

export type YearType = "meanTropical" | "trueTropical" | "meanSidereal" | "trueSidereal" | "savana" | "tithi" | "custom";
export const YEAR_TYPE_NAMES: Record<YearType, string> = { meanTropical: "Mean tropical solar year (365.24219 days)", trueTropical: "True tropical solar year (Sun traversing 360° tropically)", meanSidereal: "Mean sidereal solar year (365.256364 days)", trueSidereal: "True sidereal solar year (Sun traversing 360° sidereally)", savana: "Savana year (360 days)", tithi: "Year of 360 tithis", custom: "User defined year" };
export interface DasaOptions {
  year: YearType;
  customYearDays: number;
  /** Body or point whose longitude seeds the nakshatra dasas. */
  seed: string;
  tribhagi: boolean;
  /** Divisional chart used by rasi dasas. */
  varga: number;
  /** House whose Shoola dasa is wanted (1 = self). */
  shoolaHouse: number;
  narayanaKind: "normal" | "paka" | "sama";
  /** Sign a rasi dasa is made to start from; -1 uses the dasa's own rule. */
  rasiStart: number;
  /** Drigdasa as Parasara taught it (fixed years of 7, 8 and 9) instead of the Narayana-like form. */
  drigParasara: boolean;
  /** Which of the lagna (L), the Moon (M) and the Sun (S) compete to start Moola dasa. */
  moolaSeeds: string;
  /** Moola dasa: a planet in its moolatrikona sign keeps its full Vimsottari years in the first cycle. */
  moolaFullInMoolatrikona: boolean;
  /** Tara dasa as Parasara taught it: the Vimsottari order of planets, begun by the strongest planet in a quadrant from the lagna. */
  taraParasara: boolean;
  /** Tara dasa: direction from the star of the strongest planet in the strongest quadrant instead of from the lagna sign. */
  taraDirectionFromStar: boolean;
  /** Tara dasa: the first period is shortened by the part of the star already covered. */
  taraUseSesham: boolean;
  /** Tara dasa: in the stars counted backward the balance is the part covered instead of the part remaining. */
  taraReverseSesham: boolean;
  /** Naisargika dasa: the dasa lord has no sub-period of its own. */
  naisargikaNoLordSub: boolean;
  /** Naisargika dasa: planets in the 3rd and 10th from the dasa lord have no sub-period. */
  naisargikaNo3rd10th: boolean;
  /** Naisargika dasa: planets in the 2nd, 6th, 11th and 12th from the dasa lord have no sub-period. */
  naisargikaNoOthers: boolean;
  /** Sudarsana chakra dasa: sub-periods start from the sign occupied by the lord of the dasa sign instead of the dasa sign. */
  sudarsanaFromLord: boolean;
  /** Body or point whose star starts the Saptarshi nakshatra dasa. */
  saptarshiSeed: string;
  /** Kalachakra dasa: how the first period, the order of the periods and the sub-periods are found (see `KALACHAKRA_METHODS`). */
  kalachakraMethod: KalachakraMethod;
  /** Kalachakra dasa: the fourth quarter of Rohini-like stars takes the Pisces-to-Scorpio cycle (Leo navamsa) rather than changing places with the next quarter. */
  kalachakraRohini4Leo: boolean;
}
export type KalachakraMethod = "santhanam" | "raman" | "continuous" | "continuousSubs" | "cycle" | "progression" | "singh";
/** The seven ways of running Kalachakra dasa, in the order of the reference program's list. */
export const KALACHAKRA_METHODS: [KalachakraMethod, string][] = [
  ["santhanam", "Fraction of the whole cycle, continuous periods, sub-periods within the period's cycle (Santhanam)"],
  ["raman", "Fraction of the first period, sub-periods within the period's cycle (Raman)"],
  ["continuous", "Fraction of the whole cycle, continuous periods and sub-periods"],
  ["continuousSubs", "Fraction of the first period, continuous sub-periods"],
  ["cycle", "Fraction of the first period, sub-periods from the navamsa the period stands for (Rao and Rath)"],
  ["progression", "Navamsa progression, the standard cycles as sub-periods (Raghavacharya)"],
  ["singh", "Fraction of the whole cycle, periods within the cycle, sub-periods from the navamsa the period stands for (S.M. Singh)"],
];
export const DEFAULT_DASA_OPTIONS: DasaOptions = { year: "trueSidereal", customYearDays: 360, seed: "Moon", tribhagi: false, varga: 1, shoolaHouse: 1, narayanaKind: "normal", rasiStart: -1, drigParasara: true, moolaSeeds: "LMS", moolaFullInMoolatrikona: false, taraParasara: false, taraDirectionFromStar: false, taraUseSesham: true, taraReverseSesham: false, naisargikaNoLordSub: true, naisargikaNo3rd10th: false, naisargikaNoOthers: false, sudarsanaFromLord: true, saptarshiSeed: "Lagna", kalachakraMethod: "progression", kalachakraRohini4Leo: true };
export const DASA_SEEDS: [string, string][] = [["Moon", "Janma tara (Moon)"], ["Utpanna", "Utpanna tara (5th star)"], ["Kshema", "Kshema tara (4th star)"], ["Aadhana", "Aadhana tara (8th star)"], ["Lagna", "Lagna"], ["Mandi", "Mandi"], ["Gulika", "Gulika"], ["SookshmaTrisphuta", "Trisphuta (sookshma)"], ["Sun", "Sun"], ["Mars", "Mars"], ["Mercury", "Mercury"], ["Jupiter", "Jupiter"], ["Venus", "Venus"], ["Saturn", "Saturn"], ["Rahu", "Rahu"], ["Ketu", "Ketu"], ["BB", "Bhrigu Bindu"], ["IL", "Indu Lagna"], ["PP", "Pranapada"]];

const MEAN_YEAR: Record<string, number> = { meanTropical: 365.24219, meanSidereal: 365.256364, savana: 360, trueTropical: 365.24219, trueSidereal: 365.256364, tithi: 354.36706 };
/** Year definitions under which every level of a dasa is measured in the sky (by the Sun, or by the Moon's distance from the Sun) and not in days. */
const isMeasured = (y: YearType): boolean => y === "trueTropical" || y === "trueSidereal" || y === "tithi";
/** The angle that measures a year, and how many degrees of it make one year: the Sun's longitude (360) or the Moon's elongation (twelve rounds). */
function yearAngle(chart: Chart, o: DasaOptions): { at: (jd: number) => number; perYear: number; perDay: number } {
  const mode = chart.opts.positions;
  if (o.year === "tithi") return { at: (jd) => norm360(planetLongitude("Moon", jd, mode) - planetLongitude("Sun", jd, mode)), perYear: 4320, perDay: 12.1908 };
  if (o.year === "trueSidereal") return { at: (jd) => norm360(planetLongitude("Sun", jd, mode) - chart.offset - (jd - chart.jd) * 3.8246e-5), perYear: 360, perDay: 0.9856 };
  return { at: (jd) => planetLongitude("Sun", jd, mode), perYear: 360, perDay: 0.9856 };
}

/** Moment `years` after the chart's moment under the chosen year definition. */
export function addYears(chart: Chart, years: number, o: DasaOptions): number {
  if (o.year === "custom") return chart.jd + years * o.customYearDays;
  const estimate = chart.jd + years * MEAN_YEAR[o.year];
  if (!isMeasured(o.year)) return estimate;
  // The Sun returns to its natal longitude after each year, and fractions of a year are arcs of the Sun; a year of tithis is twelve rounds of the Moon's elongation.
  const a = yearAngle(chart, o);
  const target = norm360(a.at(chart.jd) + ((years * a.perYear) % 360));
  let jd = estimate;
  for (let i = 0; i < 8; i++) {
    const step = diff180(a.at(jd), target) / a.perDay;
    jd -= step;
    if (Math.abs(step) < 1e-7) break;
  }
  return jd;
}

/** Years from the chart's moment to `jd` under the chosen year definition (the inverse of `addYears`). */
export function yearsAt(chart: Chart, jd: number, o: DasaOptions): number {
  if (o.year === "custom") return (jd - chart.jd) / o.customYearDays;
  const mean = (jd - chart.jd) / MEAN_YEAR[o.year];
  if (!isMeasured(o.year)) return mean;
  const a = yearAngle(chart, o);
  const turn = 360 / a.perYear;
  const part = norm360(a.at(jd) - a.at(chart.jd)) / a.perYear;
  return Math.round((mean - part) / turn) * turn + part;
}

/**
 * With a year measured in the sky every level is measured the same way: a sub-period's share of its
 * parent is a share of the parent's years, and each boundary is the moment the Sun (or the Moon's
 * elongation) has gone that far.
 */
function measuredBySun(system: DasaSystem): DasaSystem {
  return {
    ...system,
    sub(chart, parent, o) {
      const list = system.sub(chart, parent, o);
      if (!isMeasured(o.year) || list.length < 2) return list;
      const span = parent.end - parent.start;
      const y0 = yearsAt(chart, parent.start, o);
      const y1 = yearsAt(chart, parent.end, o);
      const bounds = [parent.start, ...list.slice(0, -1).map((p) => addYears(chart, y0 + ((p.end - parent.start) / span) * (y1 - y0), o)), parent.end];
      return list.map((p, i) => ({ ...p, start: bounds[i], end: bounds[i + 1] }));
    },
  };
}

function seedLongitude(chart: Chart, seed: string): number {
  const moon = chart.bodies.Moon.lon;
  if (seed === "Utpanna") return norm360(moon + 4 * NAK_SPAN);
  if (seed === "Kshema") return norm360(moon + 3 * NAK_SPAN);
  if (seed === "Aadhana") return norm360(moon + 7 * NAK_SPAN);
  return (chart.bodies[seed] ?? chart.bodies.Moon).lon;
}

/** Lay out consecutive periods from year amounts, starting `elapsed` years before the chart's moment. */
function layout(chart: Chart, o: DasaOptions, seq: [string, number][], elapsed: number, spanYears = 120): Period[] {
  const out: Period[] = [];
  if (!seq.some(([, years]) => years > 0)) return out;
  let t = -elapsed;
  for (let i = 0; t < spanYears && i < 600; i++) {
    const [lord, years] = seq[i % seq.length];
    if (years > 0) out.push({ lord, start: addYears(chart, t, o), end: addYears(chart, t + years, o), level: 1, path: [lord] });
    t += years;
  }
  return out;
}

/** Split a period among sub-lords in proportion to their weights. */
function split(parent: Period, parts: [string, number][]): Period[] {
  const total = parts.reduce((t, [, w]) => t + w, 0);
  const out: Period[] = [];
  let acc = 0;
  for (const [lord, w] of parts) {
    if (!(w > 0)) continue;
    const start = parent.start + ((parent.end - parent.start) * acc) / total;
    acc += w;
    out.push({ lord, start, end: parent.start + ((parent.end - parent.start) * acc) / total, level: parent.level + 1, path: [...parent.path, lord], ...(parent.cycle === undefined ? {} : { cycle: parent.cycle }) });
  }
  return out;
}

export interface DasaSystem {
  id: string;
  name: string;
  group: "Nakshatra" | "Rasi" | "Other";
  /** Applicability or definition note shown beside the dasa. */
  note: string;
  periods(chart: Chart, o: DasaOptions): Period[];
  sub(chart: Chart, parent: Period, o: DasaOptions): Period[];
}

// ---------------------------------------------------------------- nakshatra dasas

interface NakDasa {
  id: string;
  name: string;
  note: string;
  lords: [Graha | string, number][];
  /** Index into `lords` and the fraction of that lord's span already elapsed, for a seed longitude. */
  start(lon: number): { index: number; elapsed: number };
}
const nakFraction = (lon: number) => (norm360(lon) % NAK_SPAN) / NAK_SPAN;
const nakIndex = (lon: number) => Math.floor(norm360(lon) / NAK_SPAN);
/** One lord per nakshatra, found by counting from a base nakshatra (or from the birth star to the base). */
const counted = (base: number, k: number, reverse = false) => (lon: number) => {
  const nak = nakIndex(lon);
  const count = reverse ? ((base - nak + 27) % 27) + 1 : ((nak - base + 27) % 27) + 1;
  return { index: (count - 1) % k, elapsed: nakFraction(lon) };
};
/** Lords that rule several consecutive stars each, Abhijit counted as a star; the balance runs over the lord's whole group. */
const grouped = (firstStar: number, sizes: number[]) => (lon: number) => {
  let star = firstStar;
  for (let i = 0; i < sizes.length; i++) {
    const from = STAR28_START[star % 28];
    const span = norm360(STAR28_START[(star + sizes[i]) % 28] - from);
    const pos = norm360(lon - from);
    if (pos < span) return { index: i, elapsed: pos / span };
    star += sizes[i];
  }
  return { index: 0, elapsed: 0 };
};

const NAK_DASAS: NakDasa[] = [
  { id: "vimsottari", name: "Vimsottari", note: "The universally applicable nakshatra dasa of 120 years.", lords: [["Ketu", 7], ["Venus", 20], ["Sun", 6], ["Moon", 10], ["Mars", 7], ["Rahu", 18], ["Jupiter", 16], ["Saturn", 19], ["Mercury", 17]], start: counted(0, 9) },
  { id: "ashtottari", name: "Ashtottari", note: "108 years. Some apply it for day births in the dark fortnight and night births in the bright fortnight, or when Rahu is in a quadrant or trine from the lagna lord.", lords: [["Sun", 6], ["Moon", 15], ["Mars", 8], ["Mercury", 17], ["Saturn", 10], ["Jupiter", 19], ["Rahu", 12], ["Venus", 21]], start: grouped(5, [4, 3, 4, 3, 4, 3, 4, 3]) },
  { id: "yogini", name: "Yogini", note: "36 years, ruled by the eight yoginis; widely used in north India.", lords: [["Mangala (Moon)", 1], ["Pingala (Sun)", 2], ["Dhanya (Jupiter)", 3], ["Bhramari (Mars)", 4], ["Bhadrika (Mercury)", 5], ["Ulka (Saturn)", 6], ["Siddha (Venus)", 7], ["Sankata (Rahu)", 8]], start: (lon) => ({ index: (nakIndex(lon) + 3) % 8, elapsed: nakFraction(lon) }) },
  { id: "dwisaptati", name: "Dwisaptati sama", note: "72 years. Applicable when the lagna lord is in the 7th or the 7th lord is in the lagna.", lords: [["Sun", 9], ["Moon", 9], ["Mars", 9], ["Mercury", 9], ["Jupiter", 9], ["Venus", 9], ["Saturn", 9], ["Rahu", 9]], start: counted(18, 8) },
  { id: "shattrimsa", name: "Shattrimsa sama", note: "36 years. Applicable for day births with the lagna in the Sun's hora and night births with the lagna in the Moon's hora.", lords: [["Moon", 1], ["Sun", 2], ["Jupiter", 3], ["Mars", 4], ["Mercury", 5], ["Saturn", 6], ["Venus", 7], ["Rahu", 8]], start: counted(21, 8) },
  { id: "dwadasottari", name: "Dwadasottari", note: "112 years. Applicable when the lagna is in a navamsa of Venus.", lords: [["Sun", 7], ["Jupiter", 9], ["Ketu", 11], ["Mercury", 13], ["Rahu", 15], ["Mars", 17], ["Saturn", 19], ["Moon", 21]], start: counted(26, 8, true) },
  { id: "chaturaseeti", name: "Chaturaseeti sama", note: "84 years. Applicable when the 10th lord is in the 10th.", lords: [["Sun", 12], ["Moon", 12], ["Mars", 12], ["Mercury", 12], ["Jupiter", 12], ["Venus", 12], ["Saturn", 12]], start: counted(14, 7) },
  { id: "sataabdika", name: "Sataabdika", note: "100 years. Applicable when the lagna is vargottama.", lords: [["Sun", 5], ["Moon", 5], ["Venus", 10], ["Mercury", 10], ["Jupiter", 20], ["Mars", 20], ["Saturn", 30]], start: counted(26, 7) },
  { id: "shodasottari", name: "Shodasottari", note: "116 years. Applicable for births in the dark fortnight with the lagna in the Moon's hora, or the bright fortnight with the lagna in the Sun's hora.", lords: [["Sun", 11], ["Mars", 12], ["Jupiter", 13], ["Saturn", 14], ["Ketu", 15], ["Moon", 16], ["Mercury", 17], ["Venus", 18]], start: counted(7, 8) },
  { id: "panchottari", name: "Panchottari", note: "105 years. Applicable when the lagna is in Cancer in both rasi and dwadasamsa.", lords: [["Sun", 12], ["Mercury", 13], ["Saturn", 14], ["Mars", 15], ["Venus", 16], ["Moon", 17], ["Jupiter", 18]], start: counted(16, 7) },
  { id: "shashtihayani", name: "Shashtihayani", note: "60 years. Applicable when the Sun is in the lagna.", lords: [["Jupiter", 10], ["Sun", 10], ["Mars", 10], ["Moon", 6], ["Mercury", 6], ["Venus", 6], ["Saturn", 6], ["Rahu", 6]], start: grouped(0, [3, 4, 3, 4, 3, 4, 3, 4]) },
];

function nakSystem(d: NakDasa, seedOverride?: (chart: Chart) => number): DasaSystem {
  const rotate = (from: string) => {
    const i = d.lords.findIndex(([l]) => l === from);
    return [...d.lords.slice(i), ...d.lords.slice(0, i)];
  };
  return {
    id: d.id,
    name: `${d.name} dasa`,
    group: "Nakshatra",
    note: d.note,
    periods(chart, o) {
      const lon = seedOverride ? seedOverride(chart) : seedLongitude(chart, o.seed);
      const { index, elapsed } = d.start(lon);
      // The tribhagi variation (each period cut to a third, the cycle run three times) is not offered for Yogini and Shattrimsa sama.
      const scale = o.tribhagi && d.id !== "yogini" && d.id !== "shattrimsa" ? 1 / 3 : 1;
      const seq = [...d.lords.slice(index), ...d.lords.slice(0, index)].map(([l, y]) => [l, y * scale] as [string, number]);
      return layout(chart, o, seq, elapsed * seq[0][1]);
    },
    sub: (_chart, parent) => split(parent, rotate(parent.lord)),
  };
}

// ---------------------------------------------------------------- rasi dasas

const abbr = (sign: number) => SIGN_ABBR[((sign % 12) + 12) % 12];
const signOfAbbr = (a: string) => SIGN_ABBR.indexOf(a as (typeof SIGN_ABBR)[number]);

/** Stronger sign of the axis a sign lies on; the lower-numbered sign wins a complete tie. */
export const axisStronger = (chart: Chart, sign: number, n: number): number => strongerSign(chart, sign % 6, (sign % 6) + 6, n);

/** Saturn (1) or Ketu (2) exception of a sign; with both in the sign the stronger of the two decides. */
export function exceptionFlag(chart: Chart, sign: number, n: number): 0 | 1 | 2 {
  const saturn = signIn(chart, "Saturn", n) === sign;
  const ketu = signIn(chart, "Ketu", n) === sign;
  if (saturn && ketu) return strongerPlanet(chart, "Saturn", "Ketu", n) === "Ketu" ? 2 : 1;
  return saturn ? 1 : ketu ? 2 : 0;
}

const NARAYANA_STEPS = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  [0, 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7],
  [0, 4, 8, 9, 1, 5, 6, 10, 2, 3, 7, 11],
];
/** Paka years: signs from the lord to the dasa sign (ten when the sign is the seventh from its lord). */
function pakaYears(chart: Chart, sign: number, n: number): number {
  const lord = dasaLord(chart, sign, n);
  const at = signIn(chart, lord, n);
  const diff = Math.floor(at / 3) % 2 === 0 ? sign - at : at - sign;
  let years = ((diff % 12) + 12) % 12 || 12;
  if ((at + 6) % 12 === sign) years = 10;
  if (at === exaltationSign(chart, lord) && years < 12) years += 1;
  if (at === (exaltationSign(chart, lord) + 6) % 12 && years > 0) years -= 1;
  return years;
}

/** Sign from which Narayana dasa of D-n is reckoned, before the stronger-of-axis rule. */
function narayanaSeed(chart: Chart, n: number): number {
  const lagna = chart.bodies.Lagna.sign;
  if (n === 1) return lagna;
  // For a varga D-n: the lord of the n-th house from the rasi lagna, as placed in that varga.
  return signIn(chart, dasaLord(chart, (lagna + n - 1) % 12, n), n);
}

function rasiSystem(id: string, name: string, note: string, build: (chart: Chart, o: DasaOptions) => { seq: [number, number][]; elapsed?: number }, subOrder?: (chart: Chart, sign: number, o: DasaOptions) => number[]): DasaSystem {
  return {
    id,
    name,
    group: "Rasi",
    note,
    periods(chart, o) {
      const { seq, elapsed } = build(chart, o);
      return layout(chart, o, seq.map(([s, y]) => [abbr(s), y]), elapsed ?? 0);
    },
    sub(chart, parent, o) {
      const sign = signOfAbbr(parent.lord);
      const order = subOrder ? subOrder(chart, sign, o) : Array.from({ length: 12 }, (_, i) => (sign + i) % 12);
      return split(parent, order.map((s) => [abbr(s), 1]));
    },
  };
}

/** Mahadasa signs and years of a Narayana-type dasa reckoned from `seed` in D-n, with the second cycle. */
function narayanaSequence(chart: Chart, seed: number, n: number, kind: DasaOptions["narayanaKind"] = "normal"): [number, number][] {
  let steps = NARAYANA_STEPS[seed % 3];
  let dir = Math.floor(((seed + 8) % 12) / 3) % 2 === 0 ? 1 : -1;
  const flag = exceptionFlag(chart, seed, n);
  if (flag === 1) {
    steps = NARAYANA_STEPS[0];
    dir = 1;
  } else if (flag === 2) dir = -dir;
  const first = steps.map((k) => {
    const sign = (((seed + dir * k) % 12) + 12) % 12;
    const years = kind === "sama" ? 10 : kind === "paka" ? pakaYears(chart, sign, n) : lordYears(chart, sign, dasaLord(chart, sign, n), n);
    return [sign, years] as [number, number];
  });
  return kind === "sama" ? first : [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])];
}

const narayana = rasiSystem(
  "narayana",
  "Narayana dasa",
  "The principal rasi dasa, showing the environment and direction of life. It starts from the stronger of the lagna and the 7th (Paka: from the lagna itself); a second cycle gives each sign the balance of twelve years.",
  (chart, o) => {
    const n = o.varga;
    let seed = narayanaSeed(chart, n);
    if (o.narayanaKind !== "paka") seed = axisStronger(chart, seed, n);
    if (o.rasiStart >= 0) seed = o.rasiStart;
    return { seq: narayanaSequence(chart, seed, n, o.narayanaKind) };
  },
  (chart, sign, o) => {
    const n = o.varga;
    const x = o.narayanaKind === "paka" ? sign : axisStronger(chart, sign, n);
    const from = signIn(chart, dasaLord(chart, x, n), n);
    const flag = exceptionFlag(chart, x, n);
    let dir = from % 2 === 0 ? 1 : -1;
    if (flag === 1) dir = 1;
    else if (flag === 2) dir = -dir;
    return Array.from({ length: 12 }, (_, i) => (((from + dir * i) % 12) + 12) % 12);
  },
);

const lagnamsaka = rasiSystem(
  "lagnamsaka",
  "Lagnamsaka dasa",
  "A variation of Narayana dasa run on the rasi chart from the sign the lagna occupies in a divisional chart (the navamsa by default), or from its 7th if that is stronger.",
  (chart, o) => {
    const seed = o.rasiStart >= 0 ? o.rasiStart : axisStronger(chart, signIn(chart, "Lagna", o.varga === 1 ? 9 : o.varga), 1);
    return { seq: narayanaSequence(chart, seed, 1) };
  },
  (chart, sign) => narayanaAntardasas(chart, sign, 1),
);

const padanaathaamsa = rasiSystem(
  "padanaathaamsa",
  "Padanaathaamsa dasa",
  "A variation of Narayana dasa run in a divisional chart (the navamsa by default) from the sign occupied there by the lord of the Arudha Lagna, or from its 7th if that is stronger.",
  (chart, o) => {
    const n = o.varga === 1 ? 9 : o.varga;
    const seed = o.rasiStart >= 0 ? o.rasiStart : axisStronger(chart, signIn(chart, signLord(bhavaArudhas(chart)[0]), n), n);
    return { seq: narayanaSequence(chart, seed, n) };
  },
  (chart, sign, o) => narayanaAntardasas(chart, sign, o.varga === 1 ? 9 : o.varga),
);

const KENDRA_STEPS = [0, 3, 6, 9, 1, 4, 7, 10, 2, 5, 8, 11];
const lagnaKendradi = rasiSystem(
  "lagnaKendradi",
  "Lagna kendradi rasi dasa",
  "A rasi dasa showing the prosperity of the various matters of life: from the stronger of the lagna and the 7th, the quadrants first, then the succedent and the cadent signs; forward from an odd sign, backward from an even one.",
  (chart, o) => {
    const n = o.varga;
    const seed = o.rasiStart >= 0 ? o.rasiStart : axisStronger(chart, signIn(chart, "Lagna", n), n);
    const flag = exceptionFlag(chart, seed, n);
    let dir = seed % 2 === 0 ? 1 : -1;
    if (flag === 1) dir = 1;
    else if (flag === 2) dir = -dir;
    const first = KENDRA_STEPS.map((k) => (((seed + dir * k) % 12) + 12) % 12).map((sign) => [sign, lordYears(chart, sign, dasaLord(chart, sign, n), n)] as [number, number]);
    return { seq: [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])] };
  },
  (chart, sign, o) => narayanaAntardasas(chart, sign, o.varga),
);

const akKendradi = rasiSystem(
  "akKendradi",
  "Atmakaraka kendradi rasi dasa",
  "A rasi dasa showing the experiences of the soul: from the stronger of the Atmakaraka's sign and its 7th, the four quadrants in order of strength, then the four succedent signs and the four cadent signs, each group in order of strength.",
  (chart, o) => {
    const n = o.varga;
    const seed = o.rasiStart >= 0 ? o.rasiStart : axisStronger(chart, signIn(chart, atmakaraka(chart), n), n);
    const order = [0, 1, 2].flatMap((g) => sortStrongestFirst([0, 3, 6, 9].map((k) => (seed + g + k) % 12), (a, b) => kendraStronger(chart, a, b, n)));
    const first = order.map((sign) => [sign, lordYears(chart, sign, dasaLord(chart, sign, n), n)] as [number, number]);
    return { seq: [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])] };
  },
  (chart, sign, o) => narayanaAntardasas(chart, sign, o.varga),
);

/** +1 when the ninth sign from `sign` is odd-footed, otherwise -1. */
export const footDirection = (sign: number): 1 | -1 => (Math.floor(((sign + 8) % 12) / 3) % 2 === 0 ? 1 : -1);
/** Signs from a sign to its lord (forward for odd-footed signs, backward otherwise); twelve when the lord is in the sign. */
function plainYears(chart: Chart, sign: number, lord: Graha, n: number): number {
  const at = signIn(chart, lord, n);
  const diff = Math.floor(sign / 3) % 2 === 0 ? at - sign : sign - at;
  return ((diff % 12) + 12) % 12 || 12;
}
const wrap = (sign: number) => ((sign % 12) + 12) % 12;

const chara = rasiSystem(
  "chara",
  "Chara dasa (K.N. Rao)",
  "Jaimini's chara dasa as taught by K.N. Rao, on the rasi chart: from the lagna, forward when the 9th house is odd-footed and backward otherwise; no adjustment for exaltation or debilitation.",
  (chart, o) => {
    const seed = o.rasiStart >= 0 ? o.rasiStart : chart.bodies.Lagna.sign;
    const dir = footDirection(seed);
    const lordOf = (sign: number): Graha => (sign === 7 ? raoCoLord(chart, "Mars", "Ketu", 7) : sign === 10 ? raoCoLord(chart, "Saturn", "Rahu", 10) : signLord(sign));
    return { seq: Array.from({ length: 12 }, (_, i) => wrap(seed + dir * i)).map((sign) => [sign, plainYears(chart, sign, lordOf(sign), 1)] as [number, number]) };
  },
  // Antardasas begin with the next sign in the dasa sign's own direction and end with the dasa sign.
  (_chart, sign) => Array.from({ length: 12 }, (_, i) => wrap(sign + footDirection(sign) * (i + 1))),
);

/** Lord of a sign in Parasara's chara dasa and in drigdasa. */
const charaLord = (chart: Chart, sign: number, n: number): Graha => (sign === 7 ? charaCoLord(chart, "Mars", "Ketu", 7, n) : sign === 10 ? charaCoLord(chart, "Saturn", "Rahu", 10, n) : signLord(sign));
/** Antardasa order shared by Narayana-type dasas: from the sign holding the lord of the stronger axis sign. */
function narayanaAntardasas(chart: Chart, sign: number, n: number): number[] {
  const x = axisStronger(chart, sign, n);
  const from = signIn(chart, dasaLord(chart, x, n), n);
  const flag = exceptionFlag(chart, x, n);
  let dir = from % 2 === 0 ? 1 : -1;
  if (flag === 1) dir = 1;
  else if (flag === 2) dir = -dir;
  return Array.from({ length: 12 }, (_, i) => wrap(from + dir * i));
}
/** Antardasa order of Parasara's chara dasa: from the stronger axis sign, in steps set by the dasa sign's quality. */
function charaAntardasas(chart: Chart, sign: number, n: number): number[] {
  const start = axisStronger(chart, sign, n);
  const dir = sign % 2 === 0 ? 1 : -1;
  return CHARA_AD_STEPS[sign % 3].map((k) => wrap(start + dir * k));
}
const CHARA_AD_STEPS = [NARAYANA_STEPS[0], NARAYANA_STEPS[1], [0, 3, 6, 9, 4, 7, 10, 1, 8, 11, 2, 5]];
const charaParasara = rasiSystem(
  "charaParasara",
  "Chara dasa (Parasara)",
  "Chara dasa as taught by Parasara: from the lagna, forward when the 9th house is odd-footed and backward otherwise, with one year more for an exalted lord and one less for a debilitated one; a second cycle gives each sign the balance of twelve years.",
  (chart, o) => {
    const n = o.varga;
    const seed = o.rasiStart >= 0 ? o.rasiStart : signIn(chart, "Lagna", n);
    const dir = footDirection(seed);
    const first = Array.from({ length: 12 }, (_, i) => wrap(seed + dir * i)).map((sign) => [sign, lordYears(chart, sign, charaLord(chart, sign, n), n)] as [number, number]);
    return { seq: [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])] };
  },
  (chart, sign, o) => charaAntardasas(chart, sign, o.varga),
);

const RANGACHARYA_STEPS = [NARAYANA_STEPS[0], NARAYANA_STEPS[1], [0, 4, 8, 1, 5, 9, 2, 6, 10, 3, 7, 11]];
/** Years of a sign in Iranganti Rangacharya's chara dasa, counted between the sign and its lord (no co-lords). */
function rangacharyaYears(chart: Chart, sign: number): number {
  const at = chart.bodies[signLord(sign)].sign;
  if (at === sign) return 12;
  const count = (d: number) => ((d + 11) % 12) + 1;
  if (chart.birth.gender === "female") {
    // By the dasa sign's parity, without the extra one; a lord in the 7th gives ten years.
    const years = count(sign % 2 === 0 ? sign - at + 12 : at - sign + 12);
    return years === 6 ? 10 : years;
  }
  // By the parity of the lord's sign, both ends counted.
  return count(at % 2 === 0 ? sign - at + 12 : at - sign + 12) + 1;
}
const charaRangacharya = rasiSystem(
  "charaRangacharya",
  "Chara dasa (Iranganti Rangacharya)",
  "Jaimini's chara dasa as read by Iranganti Rangacharya from the commentaries of Raghava Bhatta and Nrisimha Suri, on the rasi chart. It runs from the lagna (for a woman from the 4th: three signs on from an odd lagna, three back from an even one), forward from an odd lagna and backward from an even one, in an order set by the lagna's quality. Years are counted between a sign and its lord by the parity of the lord's sign; for a woman by the parity of the dasa sign, with ten years when the lord is in the 7th. A second cycle gives each sign the balance of twelve years. The gender is taken from the birth data.",
  (chart, o) => {
    const lagna = chart.bodies.Lagna.sign;
    const dir = lagna % 2 === 0 ? 1 : -1;
    const seed = o.rasiStart >= 0 ? o.rasiStart : chart.birth.gender === "female" ? wrap(lagna + 3 * dir) : lagna;
    const first = RANGACHARYA_STEPS[lagna % 3].map((k) => { const sign = wrap(seed + dir * k); return [sign, rangacharyaYears(chart, sign)] as [number, number]; });
    return { seq: [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])] };
  },
  (_chart, sign) => RANGACHARYA_STEPS[sign % 3].map((k) => wrap(sign + (sign % 2 === 0 ? 1 : -1) * k)),
);

/** Direction of a sign for Sudasa-type reckoning: forward from an odd sign, backward from an even one, then the Saturn/Ketu exception. */
function oddEvenDirection(chart: Chart, sign: number, flagSign: number, n: number): 1 | -1 {
  const flag = exceptionFlag(chart, flagSign, n);
  const dir = sign % 2 === 0 ? 1 : -1;
  return flag === 1 ? 1 : flag === 2 ? (-dir as 1 | -1) : dir;
}
/** Strongest of four signs three apart, compared pairwise from the first. */
const strongestOfKendras = (chart: Chart, first: number, n: number): number => [3, 6, 9].reduce((best, k) => strongerSign(chart, best, wrap(first + k), n), wrap(first));

const trikona = rasiSystem(
  "trikona",
  "Trikona dasa",
  "A rasi dasa showing the four aims of life: from the strongest of the lagna and its trines, forward from an odd sign and backward from an even one.",
  (chart, o) => {
    const n = o.varga;
    const lagna = signIn(chart, "Lagna", n);
    const seed = strongerSign(chart, strongerSign(chart, lagna, wrap(lagna + 4), n), wrap(lagna + 8), n);
    const dir = seed % 2 === 0 ? 1 : -1;
    return { seq: Array.from({ length: 12 }, (_, i) => wrap(seed + dir * i)).map((sign) => [sign, lordYears(chart, sign, dasaLord(chart, sign, n), n)] as [number, number]) };
  },
  (chart, sign, o) => charaAntardasas(chart, sign, o.varga),
);

const yogardha = rasiSystem(
  "yogardha",
  "Yogardha dasa",
  "A rasi dasa whose years are the mean of the chara years and the sthira years (7, 8 and 9 for movable, fixed and dual signs): from the stronger of the lagna and the 7th, forward from an odd sign and backward from an even one.",
  (chart, o) => {
    const n = o.varga;
    const seed = o.rasiStart >= 0 ? o.rasiStart : axisStronger(chart, signIn(chart, "Lagna", n), n);
    const dir = oddEvenDirection(chart, seed, seed, n);
    const first = Array.from({ length: 12 }, (_, i) => wrap(seed + dir * i)).map((sign) => [sign, (lordYears(chart, sign, dasaLord(chart, sign, n), n) + 7 + (sign % 3)) / 2] as [number, number]);
    return { seq: [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])] };
  },
  (chart, sign, o) => narayanaAntardasas(chart, sign, o.varga),
);

const PARYAYA = [
  { name: "Ubhaya", group: [0, 3, 6, 9], steps: [0, 3, 6, 9, 1, 4, 7, 10, 2, 5, 8, 11] },
  { name: "Sthira", group: [0, 6], steps: [0, 6, 1, 7, 2, 8, 3, 9, 4, 10, 5, 11] },
  { name: "Chara", group: [0, 4, 8], steps: [0, 4, 8, 1, 5, 9, 2, 6, 10, 3, 7, 11] },
];
/** Which Paryaya dasa applies in D-n (by the quality of the n-th house from the lagna there) and its base sign. */
export function paryayaKind(chart: Chart, o: DasaOptions): { name: string; base: number; n: number } {
  const n = o.varga === 1 ? 6 : o.varga;
  const base = o.rasiStart >= 0 ? o.rasiStart : wrap(signIn(chart, "Lagna", n) + n - 1);
  return { name: PARYAYA[base % 3].name, base, n };
}
const paryaya = rasiSystem(
  "paryaya",
  "Paryaya dasa",
  "Run in a divisional chart D-n (D-6 by default) from the n-th house there. A movable house gives Ubhaya Paryaya (quadrants), a fixed house Sthira Paryaya (the sign and its 7th in turn) and a dual house Chara Paryaya (trines); the strongest sign of the group starts.",
  (chart, o) => {
    const { base, n } = paryayaKind(chart, o);
    const kind = PARYAYA[base % 3];
    const seed = kind.group.slice(1).reduce((best, k) => strongerSign(chart, best, wrap(base + k), n), base);
    const flag = exceptionFlag(chart, seed, n);
    let dir = Math.floor(seed / 3) % 2 === 0 ? 1 : -1;
    if (flag === 1) dir = 1;
    else if (flag === 2) dir = -dir;
    const first = kind.steps.map((k) => wrap(seed + dir * k)).map((sign) => [sign, lordYears(chart, sign, dasaLord(chart, sign, n), n)] as [number, number]);
    return { seq: [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])] };
  },
  (chart, sign, o) => narayanaAntardasas(chart, sign, o.varga === 1 ? 6 : o.varga),
);

const sudasa = rasiSystem(
  "sudasa",
  "Sudasa",
  "The rasi dasa of prosperity, reckoned on the rasi chart from Sree Lagna: the strongest quadrant from Sree Lagna and its quadrants, then the strongest succedent sign and its quadrants, then the cadent signs. The first dasa is shortened by the part of its sign Sree Lagna has already covered.",
  (chart, o) => {
    const sl = chart.bodies.SL;
    const dir = oddEvenDirection(chart, sl.sign, sl.sign, 1);
    const kendra = strongestOfKendras(chart, sl.sign, 1);
    const panapara = strongestOfKendras(chart, kendra + 1, 1);
    const apoklima = strongestOfKendras(chart, panapara + 1, 1);
    const starts = [o.rasiStart >= 0 ? o.rasiStart : kendra, panapara, apoklima];
    const first = starts.flatMap((start) => [0, 3, 6, 9].map((k) => wrap(start + dir * k))).map((sign) => [sign, lordYears(chart, sign, dasaLord(chart, sign, 1), 1)] as [number, number]);
    first[0][1] *= 1 - sl.deg / 30;
    return { seq: [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])] };
  },
  (chart, sign) => {
    const start = axisStronger(chart, sign, 1);
    const dir = oddEvenDirection(chart, start, start, 1);
    return Array.from({ length: 12 }, (_, i) => wrap(start + dir * i));
  },
);

const drig = rasiSystem(
  "drig",
  "Drigdasa",
  "The rasi dasa of religious and spiritual life: the 9th house followed by the signs it aspects, then the 10th and the signs it aspects, then the 11th and the signs it aspects.",
  (chart, o) => {
    const n = o.varga;
    const seed = signIn(chart, "Lagna", n);
    const direction = (sign: number): 1 | -1 => {
      if (o.drigParasara) return sign % 3 === 0 ? -1 : sign % 3 === 1 ? 1 : sign % 2 === 0 ? 1 : -1;
      const flag = exceptionFlag(chart, sign, n);
      const dir = Math.floor(sign / 3) % 2 === 0 ? 1 : -1;
      return flag === 1 ? 1 : flag === 2 ? (-dir as 1 | -1) : dir;
    };
    // A sign, then the three signs joined to it by rasi drishti in the order they are met.
    const group = (sign: number): number[] => {
      const dir = direction(sign);
      const out = [sign];
      for (let k = 1; k < 12; k++) if (signsLinked(wrap(sign + dir * k), sign)) out.push(wrap(sign + dir * k));
      return out;
    };
    const dualException = !o.drigParasara && seed % 3 === 2;
    const order = [...group(wrap(seed + 8)), ...group(wrap(seed + (dualException ? 7 : 9))), ...group(wrap(seed + (dualException ? 6 : 10)))];
    if (o.drigParasara) return { seq: order.map((sign) => [sign, [7, 8, 9][sign % 3]] as [number, number]) };
    const first = order.map((sign) => [sign, lordYears(chart, sign, charaLord(chart, sign, n), n)] as [number, number]);
    return { seq: [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])] };
  },
  (chart, sign, o) => (o.drigParasara ? charaAntardasas(chart, sign, o.varga) : narayanaAntardasas(chart, sign, o.varga)),
);

const shoola = rasiSystem(
  "shoola",
  "Shoola dasa",
  "An ayur dasa of nine years per sign on the rasi chart. It starts from the stronger of the chosen house and the 7th from it and runs through the signs in order; antardasas start from the stronger of the dasa sign and its 7th.",
  (chart, o) => {
    const start = axisStronger(chart, wrap(chart.bodies.Lagna.sign + o.shoolaHouse - 1), 1);
    return { seq: Array.from({ length: 12 }, (_, i) => [wrap(start + i), 9] as [number, number]) };
  },
  (chart, sign) => {
    const start = axisStronger(chart, sign, 1);
    return Array.from({ length: 12 }, (_, i) => wrap(start + i));
  },
);

const niryanaShoola = rasiSystem(
  "niryanaShoola",
  "Niryana shoola dasa",
  "An ayur dasa on the rasi chart from the stronger of the 2nd and the 8th: forward from an odd sign, backward from an even one; movable signs give 7 years, fixed 8 and dual 9.",
  (chart, o) => {
    const start = o.rasiStart >= 0 ? o.rasiStart : axisStronger(chart, wrap(chart.bodies.Lagna.sign + 7), 1);
    const dir = oddEvenDirection(chart, start, start, 1);
    return { seq: Array.from({ length: 12 }, (_, i) => wrap(start + dir * i)).map((sign) => [sign, [7, 8, 9][sign % 3]] as [number, number]) };
  },
  (chart, sign) => narayanaAntardasas(chart, sign, 1),
);

const sthira = rasiSystem(
  "sthira",
  "Sthira dasa",
  "An ayur dasa on the rasi chart from the sign occupied by Brahma: forward from an odd sign, backward from an even one; movable signs give 7 years, fixed 8 and dual 9.",
  (chart, o) => {
    const start = o.rasiStart >= 0 ? o.rasiStart : chart.bodies[brahmaRudraMaheswara(chart).brahma].sign;
    const dir = oddEvenDirection(chart, start, start, 1);
    return { seq: Array.from({ length: 12 }, (_, i) => wrap(start + dir * i)).map((sign) => [sign, [7, 8, 9][sign % 3]] as [number, number]) };
  },
  (chart, sign) => narayanaAntardasas(chart, sign, 1),
);

const brahmaDasa = rasiSystem(
  "brahma",
  "Brahma dasa",
  "An ayur dasa on the rasi chart from the sign occupied by Brahma (its 7th when that sign is even), running through the signs in order. Each sign's years are counted to the lord of the 6th from it (odd signs, forward) or of the 8th from it (even signs, backward).",
  (chart, o) => {
    const b = chart.bodies[brahmaRudraMaheswara(chart).brahma].sign;
    const seed = o.rasiStart >= 0 ? o.rasiStart : b % 2 === 1 ? wrap(b + 6) : b;
    const first = Array.from({ length: 12 }, (_, i) => wrap(seed + i)).map((sign) => {
      const odd = sign % 2 === 0;
      const lord = jaiminiLord(chart, sign + (odd ? 5 : 7));
      const at = chart.bodies[lord].sign;
      let years = wrap(odd ? at - sign : sign - at);
      if (at === exaltationSign(chart, lord) && years < 12) years += 1;
      if (at === (exaltationSign(chart, lord) + 6) % 12 && years > 0) years -= 1;
      return [sign, years] as [number, number];
    });
    return { seq: [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])] };
  },
  (chart, sign) => {
    const from = chart.bodies[dasaLord(chart, sign, 1)].sign;
    return Array.from({ length: 12 }, (_, i) => wrap(from + i));
  },
);

const mandooka = rasiSystem(
  "mandooka",
  "Mandooka dasa of D-11",
  "An ayur dasa of the rudramsa (D-11) showing wars and destruction: from the 11th house of D-11, jumping to every second sign (forward from an odd sign, backward from an even one), then the remaining six signs; movable signs give 7 years, fixed 8 and dual 9.",
  (chart) => {
    const seed = wrap(signIn(chart, "Lagna", 11) + 10);
    const dir = oddEvenDirection(chart, seed, seed, 11);
    const order = [0, 2, 4, 6, 8, 10, 1, 3, 5, 7, 9, 11].map((k) => wrap(seed + dir * k));
    return { seq: order.map((sign) => [sign, [7, 8, 9][sign % 3]] as [number, number]) };
  },
  (chart, sign) => narayanaAntardasas(chart, sign, 11),
);

const NAVAMSA_DASA_EVEN = [7, 6, 5, 10, 9, 2, 1, 0, 11, 4, 3, 8];
/** Stronger sign of the axis, with an even sign replaced through the Navamsa dasa table. */
const navamsaDasaStart = (chart: Chart, sign: number): number => {
  const x = axisStronger(chart, sign, 1);
  return x % 2 === 1 ? NAVAMSA_DASA_EVEN[x] : x;
};
const navamsaDasa = rasiSystem(
  "navamsaDasa",
  "Navamsa dasa",
  "An ayur dasa of nine years per sign on the rasi chart, from the stronger of the lagna and the 7th (an even sign is replaced by its counterpart), running through the signs in order.",
  (chart, o) => {
    const seed = o.rasiStart >= 0 ? o.rasiStart : navamsaDasaStart(chart, chart.bodies.Lagna.sign);
    return { seq: Array.from({ length: 12 }, (_, i) => [wrap(seed + i), 9] as [number, number]) };
  },
  (chart, sign) => {
    const from = navamsaDasaStart(chart, sign);
    return Array.from({ length: 12 }, (_, i) => wrap(from + i));
  },
);

/** Seed and direction of K.N. Rao's Mandooka dasa: the lagna (its 7th when even); forward from an odd sign. */
function mandookaRaoSeed(chart: Chart, o: DasaOptions): { seed: number; dir: 1 | -1 } {
  const lagna = chart.bodies.Lagna.sign;
  const seed = o.rasiStart >= 0 ? o.rasiStart : lagna % 2 === 1 ? wrap(lagna + 6) : lagna;
  return { seed, dir: seed % 2 === 0 ? 1 : -1 };
}
const mandookaRao = rasiSystem(
  "mandookaRao",
  "Mandooka dasa (K.N. Rao)",
  "Mandooka dasa as taught by K.N. Rao, on the rasi chart: from the lagna (its 7th when the lagna is even), the quadrants first, then the succedent and the cadent signs. Years are counted inclusively from the sign to its lord; a lord in the 7th gives ten years.",
  (chart, o) => {
    const { seed, dir } = mandookaRaoSeed(chart, o);
    return {
      seq: KENDRA_STEPS.map((k) => wrap(seed + dir * k)).map((sign) => {
        const at = chart.bodies[signLord(sign)].sign;
        const count = wrap(sign % 2 === 0 ? at - sign : sign - at) + 1;
        return [sign, count === 1 ? 12 : count === 7 ? 10 : count] as [number, number];
      }),
    };
  },
  (chart, sign, o) => KENDRA_STEPS.map((k) => wrap(sign + mandookaRaoSeed(chart, o).dir * k)),
);

const varnadaDasa = rasiSystem(
  "varnada",
  "Varnada dasa",
  "An ayur dasa on the rasi chart from the stronger of the lagna and the Hora Lagna: forward from an odd sign, backward from an even one. Each sign's years are its distance from the Varnada Lagna; a second cycle gives the balance of twelve years.",
  (chart) => {
    if (!chart.bodies.HL || !chart.bodies.Varnada) return { seq: [] };
    const seed = strongerSign(chart, chart.bodies.Lagna.sign, chart.bodies.HL.sign, 1);
    const dir = seed % 2 === 0 ? 1 : -1;
    const vl = chart.bodies.Varnada.sign;
    const first = Array.from({ length: 12 }, (_, i) => wrap(seed + dir * i)).map((sign) => [sign, wrap(sign - vl)] as [number, number]);
    return { seq: [...first, ...first.map(([sign, y]) => [sign, 12 - y] as [number, number])] };
  },
  (_chart, sign) => Array.from({ length: 12 }, (_, i) => wrap(sign + (sign % 2 === 0 ? 1 : -1) * i)),
);

// ---------------------------------------------------------------- graha dasas

/** Years of each graha in the Vimsottari dasha of 120 years. */
export const VIMSOTTARI_YEARS: Record<Graha, number> = { Sun: 6, Moon: 10, Mars: 7, Mercury: 17, Jupiter: 16, Venus: 20, Saturn: 19, Rahu: 18, Ketu: 7 };
const MOOLA_TRIKONA: Record<Graha, number> = { Sun: 4, Moon: 1, Mars: 0, Mercury: 5, Jupiter: 8, Venus: 6, Saturn: 10, Rahu: 10, Ketu: 7 };

/** Grahas sign by sign: the kendras of the seed, then the succedent and the cadent signs, each group and each sign's occupants strongest first. */
function kendradiPlanets(chart: Chart, seed: number, dir: number, n: number): Graha[] {
  const byKendra = (a: number, b: number) => kendraStronger(chart, a, b, n);
  const signs = [0, 1, 2].flatMap((g) => sortStrongestFirst([0, 3, 6, 9].map((k) => wrap(seed + dir * (k + g))), byKendra));
  return signs.flatMap((sign) => sortStrongestFirst(occupants(chart, sign, n) as Graha[], (a, b) => strongerPlanet(chart, a, b, n)));
}
/** Grahas of the rasi chart in Moola dasa order: by sign (kendras of the seed first, each group strongest first), strongest first within a sign. */
function moolaOrder(chart: Chart, o: DasaOptions): Graha[] {
  const count = (sign: number) => occupants(chart, sign).length;
  const lagna = chart.bodies.Lagna.sign;
  let best = o.moolaSeeds.includes("L") ? count(lagna) + 1 : 0;
  let tied = [lagna];
  for (const [letter, g] of [["M", "Moon"], ["S", "Sun"]] as const) {
    const sign = chart.bodies[g].sign;
    const score = o.moolaSeeds.includes(letter) ? count(sign) : 0;
    if (score > best) {
      best = score;
      tied = [sign];
    } else if (score === best) tied.push(sign);
  }
  const seed = sortStrongestFirst(tied, (a, b) => kendraStronger(chart, a, b, 1))[0];
  return kendradiPlanets(chart, seed, seed % 2 === 0 ? 1 : -1, 1);
}
/** First-cycle years of a planet in Moola dasa: its Vimsottari years less its distance from its moolatrikona sign. */
function moolaYears(chart: Chart, g: Graha, o: DasaOptions): number {
  const full = VIMSOTTARI_YEARS[g];
  const at = chart.bodies[g].sign;
  let d = wrap(MOOLA_TRIKONA[g] - at);
  if (d === 0) {
    if (o.moolaFullInMoolatrikona) return full;
    d = 12;
  } else if (at === exaltationSign(chart, g)) d += 1;
  else if (at === (exaltationSign(chart, g) + 6) % 12) d -= 1;
  return full === d ? full : Math.abs(full - d);
}
const moola: DasaSystem = {
  id: "moola",
  name: "Moola dasa",
  group: "Other",
  note: "A graha dasa showing the root of events, reckoned on the rasi chart from the strongest of the lagna, the Moon and the Sun: planets in its quadrants first, then the succedent and the cadent signs. A planet's first period is its Vimsottari years less its distance from its moolatrikona sign; a second cycle gives the balance.",
  periods(chart, o) {
    const first = moolaOrder(chart, o).map((g) => [g, moolaYears(chart, g, o)] as [string, number]);
    return layout(chart, o, [...first, ...first.map(([g, y]) => [g, VIMSOTTARI_YEARS[g as Graha] - y] as [string, number])], 0);
  },
  sub(chart, parent, o) {
    const order = moolaOrder(chart, o);
    const i = Math.max(0, order.indexOf(parent.lord as Graha));
    return split(parent, [...order.slice(i), ...order.slice(0, i)].map((g) => [g, moolaYears(chart, g, o)] as [string, number]));
  },
};

const OWN_SIGNS: Record<Graha, number[]> = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10], Rahu: [10], Ketu: [7] };
/** Years of a planet counted from its sign to a sign it owns (the farther one), forward from an odd-footed sign and backward otherwise. */
function ownSignYears(chart: Chart, g: Graha, n: number): number {
  const at = signIn(chart, g, n);
  const forward = Math.floor(at / 3) % 2 === 0;
  return Math.max(
    ...OWN_SIGNS[g].map((own) => {
      let years = wrap(forward ? own - at : at - own) || 12;
      if (at === exaltationSign(chart, g) && years < 12) years += 1;
      if (at === (exaltationSign(chart, g) + 6) % 12 && years > 0) years -= 1;
      return years;
    }),
  );
}
function akKendradiGrahaSeq(chart: Chart, o: DasaOptions): [string, number][] {
  const n = o.varga;
  const seed = signIn(chart, atmakaraka(chart), n);
  const order = kendradiPlanets(chart, seed, oddEvenDirection(chart, seed, seed, n), n).filter((g) => g !== "Ketu");
  return order.map((g) => [g, ownSignYears(chart, g, n)] as [string, number]);
}
const akKendradiGraha: DasaSystem = {
  id: "akKendradiGraha",
  name: "AK kendradi graha dasa",
  group: "Other",
  note: "A graha dasa showing the experiences of the soul: the eight planets (Ketu excluded) taken from the quadrants of the Atmakaraka, then the succedent and the cadent signs. A planet's years are counted from its sign to the sign it owns.",
  periods: (chart, o) => layout(chart, o, akKendradiGrahaSeq(chart, o), 0),
  // Sub-periods run through the same eight planets from the first, whatever the dasa lord.
  sub: (chart, parent, o) => split(parent, akKendradiGrahaSeq(chart, o)),
};

/** Chara karakas in rank order with the years each gives in Karaka dasa: the signs from the lagna to the karaka. */
function karakaDasaParts(chart: Chart): { label: string; years: number }[] {
  const lagna = chart.bodies.Lagna.sign;
  return charaKarakas(chart).map((k) => ({ label: `${k.abbr} ${k.graha}`, years: wrap(chart.bodies[k.graha].sign - lagna) || 12 }));
}
const karakaDasa: DasaSystem = {
  id: "karaka",
  name: "Karaka dasa",
  group: "Other",
  note: "Shows the effects of the chara karakas, on the rasi chart: the karakas in order from the Atmakaraka, each for as many years as its sign is from the lagna; a second cycle gives each the balance of twelve years. Sub-periods start with the karaka after the dasa karaka.",
  periods(chart, o) {
    const parts = karakaDasaParts(chart);
    const out: Period[] = [];
    let t = 0;
    for (let pass = 0; t < 120 && pass < 40; pass++) {
      for (const k of parts) {
        const years = pass % 2 === 0 ? k.years : 12 - k.years;
        if (years > 0) out.push({ lord: k.label, start: addYears(chart, t, o), end: addYears(chart, t + years, o), level: 1, path: [k.label], cycle: pass % 2 });
        t += years;
      }
    }
    return out;
  },
  sub(chart, parent) {
    const parts = karakaDasaParts(chart);
    const i = parts.findIndex((k) => k.label === parent.lord);
    const order = [...parts.slice(i + 1), ...parts.slice(0, i + 1)];
    return split(parent, order.map((k) => [k.label, parent.cycle === 1 ? 12 - k.years : k.years] as [string, number]));
  },
};

const VIMSOTTARI_ORDER: Graha[] = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];
/** Grahas in Tara dasa order: by sign from the lagna, quadrants first; in Parasara's form the Vimsottari order from the strongest planet in a quadrant. */
function taraOrder(chart: Chart, o: DasaOptions): Graha[] {
  const lagna = chart.bodies.Lagna.sign;
  if (o.taraParasara) {
    const kendras = sortStrongestFirst([0, 3, 6, 9].map((k) => wrap(lagna + k)), (a, b) => kendraStronger(chart, a, b, 1));
    const inKendras = kendras.flatMap((sign) => sortStrongestFirst(occupants(chart, sign) as Graha[], (a, b) => strongerPlanet(chart, a, b, 1)));
    // With the quadrants empty the dasa is plain Vimsottari, from the lord of the Moon's star.
    const from = VIMSOTTARI_ORDER.indexOf(inKendras[0] ?? VIMSOTTARI_ORDER[chart.bodies.Moon.nakshatra % 9]);
    return VIMSOTTARI_ORDER.map((_, i) => VIMSOTTARI_ORDER[(from + i) % 9]);
  }
  if (!o.taraDirectionFromStar) return kendradiPlanets(chart, lagna, oddEvenDirection(chart, lagna, lagna, 1), 1);
  const kendra = sortStrongestFirst([0, 3, 6, 9].map((k) => wrap(lagna + k)), (a, b) => kendraStronger(chart, a, b, 1))[0];
  const first = sortStrongestFirst(occupants(chart, kendra) as Graha[], (a, b) => strongerPlanet(chart, a, b, 1))[0] ?? "Moon";
  return kendradiPlanets(chart, lagna, Math.floor(chart.bodies[first].nakshatra / 3) % 2 === 0 ? 1 : -1, 1);
}
const tara: DasaSystem = {
  id: "tara",
  name: "Tara dasa",
  group: "Other",
  note: "A graha dasa with the Vimsottari years, on the rasi chart: the planets are taken sign by sign from the lagna, quadrants first, then the succedent and the cadent signs. The first period is shortened by the part of the Moon's star already covered. In Parasara's form the strongest planet in a quadrant from the lagna begins and the others follow in the Vimsottari order, with the balance of the Moon's star.",
  periods(chart, o) {
    const seq = taraOrder(chart, o).map((g) => [g, VIMSOTTARI_YEARS[g]] as [string, number]);
    if (!o.taraUseSesham && !o.taraParasara) return layout(chart, o, seq, 0);
    // The balance is that of the Moon's star. (The reference program takes the lagna's star when the Moon shares the lagna's sign, a slip in its choice of seed.)
    const body = chart.bodies.Moon;
    let remaining = 1 - (body.lon - body.nakshatra * NAK_SPAN) / NAK_SPAN;
    if (!o.taraParasara && o.taraReverseSesham && Math.floor(body.nakshatra / 3) % 2 === 1) remaining = 1 - remaining;
    return layout(chart, o, seq, (1 - remaining) * seq[0][1]);
  },
  sub(chart, parent, o) {
    const order = taraOrder(chart, o);
    const i = Math.max(0, order.indexOf(parent.lord as Graha));
    return split(parent, [...order.slice(i), ...order.slice(0, i)].map((g) => [g, VIMSOTTARI_YEARS[g]] as [string, number]));
  },
};

/** Ghatis from sunrise and from sunset to the chart's moment, and the lengths of the day and the night in ghatis. */
function dayParts(chart: Chart): { t: number; t2: number; day: number; night: number } | null {
  const p = chart.panchanga;
  if (p.sunrise === null || p.sunset === null || p.nextSunrise === null) return null;
  return { t: (chart.jd - p.sunrise) * 60, t2: (chart.jd - p.sunset) * 60, day: (p.sunset - p.sunrise) * 60, night: (p.nextSunrise - p.sunset) * 60 };
}

/** Day (0), night (1) or twilight (2): the twilights are a sixth of the day or night on either side of sunrise and sunset. */
function chakraMode(chart: Chart): 0 | 1 | 2 | null {
  const d = dayParts(chart);
  if (!d) return null;
  if (d.t < d.day / 6) return 2;
  if (d.t < (d.day * 5) / 6) return 0;
  return d.t >= d.day + d.night / 6 && d.t2 < (d.night * 5) / 6 ? 1 : 2;
}
const chakra = rasiSystem(
  "chakra",
  "Chakra dasa",
  "Ten years per sign on the rasi chart, through the signs in order: from the sign holding the lagna lord for a birth in the day, from the lagna for a birth at night, and from the 2nd house for a birth in twilight (a sixth of the day or night on either side of sunrise and sunset).",
  (chart) => {
    const mode = chakraMode(chart);
    if (mode === null) return { seq: [] };
    const lagna = chart.bodies.Lagna.sign;
    const seed = mode === 0 ? chart.bodies[signLord(lagna)].sign : mode === 1 ? lagna : wrap(lagna + 1);
    return { seq: Array.from({ length: 12 }, (_, i) => [wrap(seed + i), 10] as [number, number]) };
  },
  (chart, sign) => {
    const mode = chakraMode(chart);
    const from = mode === 0 ? chart.bodies[signLord(sign)].sign : mode === 1 ? sign : wrap(sign + 1);
    return Array.from({ length: 12 }, (_, i) => wrap(from + i));
  },
);

/** The whole Kaala dasa sequence: nine planets with k times the unit, then nine with k times the balance of the unit. */
function kaalaSeq(chart: Chart): [string, number][] {
  const d = dayParts(chart);
  if (!d) return [];
  const whole = d.day + d.night;
  let unit: number;
  if (d.t < d.day / 6) unit = (whole * (d.night / 6 + d.t)) / 225;
  else if (d.t < (d.day * 5) / 6) unit = (d.day * (d.t - d.day / 6)) / 225;
  else if (d.t < d.day + d.night / 6) unit = (whole * (d.t - (d.day * 5) / 6)) / 225;
  else if (d.t2 < (d.night * 5) / 6) unit = (d.night * (d.t2 - d.night / 6)) / 225;
  else unit = (whole * (d.t2 - (d.night * 5) / 6)) / 225;
  return [...GRAHAS.map((g, i) => [g, (i + 1) * unit] as [string, number]), ...GRAHAS.map((g, i) => [g, (i + 1) * (8 / 3 - unit)] as [string, number])];
}
const kaala: DasaSystem = {
  id: "kaala",
  name: "Kaala dasa",
  group: "Other",
  note: "Based on the time of birth within the day, the night or the twilights. The time elapsed in that part gives a unit of up to 2 years 8 months; the Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu and Ketu rule 1 to 9 units in turn, then the balance in a second cycle. Every period is divided in the proportions of the whole sequence.",
  periods: (chart, o) => layout(chart, o, kaalaSeq(chart), 0),
  sub: (chart, parent) => split(parent, kaalaSeq(chart)),
};

/** The twelve entries of Buddhi Gati dasa: the grahas by house from the 4th onward (highest degrees first), with the first three repeated. */
function buddhiGatiEntries(chart: Chart, n: number): Graha[] {
  const lagna = signIn(chart, "Lagna", n);
  const key = (g: Graha) => (12 - ((wrap(signIn(chart, g, n) - lagna) + 9) % 12)) * 100 + chart.bodies[g].deg;
  const sorted = [...GRAHAS].sort((a, b) => key(b) - key(a));
  return [...sorted, ...sorted.slice(0, 3)];
}
const buddhiGati: DasaSystem = {
  id: "buddhiGati",
  name: "Buddhi gati dasa",
  group: "Other",
  note: "A dasa described in the Agni Purana, showing the direction of the intellect. The planets are taken by house from the 4th onward (within a house, the most advanced first), and the first three come again at the end; the entry in the i-th place rules as many years as that place is from the planet's house. A second cycle gives the balance of twelve years.",
  periods(chart, o) {
    const lagna = signIn(chart, "Lagna", o.varga);
    const first = buddhiGatiEntries(chart, o.varga).map((g, i) => wrap(i - (signIn(chart, g, o.varga) - lagna)) || 12);
    const entries = buddhiGatiEntries(chart, o.varga);
    const out: Period[] = [];
    let t = 0;
    for (let k = 0; t < 120 && k < 600; k++) {
      const place = k % 12;
      const years = Math.floor(k / 12) % 2 === 0 ? first[place] : 12 - first[place];
      if (years > 0) out.push({ lord: entries[place], start: addYears(chart, t, o), end: addYears(chart, t + years, o), level: 1, path: [entries[place]], index: place });
      t += years;
    }
    return out;
  },
  // Sub-periods run through the twelve entries from the period's own place. (The reference program keeps one list per planet, so a planet that comes twice always starts from its second place.)
  sub(chart, parent, o) {
    const entries = buddhiGatiEntries(chart, o.varga);
    const from = parent.index ?? Math.max(0, entries.indexOf(parent.lord as Graha));
    const span = (parent.end - parent.start) / 12;
    return Array.from({ length: 12 }, (_, j) => ({ lord: entries[(from + j) % 12], start: parent.start + span * j, end: parent.start + span * (j + 1), level: parent.level + 1, path: [...parent.path, entries[(from + j) % 12]], index: (from + j) % 12 }));
  },
};

const sudarsana: DasaSystem = {
  id: "sudarsana",
  name: "Sudarsana chakra dasa",
  group: "Other",
  note: "Each house from the lagna rules one year in turn; the twelve antardasas are months, starting from the sign occupied by the lord of the dasa sign (or from the dasa sign itself).",
  periods(chart, o) {
    const lagna = signIn(chart, "Lagna", o.varga);
    return layout(chart, o, Array.from({ length: 12 }, (_, i) => [abbr(lagna + i), 1] as [string, number]), 0);
  },
  sub(chart, parent, o) {
    const sign = signOfAbbr(parent.lord);
    const from = o.sudarsanaFromLord ? signIn(chart, signLord(sign), o.varga) : sign;
    return split(parent, Array.from({ length: 12 }, (_, i) => [abbr(from + i), 1] as [string, number]));
  },
};

const NAISARGIKA_SEQ: [string, number][] = [["Moon", 1], ["Mars", 2], ["Mercury", 9], ["Venus", 20], ["Jupiter", 18], ["Sun", 20], ["Saturn", 50], ["Lagna", 12]];
/** Sub-period lords of a Naisargika dasa with their shares: the seven planets by their house from the dasa lord. */
function naisargikaParts(chart: Chart, lord: string, o: DasaOptions): [string, number][] {
  const at = chart.bodies[lord].sign;
  const out: [string, number][] = [];
  for (const g of kendradiPlanets(chart, at, 1, 1)) {
    if (g === "Rahu" || g === "Ketu") continue;
    const d = wrap(chart.bodies[g].sign - at);
    let share: number | null;
    if (d === 0) share = g !== lord ? 0.5 : o.naisargikaNoLordSub ? null : 1;
    else if (d === 3 || d === 7) share = 1 / 4;
    else if (d === 4 || d === 8) share = 1 / 3;
    else if (d === 6) share = 1 / 7;
    else if (d === 2 || d === 9) share = o.naisargikaNo3rd10th ? null : 1;
    else share = o.naisargikaNoOthers ? null : 1;
    if (share !== null) out.push([g, share]);
  }
  return out;
}
const naisargika: DasaSystem = {
  id: "naisargika",
  name: "Naisargika dasa",
  group: "Other",
  note: "The natural periods of life, the same for everyone: Moon 1, Mars 2, Mercury 9, Venus 20, Jupiter 18, Sun 20, Saturn 50 and the lagna 12 years. Sub-periods go to the planets by their house from the dasa lord: half a share in the same sign, a third in trines, a quarter in the 4th and 8th, a seventh in the 7th, a full share elsewhere.",
  periods: (chart, o) => layout(chart, o, NAISARGIKA_SEQ, 0, 132),
  sub: (chart, parent, o) => split(parent, naisargikaParts(chart, parent.lord, o)),
};

// Vishkambha answers to Pushya: the yoga's lord is the Vimsottari lord of the star seven places on.
const yogaVimsottari: DasaSystem = { ...nakSystem(NAK_DASAS[0], (chart) => norm360(chart.bodies.Sun.lon + chart.bodies.Moon.lon + 7 * NAK_SPAN)), id: "yogaVimsottari", name: "Yoga Vimsottari dasa", group: "Other", note: "Vimsottari reckoned from the yoga (Sun plus Moon) instead of the Moon's nakshatra, with Vishkambha given to Saturn; useful in Yoga Pravesha charts." };

/** A dasa that runs through a fixed cycle of lords from a starting lord, shortened by the part of the starting element already elapsed. */
function cyclicSystem(id: string, name: string, note: string, lords: [string, number][], start: (chart: Chart) => { lord: string; elapsed: number }, subFromNext = false): DasaSystem {
  const rotate = (from: string, skip = 0) => {
    const i = Math.max(0, lords.findIndex(([l]) => l === from)) + skip;
    return [...lords.slice(i), ...lords.slice(0, i)];
  };
  return {
    id,
    name,
    group: "Other",
    note,
    periods(chart, o) {
      const { lord, elapsed } = start(chart);
      const seq = rotate(lord);
      return layout(chart, o, seq, elapsed * seq[0][1]);
    },
    sub: (_chart, parent) => split(parent, rotate(parent.lord, subFromNext ? 1 : 0)),
  };
}

const TITHI_LORDS: Graha[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Rahu"];
const tithiStart = (chart: Chart) => ({ lord: TITHI_LORDS[chart.panchanga.tithi], elapsed: chart.panchanga.tithiElapsed });
const tithiAshtottari = cyclicSystem(
  "tithiAshtottari",
  "Tithi Ashtottari dasa",
  "Ashtottari dasa (108 years) started by the lord of the running tithi instead of the birth star; useful especially in Tithi Pravesha charts. Sub-periods begin with the lord after the dasa lord.",
  [["Venus", 21], ["Sun", 6], ["Moon", 15], ["Mars", 8], ["Mercury", 17], ["Saturn", 10], ["Jupiter", 19], ["Rahu", 12]],
  tithiStart,
  true,
);
const YOGINI_BY_GRAHA: [Graha, string, number][] = [["Mars", "Bhramari (Mars)", 4], ["Mercury", "Bhadrika (Mercury)", 5], ["Saturn", "Ulka (Saturn)", 6], ["Venus", "Siddha (Venus)", 7], ["Rahu", "Sankata (Rahu)", 8], ["Moon", "Mangala (Moon)", 1], ["Sun", "Pingala (Sun)", 2], ["Jupiter", "Dhanya (Jupiter)", 3]];
const tithiYogini = cyclicSystem(
  "tithiYogini",
  "Tithi Yogini dasa",
  "Yogini dasa (36 years) started by the lord of the running tithi instead of the birth star.",
  YOGINI_BY_GRAHA.map(([, label, years]) => [label, years] as [string, number]),
  (chart) => ({ lord: YOGINI_BY_GRAHA.find(([g]) => g === TITHI_LORDS[chart.panchanga.tithi])![1], elapsed: chart.panchanga.tithiElapsed }),
);
/** Lord of the running karana: the seven movable karanas go to the Sun..Saturn; the fixed ones to the lords of the lagna, the 4th, the 7th and the 10th. */
function karanaLord(chart: Chart): Graha {
  const k = chart.panchanga.karana;
  const lagna = chart.bodies.Lagna.sign;
  if (k === 0) return signLord(wrap(lagna + 9));
  if (k >= 57) return signLord(wrap(lagna + (k - 57) * 3));
  return GRAHAS[(k - 1) % 7];
}
const karanaChaturaseeti = cyclicSystem(
  "karanaChaturaseeti",
  "Karana Chaturaseeti sama dasa",
  "Chaturaseeti sama dasa (84 years, twelve per planet) started by the lord of the running karana; useful especially in Tithi Pravesha charts.",
  GRAHAS.slice(0, 7).map((g) => [g, 12] as [string, number]),
  (chart) => ({ lord: karanaLord(chart), elapsed: ((chart.panchanga.tithiElapsed * 2) % 1 + 1) % 1 }),
);

/** The lagna and the seven planets in order of degrees in their signs, each with the degrees it adds to the one before, scaled to 120 years. */
function patyayiniSeq(chart: Chart): [string, number][] {
  const rows = ["Lagna", ...GRAHAS.slice(0, 7)].map((id) => ({ id, deg: chart.bodies[id].deg })).sort((a, b) => a.deg - b.deg);
  const total = rows[rows.length - 1].deg;
  return rows.map((r, i) => [r.id, ((r.deg - (i ? rows[i - 1].deg : 0)) * 120) / total] as [string, number]);
}
const patyayini: DasaSystem = {
  id: "patyayini",
  name: "Patyayini dasa",
  group: "Other",
  note: "The Tajaka dasa of the lagna and the seven planets in order of the degrees they hold in their signs, each ruling in proportion to the degrees it adds to the one before; here spread over 120 years (in an annual chart it is compressed into the year).",
  periods: (chart, o) => layout(chart, o, patyayiniSeq(chart), 0),
  sub(chart, parent) {
    const seq = patyayiniSeq(chart);
    const i = Math.max(0, seq.findIndex(([l]) => l === parent.lord));
    return split(parent, [...seq.slice(i), ...seq.slice(0, i)]);
  },
};

const vimsottariBase = nakSystem(NAK_DASAS[0]);
const rasiBhuktaVimsottari: DasaSystem = {
  id: "rasiBhuktaVimsottari",
  name: "Rasi Bhukta Vimsottari dasa",
  group: "Other",
  note: "Vimsottari mahadasas whose antardasas are the twelve signs in equal parts, starting from the sign the dasa lord occupies. The division stops at the antardasa.",
  periods: (chart, o) => vimsottariBase.periods(chart, { ...o, tribhagi: false }),
  sub(chart, parent, o) {
    if (parent.level !== 1 || !chart.bodies[parent.lord]) return [];
    const from = signIn(chart, parent.lord, o.varga);
    return split(parent, Array.from({ length: 12 }, (_, i) => [abbr(from + i), 1] as [string, number]));
  },
};

// ---------------------------------------------------------------- Kalachakra dasa

const KC_YEARS = [7, 16, 9, 21, 5, 9, 16, 7, 10, 4, 4, 10];
/** The nine signs of each star quarter: rows 0..11 for the savya stars (Aswini, Bharani, Krittika), rows 12..23 for the apasavya stars (Rohini, Mrigasira, Ardra). */
const KC_SAVYA = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8], [9, 10, 11, 7, 6, 5, 3, 4, 2], [1, 0, 11, 10, 9, 8, 0, 1, 2], [3, 4, 5, 6, 7, 8, 9, 10, 11],
  [7, 6, 5, 3, 4, 2, 1, 0, 11], [10, 9, 8, 0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11, 7, 6, 5], [3, 4, 2, 1, 0, 11, 10, 9, 8],
];
const KC_APASAVYA = [
  [8, 9, 10, 11, 0, 1, 2, 4, 3], [5, 6, 7, 11, 10, 9, 8, 7, 6], [5, 4, 3, 2, 1, 0, 8, 9, 10], [11, 0, 1, 2, 4, 3, 5, 6, 7],
  [11, 10, 9, 8, 7, 6, 5, 4, 3], [2, 1, 0, 8, 9, 10, 11, 0, 1], [2, 4, 3, 5, 6, 7, 11, 10, 9], [8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const KC_TABLE = [...KC_SAVYA, ...KC_SAVYA.slice(0, 4), ...KC_APASAVYA, ...KC_APASAVYA.slice(4)].flat();
/** Row of the table that belongs to quarter number `p` (0..107 through the zodiac). */
function kcRow(p: number, o: DasaOptions): number {
  const row = p % 24;
  return o.kalachakraRohini4Leo ? row : row === 15 ? 16 : row === 16 ? 15 : row;
}
/** Keeps a table position inside the half (savya 0..107, apasavya 108..215) that `base` lies in. */
const kcWrap = (pos: number, base: number): number => {
  const low = base < 108 ? 0 : 108;
  return low + ((((pos - low) % 108) + 108) % 108);
};
/** Table positions of the nine sub-periods of the period at `pos`. */
function kcSubPositions(pos: number, o: DasaOptions): number[] {
  const m = o.kalachakraMethod;
  // Within the period's own cycle of nine, starting from the period's sign.
  if (m === "santhanam" || m === "raman") return Array.from({ length: 9 }, (_, j) => 9 * Math.floor(pos / 9) + ((pos % 9) + j) % 9);
  // Straight on through the table from the period's sign.
  if (m === "continuous" || m === "continuousSubs") return Array.from({ length: 9 }, (_, j) => kcWrap(pos + j, pos));
  // The cycle of the quarter that `pos` stands for, backward in the apasavya half.
  if (pos < 108) return Array.from({ length: 9 }, (_, j) => 9 * kcRow(pos, o) + j);
  const mirror = pos < 180 ? 179 - pos : 287 - pos;
  return Array.from({ length: 9 }, (_, k) => 9 * kcRow(mirror, o) + 8 - k);
}
const kcYears = (pos: number) => KC_YEARS[KC_TABLE[pos]];
/** The nine mahadasa positions in the table and the years of the first one that lie before the chart's moment. */
function kcStart(chart: Chart, o: DasaOptions): { quarter: number; positions: number[]; elapsed: number } {
  const x = norm360(seedLongitude(chart, o.seed)) * 0.3;
  const quarter = Math.floor(x) % 108;
  const covered = x - Math.floor(x);
  const start = 9 * kcRow(quarter, o);
  const m = o.kalachakraMethod;
  const nine = (at: (i: number) => number) => Array.from({ length: 9 }, (_, i) => at(i));
  if (m === "progression") return { quarter, positions: nine((i) => (quarter + i) % 108), elapsed: covered * kcYears(quarter) };
  if (m === "raman" || m === "continuousSubs" || m === "cycle") return { quarter, positions: nine((i) => start + i), elapsed: covered * kcYears(start) };
  if (m === "singh") {
    let rest = covered * nine((i) => kcYears(start + i)).reduce((t, y) => t + y, 0);
    let k = 0;
    while (k < 8 && rest >= kcYears(start + k)) rest -= kcYears(start + k++);
    return { quarter, positions: nine((i) => start + ((k + i) % 9)), elapsed: rest };
  }
  // The part of the quarter covered is taken off the quarter's whole cycle; the periods then run straight on into the next cycle.
  // (The reference program adds up the span from the wrong rows of the table for apasavya quarters; the cycle's own span is used here.)
  let rest = covered * nine((i) => kcYears(start + i)).reduce((t, y) => t + y, 0);
  let k = 0;
  while (k < 8 && rest >= kcYears(start + k)) rest -= kcYears(start + k++);
  return { quarter, positions: nine((i) => kcWrap(start + k + i, start)), elapsed: rest };
}
/** Deha and jeeva signs of the Kalachakra cycle the seed falls in, and the span (paramayush) of the nine periods listed. */
export function kalachakraSummary(chart: Chart, o: DasaOptions): { savya: boolean; deha: number; jeeva: number; paramayush: number } {
  const { quarter, positions } = kcStart(chart, o);
  const row = kcRow(quarter, o);
  const signs = KC_TABLE.slice(9 * row, 9 * row + 9);
  const savya = row < 12;
  return { savya, deha: signs[savya ? 0 : 8], jeeva: signs[savya ? 8 : 0], paramayush: positions.reduce((t, pos) => t + kcYears(pos), 0) };
}
const kalachakra: DasaSystem = {
  id: "kalachakra",
  name: "Kalachakra dasa",
  group: "Nakshatra",
  note: "The dasa of the wheel of time. Each quarter of a star has its own cycle of nine signs (forward for savya stars, backward for apasavya ones), each sign ruling a fixed number of years. The schools differ on how the part of the quarter already covered is taken off (from the first period alone, or from the whole cycle) and on how the periods and sub-periods follow one another; the method setting chooses among seven of them.",
  periods(chart, o) {
    const { positions, elapsed } = kcStart(chart, o);
    const out: Period[] = [];
    let t = -elapsed;
    for (let i = 0; t < 120 && i < 200; i++) {
      const pos = positions[i % 9];
      const lord = abbr(KC_TABLE[pos]);
      out.push({ lord, start: addYears(chart, t, o), end: addYears(chart, t + kcYears(pos), o), level: 1, path: [lord], index: pos });
      t += kcYears(pos);
    }
    return out;
  },
  sub(_chart, parent, o) {
    if (parent.index === undefined) return [];
    const positions = kcSubPositions(parent.index, o);
    const total = positions.reduce((t, pos) => t + kcYears(pos), 0);
    let acc = 0;
    return positions.map((pos) => {
      const lord = abbr(KC_TABLE[pos]);
      const start = parent.start + ((parent.end - parent.start) * acc) / total;
      acc += kcYears(pos);
      return { lord, start, end: parent.start + ((parent.end - parent.start) * acc) / total, level: parent.level + 1, path: [...parent.path, lord], index: pos };
    });
  },
};

const saptarshi: DasaSystem = {
  id: "saptarshi",
  name: "Saptarshi nakshatra dasa",
  group: "Other",
  note: "The stars themselves rule ten years each, starting from the star of the lagna (or another chosen point) and moving backward through the stars. Each period divides into ten equal parts: its own star and the stars before it.",
  periods(chart, o) {
    const star = nakIndex(seedLongitude(chart, o.saptarshiSeed));
    return layout(chart, o, Array.from({ length: 27 }, (_, i) => [NAKSHATRAS[(star - i + 27) % 27], 10] as [string, number]), 0);
  },
  sub(_chart, parent) {
    const star = NAKSHATRAS.indexOf(parent.lord as (typeof NAKSHATRAS)[number]);
    return split(parent, Array.from({ length: 10 }, (_, j) => [NAKSHATRAS[(star - j + 27) % 27], 1] as [string, number]));
  },
};

export const DASA_SYSTEMS: DasaSystem[] = [...NAK_DASAS.map((d) => nakSystem(d)), kalachakra, saptarshi, narayana, lagnamsaka, padanaathaamsa, lagnaKendradi, akKendradi, trikona, yogardha, paryaya, chara, charaParasara, charaRangacharya, sudasa, drig, shoola, niryanaShoola, sthira, brahmaDasa, mandooka, mandookaRao, navamsaDasa, varnadaDasa, chakra, moola, tara, akKendradiGraha, karakaDasa, kaala, buddhiGati, sudarsana, naisargika, yogaVimsottari, tithiAshtottari, tithiYogini, karanaChaturaseeti, patyayini, rasiBhuktaVimsottari].map(measuredBySun);
export const dasaSystem = (id: string): DasaSystem => DASA_SYSTEMS.find((d) => d.id === id) ?? DASA_SYSTEMS[0];

/** Periods running at `jd`, from the mahadasa down to `levels` levels. */
export function runningPeriods(chart: Chart, system: DasaSystem, o: DasaOptions, jd: number, levels = 5): Period[] {
  const out: Period[] = [];
  let list = system.periods(chart, o);
  for (let level = 1; level <= levels; level++) {
    const p = list.find((x) => jd >= x.start && jd < x.end);
    if (!p) break;
    out.push(p);
    list = system.sub(chart, p, o);
  }
  return out;
}

export const LEVEL_NAMES = ["Mahadasa", "Antardasa", "Pratyantardasa", "Sookshma-antardasa", "Prana-antardasa", "Deha-antardasa"];
