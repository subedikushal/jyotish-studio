/**
 * Derived chart factors: dignities, relationships, aspects, argala, arudha padas, chara karakas,
 * sahamas, taras, combustion, planetary war, avasthas and assorted sensitive degrees.
 * All functions read a Chart and a varga number (1 = rasi).
 */
import { diff180, norm360 } from "./astro.js";
import { Dignity, EXALTATION, GRAHAS, Graha, MOOLATRIKONA, SEVEN, STAR28_LORDS, STAR28_NAMES, compoundRelation, degInSign, houseFrom, isOdd, mobility, naturalRelation, ownSigns, relationDignity, signAt, signLord, signOf, star28Of, temporaryRelation } from "./base.js";
import { Chart, houseOf, lonIn, occupants, signIn, varnadaSign } from "./chart.js";
import { DREKKANA_VARIANTS, varga } from "./vargas.js";

// ---------------------------------------------------------------- dignity and relationships

export function exaltationSign(chart: Chart, g: Graha): number {
  if (chart.opts.nodesExaltedTaurusScorpio) {
    if (g === "Rahu") return 1;
    if (g === "Ketu") return 7;
  }
  return EXALTATION[g].sign;
}

/** Dignity of a graha in D-n. Friendship is the compound relationship with the sign lord in that varga. */
export function dignity(chart: Chart, g: Graha, n = 1): Dignity {
  const sign = signIn(chart, g, n);
  const deg = degInSign(lonIn(chart, g, n));
  const ex = exaltationSign(chart, g);
  if (sign === ex) return "exalted";
  if (sign === (ex + 6) % 12) return "debilitated";
  const mt = MOOLATRIKONA[g];
  if (mt && mt.sign === sign && (n !== 1 || (deg >= mt.from && deg < mt.to))) return "moolatrikona";
  if (ownSigns(g).includes(sign)) return "own";
  const lord = signLord(sign);
  return relationDignity(compoundRelation(g, lord, sign, signIn(chart, lord, n)));
}

export interface RelationRow {
  graha: Graha;
  natural: number;
  temporary: number;
  compound: number;
}
/** Relationships of `g` towards the other six planets in D-n. */
export function relationships(chart: Chart, g: Graha, n = 1): RelationRow[] {
  return SEVEN.filter((o) => o !== g).map((o) => {
    const natural = naturalRelation(g, o);
    const temporary = temporaryRelation(signIn(chart, g, n), signIn(chart, o, n));
    return { graha: o, natural, temporary, compound: natural + temporary };
  });
}

// ---------------------------------------------------------------- aspects

const FULL_ASPECTS: Record<Graha, number[]> = { Sun: [7], Moon: [7], Mars: [4, 7, 8], Mercury: [7], Jupiter: [5, 7, 9], Venus: [7], Saturn: [3, 7, 10], Rahu: [5, 7, 9], Ketu: [5, 7, 9] };
/** Signs receiving the full graha drishti of `g` in D-n. */
export const grahaDrishtiSigns = (chart: Chart, g: Graha, n = 1): number[] => FULL_ASPECTS[g].map((h) => signAt(signIn(chart, g, n), h));
/** Whether `g` casts a full graha drishti on `sign`. */
export const aspectsSign = (chart: Chart, g: Graha, sign: number, n = 1): boolean => FULL_ASPECTS[g].includes(houseFrom(signIn(chart, g, n), sign));
/** Signs aspected by `sign` through rasi drishti. */
export function rasiDrishti(sign: number): number[] {
  const m = mobility(sign);
  if (m === "dual") return [3, 6, 9].map((d) => (sign + d) % 12);
  // Movable signs aspect the fixed signs except the adjacent one, and the other way round.
  const adjacent = m === "movable" ? (sign + 1) % 12 : (sign + 11) % 12;
  return Array.from({ length: 12 }, (_, s) => s).filter((s) => mobility(s) === (m === "movable" ? "fixed" : "movable") && s !== adjacent);
}
/** Grahas aspecting `sign` by rasi drishti (occupants of the signs that aspect it). */
export const rasiDrishtiOn = (chart: Chart, sign: number, n = 1): Graha[] => GRAHAS.filter((g) => rasiDrishti(signIn(chart, g, n)).includes(sign));

/**
 * Sphuta drishti: the strength in virupas (0..60) of the aspect of `from` on a point, by the arc from
 * the planet forward to the point. The general curve rises to 15 at 60°, 45 at 90°, falls to 0 at
 * 150°, is full at 180° and fades to 0 at 300°. In the ranges of their special aspects Mars (4th and
 * 8th), Jupiter (5th and 9th) and Saturn (3rd and 10th) follow their own curves instead, which join
 * the general curve at both ends.
 */
export function drishtiValue(from: Graha, fromLon: number, toLon: number): number {
  const d = norm360(toLon - fromLon);
  let v = 0;
  if (d >= 30 && d < 60) v = (d - 30) / 2;
  else if (d >= 60 && d < 90) v = d - 60 + 15;
  else if (d >= 90 && d < 120) v = (120 - d) / 2 + 30;
  else if (d >= 120 && d < 150) v = 150 - d;
  else if (d >= 150 && d < 180) v = (d - 150) * 2;
  else if (d >= 180 && d < 300) v = (300 - d) / 2;
  if (from === "Mars") {
    if (d >= 60 && d < 90) v = (d - 60) * 1.5 + 15;
    else if (d >= 90 && d < 120) v = 60 - (d - 90);
    else if (d >= 180 && d < 210) v = 60;
    else if (d >= 210 && d < 240) v = 60 - (d - 210);
  } else if (from === "Jupiter") {
    if (d >= 90 && d < 120) v = (d - 90) / 2 + 45;
    else if (d >= 120 && d < 150) v = 60 - (d - 120) * 2;
    else if (d >= 210 && d < 240) v = (d - 210) / 2 + 45;
    else if (d >= 240 && d < 270) v = 60 - (d - 240) * 1.5;
  } else if (from === "Saturn") {
    if (d >= 30 && d < 60) v = (d - 30) * 2;
    else if (d >= 60 && d < 90) v = 60 - (d - 60) / 2;
    else if (d >= 240 && d < 270) v = d - 240 + 30;
    else if (d >= 270 && d < 300) v = (300 - d) * 2;
  }
  return Math.min(60, v);
}

/** Aspect table: virupas of aspect of each of the seven planets (rows) on each graha and the lagna (columns). */
export function aspectTable(chart: Chart, n = 1): { from: Graha; values: Record<string, number> }[] {
  const targets = ["Lagna", ...GRAHAS];
  return SEVEN.map((from) => ({ from, values: Object.fromEntries(targets.filter((t) => t !== from).map((t) => [t, drishtiValue(from, lonIn(chart, from, n), lonIn(chart, t, n))])) }));
}

export interface Argala {
  /** House from the reference sign that intervenes (2, 4, 11 or 5). */
  house: number;
  planets: Graha[];
  obstructing: Graha[];
  /** True when the argala stands (more or stronger planets than the obstruction). */
  effective: boolean;
}
/** Argala and virodha argala on `sign` in D-n. */
export function argalas(chart: Chart, sign: number, n = 1): Argala[] {
  const pairs: [number, number][] = [[2, 12], [4, 10], [11, 3], [5, 9]];
  return pairs.map(([a, o]) => {
    const planets = occupants(chart, signAt(sign, a), n) as Graha[];
    const obstructing = occupants(chart, signAt(sign, o), n) as Graha[];
    return { house: a, planets, obstructing, effective: planets.length > 0 && planets.length >= obstructing.length };
  });
}

// ---------------------------------------------------------------- strength comparisons used by Jaimini rules

/** Degrees traversed in the rasi, whatever the divisional chart being judged; the nodes are measured from the end of the sign. */
export const advancement = (chart: Chart, g: Graha): number => {
  const d = chart.bodies[g].deg;
  return g === "Rahu" || g === "Ketu" ? 30 - d : d;
};

/** True when sign `b` is `a` itself or is joined to it by rasi drishti. */
export const signsLinked = (a: number, b: number): boolean => a === b || rasiDrishti(a).includes(b);

/** How many of Mercury, Jupiter and the sign's own lord occupy or aspect (by rasi drishti) the sign: 0..3. */
export function jaiminiAspectStrength(chart: Chart, sign: number, n = 1): number {
  let count = 0;
  if (signsLinked(sign, signIn(chart, "Mercury", n))) count++;
  if (signsLinked(sign, signIn(chart, "Jupiter", n))) count++;
  const coLord: Graha | null = sign === 7 ? "Ketu" : sign === 10 ? "Rahu" : null;
  if (signsLinked(sign, signIn(chart, signLord(sign), n)) || (coLord !== null && signsLinked(sign, signIn(chart, coLord, n)))) count++;
  return count;
}

/** Steps shared by the co-lord comparisons; null when they do not decide. */
function coLordBySignFactors(chart: Chart, a: Graha, b: Graha, ownSign: number, n: number): Graha | null {
  const sa = signIn(chart, a, n);
  const sb = signIn(chart, b, n);
  // 1. A co-lord sitting in the sign itself yields to the one placed elsewhere.
  if ((sa === ownSign) !== (sb === ownSign)) return sa === ownSign ? b : a;
  // 2. More grahas in the occupied sign.
  const ca = occupants(chart, sa, n).length;
  const cb = occupants(chart, sb, n).length;
  if (ca !== cb) return ca > cb ? a : b;
  // 3. More aspects from Mercury, Jupiter and the dispositor on the occupied sign.
  const ja = jaiminiAspectStrength(chart, sa, n);
  const jb = jaiminiAspectStrength(chart, sb, n);
  if (ja !== jb) return ja > jb ? a : b;
  // 4. An exalted planet wins; 5. a debilitated one loses.
  const exA = sa === exaltationSign(chart, a);
  const exB = sb === exaltationSign(chart, b);
  if (exA !== exB) return exA ? a : b;
  const deA = sa === (exaltationSign(chart, a) + 6) % 12;
  const deB = sb === (exaltationSign(chart, b) + 6) % 12;
  if (deA !== deB) return deA ? b : a;
  // 6. Dual over fixed over movable.
  if (sa % 3 !== sb % 3) return sa % 3 > sb % 3 ? a : b;
  return null;
}

/**
 * Stronger of two planets co-owning a sign (Saturn/Rahu for Aquarius, Mars/Ketu for Scorpio),
 * as used for arudha padas: the last tie-break is the advancement in the sign.
 */
export function strongerCoLord(chart: Chart, a: Graha, b: Graha, ownSign: number, n = 1): Graha {
  return coLordBySignFactors(chart, a, b, ownSign, n) ?? (advancement(chart, b) > advancement(chart, a) ? b : a);
}

/**
 * Years a lord gives its sign in Narayana-type dasas: signs counted from the sign to its lord
 * (forward for odd-footed signs, backward otherwise) less one, twelve when the lord is in the
 * sign, one more for an exalted lord and one less for a debilitated one.
 */
export function lordYears(chart: Chart, sign: number, lord: Graha, n = 1): number {
  const at = signIn(chart, lord, n);
  const diff = Math.floor(sign / 3) % 2 === 0 ? at - sign : sign - at;
  let years = ((diff % 12) + 12) % 12 || 12;
  if (at === exaltationSign(chart, lord) && years < 12) years += 1;
  if (at === (exaltationSign(chart, lord) + 6) % 12 && years > 0) years -= 1;
  return years;
}

/** Stronger co-lord as used by the rasi dasas: the last tie-break is the number of years each would give. */
export function dasaCoLord(chart: Chart, a: Graha, b: Graha, ownSign: number, n = 1): Graha {
  return coLordBySignFactors(chart, a, b, ownSign, n) ?? (lordYears(chart, ownSign, b, n) > lordYears(chart, ownSign, a, n) ? b : a);
}

export const MOOLATRIKONA_SIGN: Record<Graha, number> = { Sun: 4, Moon: 1, Mars: 0, Mercury: 5, Jupiter: 8, Venus: 6, Saturn: 10, Rahu: 5, Ketu: 11 };
/** Stronger of two planets by dignity: exalted, not debilitated, in moolatrikona sign, in own sign, then advancement; `a` wins a tie. */
export function strongerPlanet(chart: Chart, a: Graha, b: Graha, n = 1): Graha {
  const sa = signIn(chart, a, n);
  const sb = signIn(chart, b, n);
  const tests: ((g: Graha, sign: number) => boolean)[] = [(g, sign) => sign === exaltationSign(chart, g), (g, sign) => sign !== (exaltationSign(chart, g) + 6) % 12, (g, sign) => sign === MOOLATRIKONA_SIGN[g], (g, sign) => signLord(sign) === g || (g === "Rahu" && sign === 10) || (g === "Ketu" && sign === 7)];
  for (const t of tests) if (t(a, sa) !== t(b, sb)) return t(a, sa) ? a : b;
  return advancement(chart, b) > advancement(chart, a) ? b : a;
}

/** Co-lord choice of K.N. Rao's chara dasa: the own-sign rule, more grahas, then plain degrees in the rasi. */
export function raoCoLord(chart: Chart, a: Graha, b: Graha, ownSign: number, n = 1): Graha {
  const sa = signIn(chart, a, n);
  const sb = signIn(chart, b, n);
  if ((sa === ownSign) !== (sb === ownSign)) return sa === ownSign ? b : a;
  const ca = occupants(chart, sa, n).length;
  const cb = occupants(chart, sb, n).length;
  if (ca !== cb) return ca > cb ? a : b;
  return chart.bodies[b].deg > chart.bodies[a].deg ? b : a;
}

/** Co-lord choice of Parasara's chara dasa: the own-sign rule, more grahas, movable over fixed over dual, then the years each would give. */
export function charaCoLord(chart: Chart, a: Graha, b: Graha, ownSign: number, n = 1): Graha {
  const sa = signIn(chart, a, n);
  const sb = signIn(chart, b, n);
  if ((sa === ownSign) !== (sb === ownSign)) return sa === ownSign ? b : a;
  const ca = occupants(chart, sa, n).length;
  const cb = occupants(chart, sb, n).length;
  if (ca !== cb) return ca > cb ? a : b;
  if (sa % 3 !== sb % 3) return sa % 3 < sb % 3 ? a : b;
  return lordYears(chart, ownSign, b, n) > lordYears(chart, ownSign, a, n) ? b : a;
}

/** Lord of a sign for arudha padas: the stronger co-lord for Scorpio and Aquarius. */
export function jaiminiLord(chart: Chart, sign: number, n = 1): Graha {
  const s = ((sign % 12) + 12) % 12;
  if (s === 7) return strongerCoLord(chart, "Mars", "Ketu", 7, n);
  if (s === 10) return strongerCoLord(chart, "Saturn", "Rahu", 10, n);
  return signLord(s);
}

/** Lord of a sign for rasi dasas. */
export function dasaLord(chart: Chart, sign: number, n = 1): Graha {
  const s = ((sign % 12) + 12) % 12;
  if (s === 7) return dasaCoLord(chart, "Mars", "Ketu", 7, n);
  if (s === 10) return dasaCoLord(chart, "Saturn", "Rahu", 10, n);
  return signLord(s);
}

function compareSigns(chart: Chart, a: number, b: number, n: number, aspectsSecond: boolean): number {
  const oa = occupants(chart, a, n) as Graha[];
  const ob = occupants(chart, b, n) as Graha[];
  if (oa.length !== ob.length) return oa.length > ob.length ? a : b;
  const aspects = (): number | null => {
    const ja = jaiminiAspectStrength(chart, a, n);
    const jb = jaiminiAspectStrength(chart, b, n);
    return ja !== jb ? (ja > jb ? a : b) : null;
  };
  const dignities = (): number | null => {
    const exalted = (sign: number, list: Graha[]) => list.filter((g) => exaltationSign(chart, g) === sign).length;
    const debilitated = (sign: number, list: Graha[]) => list.filter((g) => (exaltationSign(chart, g) + 6) % 12 === sign).length;
    if (exalted(a, oa) !== exalted(b, ob)) return exalted(a, oa) > exalted(b, ob) ? a : b;
    if (debilitated(a, oa) !== debilitated(b, ob)) return debilitated(a, oa) < debilitated(b, ob) ? a : b;
    return null;
  };
  const early = aspectsSecond ? (aspects() ?? dignities()) : (dignities() ?? aspects());
  if (early !== null) return early;
  // A sign whose lord sits in a sign of the other parity is stronger.
  const la = dasaLord(chart, a, n);
  const lb = dasaLord(chart, b, n);
  const pa = isOdd(signIn(chart, la, n)) !== isOdd(a);
  const pb = isOdd(signIn(chart, lb, n)) !== isOdd(b);
  if (pa !== pb) return pa ? a : b;
  // Dual over fixed over movable, then the lord more advanced in its sign.
  if (a % 3 !== b % 3) return a % 3 > b % 3 ? a : b;
  return advancement(chart, lb) > advancement(chart, la) ? b : a;
}

/**
 * Stronger of two signs by the reference program's sequence (occupants, aspects of Mercury, Jupiter and
 * the lord, exalted and debilitated occupants, parity of the lord's sign, quality, lord's advancement);
 * the first difference decides, and `a` wins a complete tie.
 */
export const strongerSign = (chart: Chart, a: number, b: number, n = 1): number => compareSigns(chart, a, b, n, true);
/** The same comparison with exalted and debilitated occupants weighed before the aspects; used to order kendra groups. */
export const kendraStronger = (chart: Chart, a: number, b: number, n = 1): number => compareSigns(chart, a, b, n, false);
/** Order items strongest first: each item is placed before the first earlier item it beats. */
export function sortStrongestFirst<T>(items: readonly T[], stronger: (a: T, b: T) => T): T[] {
  const out: T[] = [];
  for (const item of items) {
    const at = out.findIndex((x) => x !== item && stronger(x, item) === item);
    out.splice(at < 0 ? out.length : at, 0, item);
  }
  return out;
}

// ---------------------------------------------------------------- arudha padas

function padaOfSign(house: number, lordSign: number, exceptions: boolean): number {
  const count = houseFrom(house, lordSign);
  let pada = signAt(lordSign, count);
  if (exceptions) {
    if (pada === house) pada = signAt(house, 10);
    else if (pada === (house + 6) % 12) pada = signAt(house, 4);
  }
  return pada;
}

/** Arudha padas A1..A12 of the houses counted from `fromSign` (default: the lagna) in D-n. */
export function bhavaArudhas(chart: Chart, n = 1, fromSign = signIn(chart, "Lagna", n), exceptions = true): number[] {
  return Array.from({ length: 12 }, (_, i) => {
    const house = (fromSign + i) % 12;
    return padaOfSign(house, signIn(chart, jaiminiLord(chart, house, n), n), exceptions);
  });
}
export const ARUDHA_LABELS = ["AL", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "UL"];

const DUAL_OWN: Partial<Record<Graha, [number, number]>> = { Mars: [0, 7], Mercury: [5, 2], Jupiter: [8, 11], Venus: [6, 1], Saturn: [10, 9] };
/** Graha arudhas: the image of each planet reckoned to each sign it owns; `principal` marks the one taken from the stronger of a planet's two signs. */
export function grahaArudhas(chart: Chart, n = 1, exceptions = true): { graha: Graha; own: number; pada: number; principal: boolean }[] {
  const out: { graha: Graha; own: number; pada: number; principal: boolean }[] = [];
  for (const g of GRAHAS) {
    const at = signIn(chart, g, n);
    const dual = DUAL_OWN[g];
    const chief = dual ? strongerSign(chart, dual[0], dual[1], n) : ownSigns(g)[0];
    for (const own of ownSigns(g)) {
      const count = houseFrom(at, own);
      let pada = signAt(own, count);
      if (exceptions) {
        if (pada === at) pada = signAt(at, 10);
        else if (pada === (at + 6) % 12) pada = signAt(at, 4);
      }
      out.push({ graha: g, own, pada, principal: own === chief });
    }
  }
  return out;
}

/** Varnadas of the twelve houses. */
export function varnadas(chart: Chart): number[] {
  if (!chart.bodies.HL) return [];
  const lagna = chart.bodies.Lagna.sign;
  const hl = chart.bodies.HL.sign;
  return Array.from({ length: 12 }, (_, i) => varnadaSign((lagna + i) % 12, (hl + i) % 12));
}

// ---------------------------------------------------------------- chara karakas

export const KARAKA_NAMES_8 = ["Atma", "Amatya", "Bhratri", "Matri", "Pitri", "Putra", "Gnati", "Dara"];
export const KARAKA_NAMES_7 = ["Atma", "Amatya", "Bhratri", "Matri", "Putra", "Gnati", "Dara"];
export const KARAKA_ABBR_8 = ["AK", "AmK", "BK", "MK", "PiK", "PK", "GK", "DK"];
export const KARAKA_ABBR_7 = ["AK", "AmK", "BK", "MK", "PK", "GK", "DK"];
export const KARAKA_NAMES_7_MERGED = ["Atma", "Amatya", "Bhratri", "Matri and Putra", "Pitri", "Gnati", "Dara"];
export const KARAKA_ABBR_7_MERGED = ["AK", "AmK", "BK", "MK/PK", "PiK", "GK", "DK"];

/** Stronger of two planets as fixed significators: the one with more grahas in its sign, then by dignity and advancement; `a` wins a tie. */
function strongerSignificator(chart: Chart, a: Graha, b: Graha): Graha {
  const ca = occupants(chart, chart.bodies[a].sign).length;
  const cb = occupants(chart, chart.bodies[b].sign).length;
  return ca !== cb ? (ca > cb ? a : b) : strongerPlanet(chart, a, b);
}
/**
 * Chara karakas in order of rank. Planets are ranked by the degrees traversed in their signs (Rahu, used
 * in the eight-karaka scheme, from the end of its sign); of two equal planets the one earlier in the
 * order Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu ranks first.
 *
 * In the mixed scheme there are seven karakas while no two neighbours in rank stand in the same whole
 * degree. Otherwise Rahu joins, and wherever two neighbours below the Atmakaraka share a degree the
 * higher place goes to its fixed significator and the planet that held it moves down one place.
 */
export function charaKarakas(chart: Chart): { graha: Graha; karaka: string; abbr: string; advancement: number }[] {
  const rank = (list: Graha[]) => list.map((g) => ({ graha: g, advancement: advancement(chart, g) })).sort((x, y) => y.advancement - x.advancement);
  const label = (rows: { graha: Graha; advancement: number }[], names: string[], abbrs: string[]) => rows.map((r, i) => ({ ...r, karaka: names[i], abbr: abbrs[i] }));
  if (chart.opts.karakasMixed) {
    const seven = rank([...SEVEN]);
    const same = (x: { advancement: number }, y: { advancement: number }) => Math.trunc(x.advancement) === Math.trunc(y.advancement);
    if (!seven.some((r, i) => i > 0 && same(seven[i - 1], r))) return label(seven, KARAKA_NAMES_7_MERGED, KARAKA_ABBR_7_MERGED);
    const eight = rank([...SEVEN, "Rahu"]);
    const fixed: Graha[] = ["Sun", "Mercury", "Mars", strongerSignificator(chart, "Moon", "Mars"), strongerSignificator(chart, "Sun", "Venus"), "Saturn", "Mercury", "Venus"];
    for (let i = 1; i <= 6; i++) {
      if (!same(eight[i], eight[i + 1])) continue;
      eight[i + 1] = eight[i];
      eight[i] = { graha: fixed[i], advancement: advancement(chart, fixed[i]) };
    }
    return label(eight, KARAKA_NAMES_8, KARAKA_ABBR_8);
  }
  const eight = chart.opts.karakas === 8;
  const merged = !eight && chart.opts.putraWithMatri;
  return label(rank(eight ? [...SEVEN, "Rahu"] : [...SEVEN]), eight ? KARAKA_NAMES_8 : merged ? KARAKA_NAMES_7_MERGED : KARAKA_NAMES_7, eight ? KARAKA_ABBR_8 : merged ? KARAKA_ABBR_7_MERGED : KARAKA_ABBR_7);
}
export const atmakaraka = (chart: Chart): Graha => charaKarakas(chart)[0].graha;

// ---------------------------------------------------------------- sahamas

export interface Sahama {
  name: string;
  meaning: string;
  lon: number;
}
/**
 * The thirty-six Tajaka sahamas, each A - B + C. For a night birth A and B change places, except in the
 * seven sahamas marked `fixed`. Thirty degrees are added when the lagna does not lie on the arc from B
 * forward to A (the lagna is the test point whatever C is).
 */
export function sahamas(chart: Chart): Sahama[] {
  const L = (id: string) => chart.bodies[id].lon;
  const lagna = L("Lagna");
  const day = chart.panchanga.isDay;
  const cusp = (h: number) => norm360(lagna + 30 * (h - 1));
  const lordLon = (h: number) => L(signLord(signAt(signOf(lagna), h)));
  const f = (a: number, b: number, c: number, fixed = false): number => {
    if (!fixed && !day) [a, b] = [b, a];
    const between = a > b ? lagna >= b && lagna <= a : lagna >= b || lagna <= a;
    return norm360(a - b + c + (between ? 0 : 30));
  };
  const punya = f(L("Moon"), L("Sun"), lagna);
  const sastra = f(L("Jupiter"), L("Saturn"), L("Mercury"));
  const lagnaLord = signLord(signOf(lagna));
  const rows: [string, string, number][] = [
    ["Punya", "Fortune", punya],
    ["Vidya", "Education", f(L("Sun"), L("Moon"), lagna)],
    ["Yasas", "Fame", f(L("Jupiter"), punya, lagna)],
    ["Mitra", "Friends", f(L("Jupiter"), punya, L("Venus"))],
    ["Mahatmya", "Greatness", f(punya, L("Mars"), lagna)],
    ["Asha", "Desires", f(L("Saturn"), L("Mars"), lagna)],
    ["Samartha", "Enterprise", lagnaLord === "Mars" ? f(L("Jupiter"), L("Mars"), lagna) : f(L("Mars"), L(lagnaLord), lagna)],
    ["Bhratri", "Siblings", f(L("Jupiter"), L("Saturn"), lagna, true)],
    ["Gaurava", "Respect", f(L("Jupiter"), L("Moon"), L("Sun"))],
    ["Pitri", "Father", f(L("Saturn"), L("Sun"), lagna)],
    ["Rajya", "Kingdom", f(L("Saturn"), L("Sun"), lagna)],
    ["Matri", "Mother", f(L("Moon"), L("Venus"), lagna)],
    ["Putra", "Children", f(L("Jupiter"), L("Moon"), lagna)],
    ["Jeeva", "Life", f(L("Saturn"), L("Jupiter"), lagna)],
    ["Karma", "Work", f(L("Mars"), L("Mercury"), lagna)],
    ["Roga", "Disease", f(lagna, L("Moon"), lagna, true)],
    ["Kali", "Great misfortune", f(L("Jupiter"), L("Mars"), lagna)],
    ["Sastra", "Sciences", sastra],
    ["Bandhu", "Relatives", f(L("Mercury"), L("Moon"), lagna)],
    ["Mrityu", "Death", f(cusp(8), L("Moon"), lagna, true)],
    ["Paradesa", "Foreign lands", f(cusp(9), lordLon(9), lagna, true)],
    ["Artha", "Money", f(cusp(2), lordLon(2), lagna, true)],
    ["Paradara", "Adultery", f(L("Venus"), L("Sun"), lagna)],
    ["Vanik", "Commerce", f(L("Moon"), L("Mercury"), lagna)],
    // By night this one is reckoned from the Moon instead of exchanging its terms.
    ["Karyasiddhi", "Success in work", day ? f(L("Saturn"), L("Sun"), L(signLord(signOf(L("Sun")))), true) : f(L("Saturn"), L("Moon"), L(signLord(signOf(L("Moon")))), true)],
    ["Vivaha", "Marriage", f(L("Venus"), L("Saturn"), lagna)],
    ["Santapa", "Sorrow", f(L("Saturn"), L("Moon"), cusp(6))],
    ["Sraddha", "Devotion", f(L("Venus"), L("Mars"), lagna)],
    ["Preeti", "Love", f(sastra, punya, lagna)],
    ["Jadya", "Chronic disease", f(L("Mars"), L("Saturn"), L("Mercury"))],
    ["Vyapara", "Business", f(L("Mars"), L("Saturn"), lagna, true)],
    ["Satru", "Enemies", f(L("Mars"), L("Saturn"), lagna)],
    ["Jalapatana", "Crossing the ocean", f(105, L("Saturn"), lagna)],
    ["Bandhana", "Imprisonment", f(punya, L("Saturn"), lagna)],
    ["Apamrityu", "Bad death", f(cusp(8), L("Mars"), lagna)],
    ["Labha", "Gains", f(cusp(11), lordLon(11), lagna, true)],
  ];
  return rows.map(([name, meaning, lon]) => ({ name, meaning, lon }));
}

// ---------------------------------------------------------------- taras

export const TARA_NAMES = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhana", "Naidhana", "Mitra", "Parama Mitra"];
/** Tara (0..8) of a nakshatra counted from a reference nakshatra. */
export const taraOf = (nak: number, refNak: number): number => ((nak - refNak + 27) % 27) % 9;
/** The eleven special stars and their place counted from the reference star on 28 stars, Abhijit included. */
export const SPECIAL_TARAS: [string, string, number][] = [["Janma", "birth", 1], ["Karma", "work", 10], ["Samudayika", "the community", 18], ["Sanghatika", "the group", 16], ["Jaati", "kin", 4], ["Naidhana", "death", 7], ["Desa", "the country", 12], ["Abhisheka", "coronation", 28], ["Aadhaana", "conception", 19], ["Vainasika", "destruction", 22], ["Maanasa", "the mind", 25]];
/** Special stars counted from the star of the Moon or of the lagna, with their lords and the grahas occupying them. Abhijit counts as a star. */
export function specialTaras(chart: Chart, ref: "Moon" | "Lagna" = "Moon"): { name: string; meaning: string; star: number; starName: string; lord: Graha; occupants: Graha[] }[] {
  const base = star28Of(chart.bodies[ref].lon);
  return SPECIAL_TARAS.map(([name, meaning, count]) => {
    const star = (base + count - 1) % 28;
    return { name, meaning, star, starName: STAR28_NAMES[star], lord: STAR28_LORDS[star], occupants: GRAHAS.filter((g) => star28Of(chart.bodies[g].lon) === star) };
  });
}

// ---------------------------------------------------------------- combustion, war, mrityu bhaga, pushkara

const STAR_PLANETS: Graha[] = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
const SURYA_SIDDHANTA_ORB: Partial<Record<Graha, [number, number]>> = { Moon: [12, 12], Mars: [17, 17], Mercury: [14, 12], Jupiter: [11, 11], Venus: [10, 8], Saturn: [15, 15] };
/**
 * Combust planets with their distance from the Sun. With the six-degree rule only the five star
 * planets are judged; the Surya Siddhanta orbs include the Moon. Under Sanjay Rath's rule a
 * retrograde Mercury and a direct Venus are never combust.
 */
export function combustion(chart: Chart): { graha: Graha; distance: number; orb: number; combust: boolean }[] {
  const six = chart.opts.combustionOrbs !== "suryaSiddhanta";
  return (six ? STAR_PLANETS : (Object.keys(SURYA_SIDDHANTA_ORB) as Graha[])).map((g) => {
    const b = chart.bodies[g];
    const orb = six ? 6 : SURYA_SIDDHANTA_ORB[g]![b.retrograde ? 1 : 0];
    const distance = Math.abs(diff180(b.lon, chart.bodies.Sun.lon));
    const exempt = chart.opts.combustionRathRule !== false && ((g === "Mercury" && b.retrograde) || (g === "Venus" && !b.retrograde));
    return { graha: g, distance, orb, combust: distance <= orb && !exempt };
  });
}
export const isCombust = (chart: Chart, g: Graha): boolean => combustion(chart).some((c) => c.graha === g && c.combust);

/**
 * Planetary war. By the longitude rule any two of the nine grahas within one degree are at war and
 * the one ahead in longitude wins. By the northern rule only Mars, Mercury, Jupiter, Venus and
 * Saturn fight, and the more northerly one wins.
 */
export function grahaYuddha(chart: Chart): { a: Graha; b: Graha; winner: Graha; separation: number }[] {
  const northern = chart.opts.yuddhaRule === "northern";
  const list: readonly Graha[] = northern ? STAR_PLANETS : GRAHAS;
  const out: { a: Graha; b: Graha; winner: Graha; separation: number }[] = [];
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = chart.bodies[list[i]];
      const b = chart.bodies[list[j]];
      const ahead = diff180(a.lon, b.lon);
      const separation = Math.abs(ahead);
      if (separation <= 1) out.push({ a: list[i], b: list[j], winner: (northern ? a.lat >= b.lat : ahead >= 0) ? list[i] : list[j], separation });
    }
  return out;
}
/** True when the graha loses a planetary war. */
export const defeatedInWar = (chart: Chart, g: Graha): boolean => grahaYuddha(chart).some((w) => (w.a === g || w.b === g) && w.winner !== g);

const MRITYU_BHAGA: Record<string, number[]> = {
  Sun: [20, 9, 12, 6, 8, 24, 16, 17, 22, 2, 3, 23],
  Moon: [8, 25, 22, 22, 21, 1, 4, 23, 18, 20, 20, 10],
  Mars: [19, 28, 25, 23, 29, 28, 14, 21, 2, 15, 11, 6],
  Mercury: [15, 14, 13, 12, 8, 18, 20, 10, 21, 22, 7, 5],
  Jupiter: [19, 29, 12, 27, 6, 4, 13, 10, 17, 11, 15, 28],
  Venus: [28, 15, 11, 17, 10, 13, 4, 6, 27, 12, 29, 19],
  Saturn: [10, 4, 7, 9, 12, 16, 3, 18, 28, 14, 13, 15],
  Rahu: [14, 13, 12, 11, 24, 23, 22, 21, 10, 20, 18, 8],
  Ketu: [8, 18, 20, 10, 21, 22, 23, 24, 11, 12, 13, 14],
  Mandi: [23, 24, 11, 12, 13, 14, 8, 18, 20, 10, 21, 22],
  Lagna: [1, 9, 22, 22, 25, 2, 4, 23, 18, 20, 24, 10],
};
/** The Moon's degrees as Phala Deepika and Brihat Prajapatya give them. */
const MRITYU_BHAGA_MOON_PHALA_DEEPIKA = [26, 12, 13, 25, 24, 11, 26, 14, 13, 25, 5, 12];
/** House cusps other than the lagna, as they are named in the tables of fatal and auspicious degrees. */
const cuspRows = (chart: Chart): { id: string; lon: number }[] => chart.cusps.slice(1).map((lon, i) => ({ id: `House ${i + 2}`, lon }));
/**
 * Distance of the grahas, Mandi, the lagna and the other house cusps (which use the lagna's degrees)
 * from the centre of the mrityu bhaga (fatal degree) of the sign each occupies; `within` when inside it.
 */
export function mrityuBhaga(chart: Chart): { id: string; degree: number; distance: number; within: boolean }[] {
  const shift = chart.opts.mrityuBhagaRegion === "after" ? 0.5 : chart.opts.mrityuBhagaRegion === "around" ? 0 : -0.5;
  const row = (id: string, table: number[], lon: number) => {
    const degree = table[signOf(lon)];
    const distance = degInSign(lon) - (degree + shift);
    return { id, degree, distance, within: Math.abs(distance) <= 0.5 };
  };
  const tableOf = (id: string) => (id === "Moon" && chart.opts.mrityuBhagaMoon === "phalaDeepika" ? MRITYU_BHAGA_MOON_PHALA_DEEPIKA : MRITYU_BHAGA[id]);
  return [...Object.keys(MRITYU_BHAGA).filter((id) => chart.bodies[id]).map((id) => row(id, tableOf(id), chart.bodies[id].lon)), ...cuspRows(chart).map((c) => row(c.id, MRITYU_BHAGA.Lagna, c.lon))];
}

/** Navamsa signs that are pushkara navamsas, by the element of the rasi: fire, earth, air, water. */
const PUSHKARA_NAVAMSA_SIGNS = [[6, 8], [11, 1], [11, 1], [3, 5]];
const PUSHKARA_BHAGA_PARIJATA = [21, 14, 18, 8, 19, 9, 24, 11, 23, 14, 19, 9];
const PUSHKARA_BHAGA_PATEL = [21, 14, 24, 7];
/** Whether each graha, Mandi, the lagna and the other house cusps sit in a pushkara navamsa or a pushkara bhaga (the degree ending at the tabulated value), with the distance from the centre of that degree. */
export function pushkara(chart: Chart): { id: string; navamsa: boolean; bhaga: boolean; distance: number }[] {
  const row = (id: string, lon: number) => {
    const sign = signOf(lon);
    const deg = degInSign(lon);
    const navamsaSign = Math.floor(norm360(lon) / (30 / 9)) % 12;
    const centre = (chart.opts.pushkaraBhaga === "patel" ? PUSHKARA_BHAGA_PATEL[sign % 4] : PUSHKARA_BHAGA_PARIJATA[sign]) - 0.5;
    const distance = Math.abs(deg - centre);
    return { id, navamsa: PUSHKARA_NAVAMSA_SIGNS[sign % 4].includes(navamsaSign), bhaga: distance <= 0.5, distance };
  };
  return [...[...GRAHAS, "Mandi", "Lagna"].filter((id) => chart.bodies[id]).map((id) => row(id, chart.bodies[id].lon)), ...cuspRows(chart).map((c) => row(c.id, c.lon))];
}

const MARANA_KARAKA: Record<Graha, number> = { Sun: 12, Moon: 8, Mars: 7, Mercury: 7, Jupiter: 3, Venus: 6, Saturn: 1, Rahu: 9, Ketu: 4 };
/** Grahas in their marana karaka sthana in D-n, with the houses they own. */
export function maranaKarakaSthana(chart: Chart, n = 1): { graha: Graha; house: number; owns: number[] }[] {
  const lagna = signIn(chart, "Lagna", n);
  return GRAHAS.filter((g) => houseFrom(lagna, signIn(chart, g, n)) === MARANA_KARAKA[g]).map((g) => ({ graha: g, house: MARANA_KARAKA[g], owns: ownSigns(g).map((s) => houseFrom(lagna, s)) }));
}

/** Lords of the 22nd drekkana (from the lagna) and the 64th navamsa (from the Moon), by the drekkana and navamsa chosen in the options. */
export function fatalDivisions(chart: Chart): { drekkana22: { sign: number; lord: Graha }; navamsa64: { sign: number; lord: Graha } } {
  const d = varga(chart.bodies.Lagna.lon + 210, 3, chart.opts.varga).sign;
  const nv = varga(chart.bodies.Moon.lon + 210, 9, chart.opts.varga).sign;
  return { drekkana22: { sign: d, lord: signLord(d) }, navamsa64: { sign: nv, lord: signLord(nv) } };
}
const DREKKANA_KINDS: [keyof typeof DREKKANA_VARIANTS, string][] = [["parasara", "Parasara"], ["parivritti", "Parivritti-traya"], ["somanatha", "Somanatha"], ["umaShambhu", "Uma-Shambhu"], ["jagannatha", "Jagannatha"]];
/**
 * The 64th navamsa and the 22nd drekkana counted from the lagna and from the Moon, the drekkana in
 * each of its five definitions, with the lords of their signs (both lords for Scorpio and Aquarius).
 */
export function maliciousDivisions(chart: Chart): { from: "Lagna" | "Moon"; division: string; sign: number; lords: Graha[] }[] {
  const lords = (sign: number): Graha[] => (sign === 7 ? ["Mars", "Ketu"] : sign === 10 ? ["Saturn", "Rahu"] : [signLord(sign)]);
  const out: { from: "Lagna" | "Moon"; division: string; sign: number; lords: Graha[] }[] = [];
  for (const from of ["Lagna", "Moon"] as const) {
    const at = chart.bodies[from].lon + 210;
    const nv = varga(at, 9, chart.opts.varga).sign;
    out.push({ from, division: "64th navamsa", sign: nv, lords: lords(nv) });
    for (const [kind, name] of DREKKANA_KINDS) {
      const d = varga(at, 3, { ...chart.opts.varga, drekkana: kind }).sign;
      out.push({ from, division: `22nd drekkana (${name})`, sign: d, lords: lords(d) });
    }
  }
  return out;
}

// ---------------------------------------------------------------- avasthas

const BALADI = ["Bala (infant)", "Kumara (adolescent)", "Yuva (youth)", "Vriddha (old)", "Mrita (dead)"];
const JAGRADADI = ["Jagrat (awake)", "Swapna (dreaming)", "Sushupti (asleep)"];
const SAYANADI = ["Sayana", "Upavesana", "Netrapani", "Prakasana", "Gamana", "Agamana", "Sabha", "Agama", "Bhojana", "Nrityalipsa", "Kautuka", "Nidra"];
const INTENSITY = ["Drishti (medium)", "Cheshta (full)", "Vicheshta (little)"];
/** Number added for each planet when the strength of its activity is worked out. */
const KSHEPAKA: Record<Graha, number> = { Sun: 5, Moon: 2, Mars: 2, Mercury: 3, Jupiter: 5, Venus: 3, Saturn: 3, Rahu: 4, Ketu: 4 };
const MOOD_MALEFICS: Graha[] = ["Sun", "Mars", "Saturn", "Rahu", "Ketu"];
export interface Avasthas {
  graha: Graha;
  age: string;
  alertness: string;
  /** Every mood that applies, deeptadi states first. */
  moods: string[];
  activity: string;
  /** Strength of the activity for each of the five sound groups the first syllable of the native's name can fall in. */
  intensities: string[];
}
/**
 * Baladi (age), jagradadi (alertness), deeptadi and lajjitadi (mood) and sayanadi (activity) avasthas,
 * as the reference program finds them. Age and activity belong to the rasi chart; alertness and mood
 * are read in D-n. A planet can be in several moods at once.
 */
export function avasthas(chart: Chart, n = 1): Avasthas[] {
  const ghatis = chart.panchanga.sunrise ? Math.floor((chart.jd - chart.panchanga.sunrise) * 60) : 0;
  const sun = chart.bodies.Sun.lon;
  return GRAHAS.map((g, i) => {
    const b = chart.bodies[g];
    const sign = signIn(chart, g, n);
    const lord = signLord(sign);
    const own = lord === g || (g === "Rahu" && sign === 10) || (g === "Ketu" && sign === 7);
    const exalted = sign === exaltationSign(chart, g);
    // Alertness: awake in an own or exaltation sign, dreaming in the sign of a natural friend or neutral, asleep otherwise.
    const alertness = JAGRADADI[own || exalted ? 0 : naturalRelation(g, lord) >= 0 ? 1 : 2];
    // Mood by the compound relationship with the sign lord in this chart (none toward itself).
    const relation = lord === g ? null : compoundRelation(g, lord, sign, signIn(chart, lord, n));
    const malefics = occupants(chart, sign, n, MOOD_MALEFICS).length - (MOOD_MALEFICS.includes(g) ? 1 : 0);
    const separation = Math.abs(diff180(b.lon, sun));
    const moods: [boolean, string][] = [
      [exalted, "Deepta (radiant)"],
      [own, "Swastha (content)"],
      [relation === 2, "Mudita (delighted)"],
      [relation === 1, "Santa (calm)"],
      [relation === 0, "Deena (sad)"],
      [relation !== null && relation < 0, "Duhkhita (distressed)"],
      [malefics >= 2, "Vikala (crippled)"],
      [lord === "Sun" || lord === "Mars" || lord === "Saturn", "Khala (mischievous)"],
      [g !== "Sun" && separation <= 6, "Kopita (angry)"],
      [houseOf(chart, g, n) === 5 && malefics >= 1, "Lajjita (ashamed)"],
      [exalted || sign === MOOLATRIKONA_SIGN[g], "Garvita (proud)"],
    ];
    const navamsaNo = Math.floor(b.deg / (30 / 9)) + 1;
    const activity = ((((b.nakshatra + 1) * (i + 1) * navamsaNo + chart.bodies.Lagna.sign + ghatis + chart.bodies.Moon.nakshatra + 3 - 1) % 12) + 12) % 12;
    const intensities = [1, 2, 3, 4, 5].map((sound) => INTENSITY[(KSHEPAKA[g] + ((((activity + 1) ** 2 + sound - 1) % 12) + 1) - 1) % 3]);
    return { graha: g, age: BALADI[Math.min(4, Math.floor((isOdd(b.sign) ? b.deg : 30 - b.deg) / 6))], alertness, moods: moods.filter(([on]) => on).map(([, name]) => name), activity: SAYANADI[activity], intensities };
  });
}

// ---------------------------------------------------------------- Brahma, Rudra, Maheswara

/**
 * Brahma, Rudra and Maheswara of the rasi chart, by the reference program's rules.
 * Rudra: the stronger of the lords of the 2nd and the 8th from the lagna.
 * Maheswara: the lord of the 8th from the Atmakaraka (the 6th when a node is in the Atmakaraka's sign
 * or in that 8th); when that lord is exalted or in its own sign, the lord of the 8th from it instead.
 * Brahma: the strongest lord of the 6th, 8th and 12th from the stronger of the lagna and the 7th that
 * sits in an odd sign on the far side of the chart, with the fallbacks listed in the code; Saturn, Rahu
 * and Ketu hand over to Mars, Mercury and Jupiter.
 */
export function brahmaRudraMaheswara(chart: Chart): { brahma: Graha; rudra: Graha; maheswara: Graha } {
  const lagna = chart.bodies.Lagna.sign;
  const at = (g: Graha) => chart.bodies[g].sign;
  const rudra = strongerPlanet(chart, jaiminiLord(chart, lagna + 1), jaiminiLord(chart, lagna + 7));

  const akSign = at(atmakaraka(chart));
  let h = (akSign + 7) % 12;
  if ([akSign, h].includes(at("Rahu")) || [akSign, h].includes(at("Ketu"))) h = (akSign + 5) % 12;
  const l = jaiminiLord(chart, h);
  const s = at(l);
  // A lord of the 8th from the Atmakaraka that stands in that 8th is itself Brahma (one accepted reading of Parasara's verse, and the reference program's).
  if (s === h) return { brahma: l, rudra, maheswara: jaiminiLord(chart, s + 7) };
  const maheswara = s === exaltationSign(chart, l) || jaiminiLord(chart, s) === l ? jaiminiLord(chart, s + 7) : l;

  const seed = strongerSign(chart, lagna, (lagna + 6) % 12);
  const weak = seed === lagna ? (lagna + 6) % 12 : lagna;
  const lords = (from: number) => [5, 7, 11].map((k) => jaiminiLord(chart, from + k));
  const farOdd = (from: number) => lords(from).filter((g) => (at(g) - from + 12) % 12 > 5 && at(g) % 2 === 0);
  const odd = (from: number) => lords(from).filter((g) => at(g) % 2 === 0);
  const passes = [() => farOdd(seed), () => farOdd(weak), () => odd(seed), () => odd(weak), () => lords(seed)];
  let candidates: Graha[] = [];
  for (const pass of passes) {
    candidates = pass();
    if (candidates.length) break;
  }
  let brahma = candidates.reduce((best, g) => strongerPlanet(chart, best, g));
  if (brahma === "Saturn") brahma = "Mars";
  else if (brahma === "Rahu") brahma = "Mercury";
  else if (brahma === "Ketu") brahma = "Jupiter";
  return { brahma, rudra, maheswara };
}
