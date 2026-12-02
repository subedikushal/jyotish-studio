/**
 * Strengths: ashtakavarga (bhinna, sarva, prastara, sodhita, sodhya pinda), shadbala with its six
 * components, bhava bala, ishta and kashta phala, vimsopaka bala and vaiseshikamsas.
 * Shadbala follows Parasara as worked out by B.V. Raman, with the particulars of the reference program
 * (see the notes on each component); values are in virupas (60 = one rupa).
 */
import { armc, diff180, equatorial, norm360, planetPosition, trueObliquity } from "./astro.js";
import { EXALTATION, GRAHAS, Graha, SEVEN, compoundRelation, degInSign, houseFrom, isOdd, signLord, signOf } from "./base.js";
import { Chart, signIn, sixAmFrame } from "./chart.js";
import { dignity, drishtiValue } from "./points.js";

// ---------------------------------------------------------------- ashtakavarga

type Rules = Record<string, number[]>;
const AV: Record<string, Rules> = {
  Sun: { Sun: [1, 2, 4, 7, 8, 9, 10, 11], Moon: [3, 6, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [3, 5, 6, 9, 10, 11, 12], Jupiter: [5, 6, 9, 11], Venus: [6, 7, 12], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [3, 4, 6, 10, 11, 12] },
  Moon: { Sun: [3, 6, 7, 8, 10, 11], Moon: [1, 3, 6, 7, 9, 10, 11], Mars: [2, 3, 5, 6, 10, 11], Mercury: [1, 3, 4, 5, 7, 8, 10, 11], Jupiter: [1, 2, 4, 7, 8, 10, 11], Venus: [3, 4, 5, 7, 9, 10, 11], Saturn: [3, 5, 6, 11], Lagna: [3, 6, 10, 11] },
  Mars: { Sun: [3, 5, 6, 10, 11], Moon: [3, 6, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [3, 5, 6, 11], Jupiter: [6, 10, 11, 12], Venus: [6, 8, 11, 12], Saturn: [1, 4, 7, 8, 9, 10, 11], Lagna: [1, 3, 6, 10, 11] },
  Mercury: { Sun: [5, 6, 9, 11, 12], Moon: [2, 4, 6, 8, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [1, 3, 5, 6, 9, 10, 11, 12], Jupiter: [6, 8, 11, 12], Venus: [1, 2, 3, 4, 5, 8, 9, 11], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [1, 2, 4, 6, 8, 10, 11] },
  Jupiter: { Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11], Moon: [2, 5, 7, 9, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [1, 2, 4, 5, 6, 9, 10, 11], Jupiter: [1, 2, 3, 4, 7, 8, 10, 11], Venus: [2, 5, 6, 9, 10, 11], Saturn: [3, 5, 6, 12], Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11] },
  Venus: { Sun: [8, 11, 12], Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12], Mars: [3, 4, 6, 9, 11, 12], Mercury: [3, 5, 6, 9, 11], Jupiter: [5, 8, 9, 10, 11], Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11], Saturn: [3, 4, 5, 8, 9, 10, 11], Lagna: [1, 2, 3, 4, 5, 8, 9, 11] },
  Saturn: { Sun: [1, 2, 4, 7, 8, 10, 11], Moon: [3, 6, 11], Mars: [3, 5, 6, 10, 11, 12], Mercury: [6, 8, 9, 10, 11, 12], Jupiter: [5, 6, 11, 12], Venus: [6, 11, 12], Saturn: [3, 5, 6, 11], Lagna: [1, 3, 4, 6, 10, 11] },
  Lagna: { Sun: [3, 4, 6, 10, 11, 12], Moon: [3, 6, 10, 11, 12], Mars: [1, 3, 6, 10, 11], Mercury: [1, 2, 4, 6, 8, 10, 11], Jupiter: [1, 2, 4, 5, 6, 7, 9, 10, 11], Venus: [1, 2, 3, 4, 5, 8, 9], Saturn: [1, 3, 4, 6, 10, 11], Lagna: [3, 6, 10, 11] },
};
/** Varahamihira's readings where they differ from Parasara's. */
const AV_VARAHAMIHIRA: Record<string, Rules> = { Moon: { Moon: [1, 3, 6, 7, 10, 11], Mars: [2, 3, 5, 6, 9, 10, 11], Jupiter: [1, 4, 7, 8, 10, 11, 12] }, Venus: { Mars: [3, 5, 6, 9, 11, 12] } };
export const AV_REFERENCES = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Lagna"] as const;
const RASI_MULTIPLIER = [7, 10, 8, 4, 10, 5, 7, 8, 9, 5, 11, 12];
const GRAHA_MULTIPLIER: Record<string, number> = { Sun: 5, Moon: 5, Mars: 8, Mercury: 5, Jupiter: 10, Venus: 7, Saturn: 5 };

export interface Ashtakavarga {
  /** Bhinna ashtakavarga: points per sign (Aries first) for the seven planets and the lagna. */
  bav: Record<string, number[]>;
  /** Prastara: for each owner, one row of twelve 0/1 values per reference. */
  pav: Record<string, Record<string, number[]>>;
  /** Sarvashtakavarga of the seven planets. */
  sav: number[];
  /** Bhinna ashtakavargas after trikona and ekadhipatya reductions. */
  sodhita: Record<string, number[]>;
  pinda: Record<string, { rasi: number; graha: number; sodhya: number }>;
}

function trikonaSodhana(v: number[]): number[] {
  const out = [...v];
  for (let s = 0; s < 4; s++) {
    const g = [s, s + 4, s + 8];
    const min = Math.min(...g.map((i) => out[i]));
    if (min > 0) g.forEach((i) => (out[i] -= min));
  }
  return out;
}
function ekadhipatyaSodhana(v: number[], occupied: boolean[]): number[] {
  const out = [...v];
  for (const [a, b] of [[0, 7], [1, 6], [2, 5], [8, 11], [9, 10]]) {
    if (out[a] === 0 || out[b] === 0 || (occupied[a] && occupied[b])) continue;
    if (!occupied[a] && !occupied[b]) {
      if (out[a] === out[b]) out[a] = out[b] = 0;
      else out[a] = out[b] = Math.min(out[a], out[b]);
      continue;
    }
    // One sign occupied: the empty sign keeps no more than the occupied one has, and nothing at all unless it had more.
    const occ = occupied[a] ? a : b;
    const free = occupied[a] ? b : a;
    out[free] = out[free] > out[occ] ? out[occ] : 0;
  }
  return out;
}

/** Ashtakavarga of D-n. `lagnaSign` lets the chart be recomputed with another sign as lagna. */
export function ashtakavarga(chart: Chart, n = 1, varahamihira = false, lagnaSign?: number): Ashtakavarga {
  const pos: Record<string, number> = {};
  for (const r of AV_REFERENCES) pos[r] = r === "Lagna" && lagnaSign !== undefined ? lagnaSign : signIn(chart, r, n);
  const bav: Record<string, number[]> = {};
  const pav: Record<string, Record<string, number[]>> = {};
  for (const owner of AV_REFERENCES) {
    bav[owner] = new Array(12).fill(0);
    pav[owner] = {};
    for (const ref of AV_REFERENCES) {
      const houses = (varahamihira && AV_VARAHAMIHIRA[owner]?.[ref]) || AV[owner][ref];
      const row = new Array(12).fill(0);
      for (const h of houses) row[(pos[ref] + h - 1) % 12] = 1;
      pav[owner][ref] = row;
      row.forEach((x, i) => (bav[owner][i] += x));
    }
  }
  const sav = new Array(12).fill(0);
  for (const g of SEVEN) bav[g].forEach((x, i) => (sav[i] += x));
  const occupied = Array.from({ length: 12 }, (_, s) => SEVEN.some((g) => pos[g] === s));
  const sodhita: Record<string, number[]> = {};
  const pinda: Record<string, { rasi: number; graha: number; sodhya: number }> = {};
  for (const g of SEVEN) {
    sodhita[g] = ekadhipatyaSodhana(trikonaSodhana(bav[g]), occupied);
    const rasi = sodhita[g].reduce((t, x, i) => t + x * RASI_MULTIPLIER[i], 0);
    const graha = SEVEN.reduce((t, p) => t + sodhita[g][pos[p]] * GRAHA_MULTIPLIER[p], 0);
    pinda[g] = { rasi, graha, sodhya: rasi + graha };
  }
  return { bav, pav, sav, sodhita, pinda };
}

// ---------------------------------------------------------------- shadbala

export interface Shadbala {
  graha: Graha;
  uchcha: number;
  saptavargaja: number;
  ojayugma: number;
  kendradi: number;
  drekkana: number;
  sthana: number;
  dig: number;
  natonnata: number;
  paksha: number;
  tribhaga: number;
  abda: number;
  masa: number;
  vara: number;
  hora: number;
  ayana: number;
  kala: number;
  cheshta: number;
  naisargika: number;
  drik: number;
  total: number;
  rupas: number;
  required: number;
  ratio: number;
  ishta: number;
  kashta: number;
}

const NAISARGIKA: Record<string, number> = { Sun: 60, Moon: 51.43, Mars: 17.14, Mercury: 25.7, Jupiter: 34.28, Venus: 42.85, Saturn: 8.57 };
const REQUIRED: Record<string, number> = { Sun: 300, Moon: 360, Mars: 300, Mercury: 420, Jupiter: 390, Venus: 330, Saturn: 300 };
const SAPTAVARGA = [1, 2, 3, 7, 9, 12, 30];
/** Points for great enemy, enemy, neutral, friend, great friend in saptavargaja bala; an own sign gives 30, the moolatrikona arc 45. */
const SAPTAVARGAJA_BY_RELATION = [1.875, 3.75, 7.5, 15, 22.5];
/** Moolatrikona arcs in the rasi chart (degrees of the zodiac, both ends included). */
const MOOLATRIKONA_ARC: Record<string, [number, number]> = { Sun: [120, 140], Moon: [34, 50], Mars: [0, 12], Mercury: [166, 170], Jupiter: [240, 250], Venus: [180, 195], Saturn: [300, 320] };
const DEBILITATION_POINT: Record<string, number> = { Sun: 190, Moon: 213, Mars: 118, Mercury: 345, Jupiter: 275, Venus: 177, Saturn: 20 };
const HORA_SEQUENCE: Graha[] = ["Saturn", "Jupiter", "Mars", "Sun", "Venus", "Mercury", "Moon"];
/** Offset of each planet's powerless point from the lagna: the 4th for Sun and Mars, the 10th for Moon and Venus, the 7th for Mercury and Jupiter, the lagna for Saturn. */
const DIG_WEAK_OFFSET: Record<string, number> = { Sun: 90, Moon: 270, Mars: 90, Mercury: 180, Jupiter: 180, Venus: 270, Saturn: 0 };
/** Declination in minutes of arc at 15-degree steps of the bhuja, used for ayana bala. */
const KRANTI_MINUTES = [0, 362, 703, 1002, 1238, 1388, 1440];
/**
 * Mean elements for cheshta bala (B.V. Raman's, epoch 1 January 1900 at the Ujjain meridian):
 * [longitude at epoch, daily motion, constant correction, correction per year since 1900].
 * For Mercury and Venus the element is the seeghrochcha and the mean planet is the mean Sun.
 */
const MEAN_SUN_1900: [number, number, number, number] = [257.4568, 0.98560265, 0, 0];
const CHESHTA_ELEMENTS: Record<string, [number, number, number, number]> = { Mars: [270.22, 0.524019, 0, 0], Mercury: [164.0, 4.092318, 6.67, -0.00133], Jupiter: [220.04, 0.083096, -3.33, -0.0067], Venus: [328.51, 1.602146, -5.0, -0.001], Saturn: [236.74, 0.033439, 5.0, 0.001] };
/** Arc between two longitudes folded into 0..180. */
const fold180 = (a: number, b: number): number => {
  const d = norm360(a - b);
  return d > 180 ? 360 - d : d;
};

/**
 * Natural benefics and malefics as used for the strengths. Jupiter and Venus are benefic; the Sun, Mars,
 * Saturn and the nodes malefic. The Moon is benefic when 90 degrees or more from the Sun. Mercury takes
 * the colour of its company: every planet within 15 degrees of conjunction or opposition counts +1 or -1
 * by its nature, and a special aspect of Mars, Jupiter or Saturn within 15 degrees counts three quarters;
 * Mercury is benefic when the sum is positive, or when it has no such company at all.
 */
export function strengthNatures(chart: Chart): Record<Graha, boolean> {
  const lon = (g: Graha) => chart.bodies[g].lon;
  const nature: Record<Graha, boolean> = { Sun: false, Moon: fold180(lon("Moon"), lon("Sun")) >= 90, Mars: false, Mercury: true, Jupiter: true, Venus: true, Saturn: false, Rahu: false, Ketu: false };
  const special: Partial<Record<Graha, [number, number]>> = { Mars: [90, 210], Jupiter: [120, 240], Saturn: [60, 270] };
  let sum = 0;
  let company = false;
  for (const g of GRAHAS) {
    if (g === "Mercury") continue;
    const d = norm360(lon("Mercury") - lon(g));
    const sign = nature[g] ? 1 : -1;
    if (d <= 15 || d >= 345 || (d >= 165 && d <= 195)) {
      company = true;
      sum += sign;
    }
    for (const at of special[g] ?? []) {
      if (d >= at - 15 && d <= at + 15) {
        company = true;
        sum += 0.75 * sign;
      }
    }
  }
  nature.Mercury = sum > 0 || (sum === 0 && !company);
  return nature;
}

/** Count of civil days used for the lords of the year, month and weekday; the day begins at sunrise. */
function shadbalaDayCount(chart: Chart): number {
  const local = chart.jd + chart.birth.tz / 24;
  const clockHours = (((local + 0.5) % 1) + 1) % 1 * 24;
  const isDay = chart.opts.weekdayAt6amLmt ? sixAmFrame(chart.birth, chart.jd, false).isDay : chart.panchanga.isDay;
  return Math.floor(local - 0.5) - 2037 - (clockHours < 12 && !isDay ? 1 : 0);
}
/** Planet (0 = Sun .. 6 = Saturn) that a count points to when reduced by sevens from the epoch's weekday. */
const lordOfCount = (count: number): Graha => SEVEN[((((count % 7) + 7) % 7 || 7) + 2) % 7];

/** Shadbala of the seven planets, component by component as the reference program computes it. */
export function shadbala(chart: Chart): Shadbala[] {
  const { jd, panchanga: p } = chart;
  const lagna = chart.bodies.Lagna.lon;
  const sun = chart.bodies.Sun.lon;
  const benefic = strengthNatures(chart);
  const elongation = fold180(chart.bodies.Moon.lon, sun);
  // Natonnata: the Sun's distance from the lower meridian in apparent time, nil at midnight and full at noon.
  // (The reference program measures an arc of the ecliptic from the point 90 degrees behind the lagna instead, which is not the time from midnight.)
  const sunTropical = planetPosition("Sun", jd, chart.opts.positions);
  const hourAngle = diff180(armc(jd, chart.birth.lon), equatorial(sunTropical.lon, sunTropical.lat, trueObliquity(jd)).ra);
  const dayStrength = (180 - Math.abs(hourAngle)) / 3;
  // Tribhaga: the ruler of the third of the day or night in which the birth falls.
  let tribhagaLord: Graha | null = null;
  let horaLord: Graha | null = null;
  const n = shadbalaDayCount(chart);
  const varaLord = lordOfCount(n);
  if (p.sunrise !== null && p.sunset !== null && p.nextSunrise !== null) {
    if (p.isDay) tribhagaLord = (["Mercury", "Sun", "Saturn"] as Graha[])[Math.floor((jd - p.sunrise) / ((p.sunset - p.sunrise) / 3)) % 3];
    else tribhagaLord = (["Moon", "Venus", "Mars"] as Graha[])[Math.floor((jd - p.sunset) / ((p.nextSunrise - p.sunset) / 3)) % 3];
    // Horas are whole clock hours from sunrise, starting with the lord of the weekday.
    horaLord = HORA_SEQUENCE[(HORA_SEQUENCE.indexOf(varaLord) + Math.floor((jd - p.sunrise) * 24)) % 7];
  }
  const abdaLord = lordOfCount(Math.floor(n / 360) * 3 + 1);
  const masaLord = lordOfCount(Math.floor(n / 30) * 2 + 1);
  // Days and years from 1 January 1900 at the Ujjain meridian, for the mean longitudes.
  const days = jd - 2415020.5 + 76 / 360;
  const years = chart.birth.year - 1900;
  const mean = ([l0, daily, c0, c1]: [number, number, number, number]) => norm360(l0 + daily * days + c0 + c1 * years);

  return SEVEN.map((g) => {
    const b = chart.bodies[g];
    const uchcha = fold180(b.lon, DEBILITATION_POINT[g]) / 3;
    let saptavargaja = 0;
    for (const v of SAPTAVARGA) {
      const [from, to] = MOOLATRIKONA_ARC[g];
      if (v === 1 && b.lon >= from && b.lon <= to) {
        saptavargaja += 45;
        continue;
      }
      const lord = signLord(signIn(chart, g, v));
      saptavargaja += lord === g ? 30 : SAPTAVARGAJA_BY_RELATION[compoundRelation(g, lord, b.sign, chart.bodies[lord].sign) + 2];
    }
    const femaleLike = g === "Moon" || g === "Venus";
    const ojayugma = (isOdd(b.sign) !== femaleLike ? 15 : 0) + (isOdd(signIn(chart, g, 9)) !== femaleLike ? 15 : 0);
    const house = houseFrom(chart.bodies.Lagna.sign, b.sign);
    const kendradi = [1, 4, 7, 10].includes(house) ? 60 : [2, 5, 8, 11].includes(house) ? 30 : 15;
    // Drekkana bala: male planets in the first third of a sign, neuters in the second, females in the third. (The reference program reads the D-3 sign, which fails under the other drekkana definitions.)
    const drekkana = Math.min(2, Math.floor(b.deg / 10)) === (femaleLike ? 2 : g === "Mercury" || g === "Saturn" ? 1 : 0) ? 15 : 0;
    const sthana = uchcha + saptavargaja + ojayugma + kendradi + drekkana;

    const dig = fold180(b.lon, lagna + DIG_WEAK_OFFSET[g]) / 3;

    const natonnata = g === "Mercury" ? 60 : g === "Sun" || g === "Jupiter" || g === "Venus" ? dayStrength : 60 - dayStrength;
    const paksha = (benefic[g] ? elongation / 3 : 60 - elongation / 3) * (g === "Moon" ? 2 : 1);
    const tribhaga = g === "Jupiter" || g === tribhagaLord ? 60 : 0;
    const abda = g === abdaLord ? 15 : 0;
    const masa = g === masaLord ? 30 : 0;
    const vara = g === varaLord ? 45 : 0;
    const hora = g === horaLord ? 60 : 0;
    // Ayana bala from the declination, taken from a table at 23 degrees of precession.
    // The tropical longitude. (The reference program adds a fixed 23 degrees instead of the ayanamsa.)
    const sayana = norm360(b.lon + chart.ayanamsa);
    let bhuja = sayana > 180 ? 360 - sayana : sayana;
    if (bhuja > 90) bhuja = 180 - bhuja;
    const step = Math.min(5, Math.floor(bhuja / 15));
    let kranti = (KRANTI_MINUTES[step] + ((bhuja - step * 15) * (KRANTI_MINUTES[step + 1] - KRANTI_MINUTES[step])) / 15) / 60;
    if (sayana >= 180) kranti = -kranti;
    if (g === "Moon" || g === "Saturn") kranti = -kranti;
    if (g === "Mercury") kranti = Math.abs(kranti);
    const ayana = (24 + kranti) * 1.25 * (g === "Sun" ? 2 : 1);
    const kala = natonnata + paksha + tribhaga + abda + masa + vara + hora + ayana;

    let cheshta: number;
    // The Sun's cheshta kendra is its tropical longitude plus 90 degrees. (The reference program adds a fixed 23 degrees for the ayanamsa.)
    if (g === "Sun") cheshta = fold180(b.lon + chart.ayanamsa + 90, 0) / 3;
    else if (g === "Moon") cheshta = elongation / 3;
    else {
      const inner = g === "Mercury" || g === "Venus";
      const seeghra = inner ? mean(CHESHTA_ELEMENTS[g]) : mean(MEAN_SUN_1900);
      const meanPlanet = inner ? mean(MEAN_SUN_1900) : mean(CHESHTA_ELEMENTS[g]);
      cheshta = fold180(seeghra, (meanPlanet + b.lon) / 2) / 3;
    }
    const naisargika = NAISARGIKA[g];
    let drik = 0;
    for (const o of SEVEN) {
      const v = drishtiValue(o, chart.bodies[o].lon, b.lon) / 4;
      drik += benefic[o] ? v : -v;
    }
    // The cheshta of the Sun and the Moon is shown but not counted in their totals.
    const total = sthana + dig + kala + (g === "Sun" || g === "Moon" ? 0 : cheshta) + naisargika + drik;
    return { graha: g, uchcha, saptavargaja, ojayugma, kendradi, drekkana, sthana, dig, natonnata, paksha, tribhaga, abda, masa, vara, hora, ayana, kala, cheshta, naisargika, drik, total, rupas: total / 60, required: REQUIRED[g] / 60, ratio: total / REQUIRED[g], ishta: Math.sqrt(uchcha * cheshta), kashta: Math.sqrt((60 - uchcha) * (60 - cheshta)) };
  });
}

export interface BhavaBala {
  house: number;
  sign: number;
  lord: Graha;
  lordBala: number;
  dig: number;
  drishti: number;
  total: number;
}
const BHAVA_STRONG_HOUSE = (sign: number, firstHalf: boolean): number => {
  if ([2, 5, 6, 10].includes(sign) || (sign === 8 && firstHalf)) return 1; // human signs
  if ([3, 11].includes(sign) || (sign === 9 && !firstHalf)) return 4; // water signs
  if (sign === 7) return 7; // insect sign
  return 10; // quadruped signs
};
/** Bhava bala of the twelve houses (equal houses from the lagna degree). */
export function bhavaBala(chart: Chart, sb = shadbala(chart)): BhavaBala[] {
  const lagna = chart.bodies.Lagna.lon;
  const benefic = strengthNatures(chart);
  return Array.from({ length: 12 }, (_, i) => {
    const mid = norm360(lagna + 30 * i);
    const sign = signOf(mid);
    const lord = signLord(sign);
    const lordBala = sb.find((r) => r.graha === lord)!.total;
    const strong = BHAVA_STRONG_HOUSE(sign, degInSign(mid) < 15);
    const away = Math.min((i + 1 - strong + 12) % 12, (strong - i - 1 + 12) % 12);
    const dig = 60 - away * 10;
    // Mercury and Jupiter aspect a house with full effect; the others add or take away a quarter by their nature.
    let drishti = 0;
    for (const g of SEVEN) {
      const v = drishtiValue(g, chart.bodies[g].lon, mid);
      drishti += g === "Mercury" || g === "Jupiter" ? v : benefic[g] ? v / 4 : -v / 4;
    }
    return { house: i + 1, sign, lord, lordBala, dig, drishti, total: lordBala + dig + drishti };
  });
}

// ---------------------------------------------------------------- vimsopaka and vaiseshikamsa

export const VARGA_SCHEMES: Record<string, Record<number, number>> = {
  Shadvarga: { 1: 6, 2: 2, 3: 4, 9: 5, 12: 2, 30: 1 },
  // Parasara's seven weights in the order of the vargas, the saptamsa fourth. (The reference program puts the saptamsa last, which leaves the navamsa with less weight than the dwadasamsa.)
  Saptavarga: { 1: 5, 2: 2, 3: 3, 7: 2.5, 9: 4.5, 12: 2, 30: 1 },
  Dasavarga: { 1: 3, 2: 1.5, 3: 1.5, 7: 1.5, 9: 1.5, 10: 1.5, 12: 1.5, 16: 1.5, 30: 1.5, 60: 5 },
  Shodasavarga: { 1: 3.5, 2: 1, 3: 1, 4: 0.5, 7: 0.5, 9: 3, 10: 0.5, 12: 0.5, 16: 2, 20: 0.5, 24: 0.5, 27: 0.5, 30: 1, 40: 0.5, 45: 0.5, 60: 4 },
};
/** Grade out of 20 by the compound relationship to the lord of the occupied sign, great enemy to great friend; an own sign earns 20. */
const VIMSOPAKA_BY_RELATION = [5, 7, 10, 15, 18];
const VAISESHIKAMSA: Record<string, string[]> = {
  Shadvarga: ["", "", "Kimsuka", "Vyanjana", "Chamara", "Chatra", "Kundala"],
  Saptavarga: ["", "", "Kimsuka", "Vyanjana", "Chamara", "Chatra", "Kundala", "Mukuta"],
  Dasavarga: ["", "", "Parijata", "Uttama", "Gopura", "Simhasana", "Paravata", "Devaloka", "Brahmaloka", "Airavata", "Sridhama"],
  Shodasavarga: ["", "", "Bhedaka", "Kusuma", "Nagapushpa", "Kanduka", "Kerala", "Kalpavriksha", "Chandanavana", "Poornachandra", "Uchchaisrava", "Dhanvantari", "Suryakanta", "Vidruma", "Indrasana", "Goloka", "Sri Vallabha"],
};

export interface VargaStrength {
  graha: Graha;
  vimsopaka: Record<string, number>;
  vaiseshikamsa: Record<string, { count: number; name: string }>;
}
/**
 * Vimsopaka bala (out of 20) and vaiseshikamsa in the four varga schemes. In each varga the planet is
 * graded only by how it stands with the lord of the sign it occupies there; exaltation and debilitation
 * earn no grade of their own. The vaiseshikamsa count takes own, exaltation and moolatrikona signs.
 */
export function vargaStrengths(chart: Chart): VargaStrength[] {
  return GRAHAS.map((g) => {
    const vimsopaka: Record<string, number> = {};
    const vaiseshikamsa: Record<string, { count: number; name: string }> = {};
    for (const [scheme, weights] of Object.entries(VARGA_SCHEMES)) {
      let total = 0;
      let count = 0;
      for (const [n, w] of Object.entries(weights)) {
        const d = dignity(chart, g, Number(n));
        const sign = signIn(chart, g, Number(n));
        const lord = signLord(sign);
        const grade = lord === g ? 20 : VIMSOPAKA_BY_RELATION[compoundRelation(g, lord, sign, signIn(chart, lord, Number(n))) + 2];
        total += (w * grade) / 20;
        // The nodes have moolatrikona signs of their own here: Rahu Virgo, Ketu Pisces.
        const nodeMoolatrikona = (g === "Rahu" && signIn(chart, g, Number(n)) === 5) || (g === "Ketu" && signIn(chart, g, Number(n)) === 11);
        if (d === "exalted" || d === "own" || d === "moolatrikona" || nodeMoolatrikona) count++;
      }
      vimsopaka[scheme] = total;
      vaiseshikamsa[scheme] = { count, name: VAISESHIKAMSA[scheme][count] ?? "" };
    }
    return { graha: g, vimsopaka, vaiseshikamsa };
  });
}

// ---------------------------------------------------------------- Tajaka strengths

/** Tajaka friendship: the Sun, Moon, Mars and Jupiter are friends of one another, and so are Mercury, Venus and Saturn; the two groups are enemies. */
const TAJAKA_GROUP: Record<string, number> = { Sun: 0, Moon: 0, Mars: 0, Jupiter: 0, Mercury: 1, Venus: 1, Saturn: 1 };
/** 2 for the planet itself, 1 for a friend, 0 for an enemy. */
export const tajakaRelation = (a: Graha, b: Graha): 0 | 1 | 2 => (a === b ? 2 : TAJAKA_GROUP[a] === TAJAKA_GROUP[b] ? 1 : 0);

/** The haddas: each sign in five unequal parts, given as the degree where a part ends and its lord. */
const HADDAS: [number, Graha][][] = [
  [[6, "Jupiter"], [12, "Venus"], [20, "Mercury"], [25, "Mars"], [30, "Saturn"]],
  [[8, "Venus"], [14, "Mercury"], [22, "Jupiter"], [27, "Saturn"], [30, "Mars"]],
  [[6, "Mercury"], [12, "Venus"], [17, "Jupiter"], [24, "Mars"], [30, "Saturn"]],
  [[7, "Mars"], [13, "Venus"], [19, "Mercury"], [26, "Jupiter"], [30, "Saturn"]],
  [[6, "Jupiter"], [11, "Venus"], [18, "Saturn"], [24, "Mercury"], [30, "Mars"]],
  [[7, "Mercury"], [17, "Venus"], [21, "Jupiter"], [28, "Mars"], [30, "Saturn"]],
  [[6, "Saturn"], [14, "Mercury"], [21, "Jupiter"], [28, "Venus"], [30, "Mars"]],
  [[7, "Mars"], [11, "Venus"], [19, "Mercury"], [24, "Jupiter"], [30, "Saturn"]],
  [[12, "Jupiter"], [17, "Venus"], [21, "Mercury"], [26, "Mars"], [30, "Saturn"]],
  [[7, "Mercury"], [14, "Jupiter"], [22, "Venus"], [26, "Saturn"], [30, "Mars"]],
  [[7, "Mercury"], [13, "Venus"], [20, "Jupiter"], [25, "Mars"], [30, "Saturn"]],
  [[12, "Venus"], [16, "Jupiter"], [19, "Mercury"], [28, "Mars"], [30, "Saturn"]],
];
/** Lord of the hadda a longitude falls in. */
export function haddaLord(lon: number): Graha {
  const x = norm360(lon);
  const parts = HADDAS[Math.floor(x / 30)];
  return (parts.find(([end]) => x % 30 < end) ?? parts[4])[1];
}

const PANCHA_GRADES = ["Weak", "Ordinary", "Powerful", "Very strong", "Extraordinary"];
const HARSHA_GRADES = ["Nil", "Little", "Average", "Full", "Excess"];
/** House (1..12) in which each planet gains the first part of Harsha bala. */
const HARSHA_HOUSE: Record<string, number> = { Sun: 9, Moon: 3, Mars: 6, Mercury: 1, Jupiter: 11, Venus: 5, Saturn: 12 };
const HARSHA_MALE = new Set(["Sun", "Mars", "Jupiter"]);

export interface TajakaStrength {
  graha: Graha;
  /** Pancha-vargeeya bala and its five parts: sign, exaltation, hadda, drekkana and navamsa. */
  kshetra: number;
  uchcha: number;
  hadda: number;
  haddaLord: Graha;
  drekkana: number;
  navamsa: number;
  pancha: number;
  panchaGrade: string;
  /** Dwadasa-vargeeya bala: in how many of the twelve charts D-1 to D-12 the planet is well placed. */
  dwadasa: number;
  /** Harsha bala (0 to 20) and which of its four parts were earned: place, dignity, gender of the house, time of day. */
  harsha: number;
  harshaGrade: string;
  harshaParts: [boolean, boolean, boolean, boolean];
}
/**
 * The three Tajaka strengths of the seven planets, as the reference program computes them for any chart.
 * Friendship is the Tajaka one (two groups); a planet's own sign counts above a friend's.
 */
export function tajakaStrengths(chart: Chart): TajakaStrength[] {
  return SEVEN.map((g) => {
    const b = chart.bodies[g];
    const relIn = (n: number) => tajakaRelation(g, signLord(signIn(chart, g, n)));
    const kshetra = [7.5, 15, 30][relIn(1)];
    const uchcha = fold180(b.lon, DEBILITATION_POINT[g]) / 9;
    const lord = haddaLord(b.lon);
    const hadda = [3.75, 7.5, 15][tajakaRelation(g, lord)];
    const drekkana = [2.5, 5, 10][relIn(3)];
    const navamsa = [1.25, 2.5, 5][relIn(9)];
    const pancha = (kshetra + uchcha + hadda + drekkana + navamsa) / 4;
    const exalted = EXALTATION[g].sign;
    let dwadasa = 0;
    for (let n = 1; n <= 12; n++) {
      const sign = signIn(chart, g, n);
      if (sign === exalted || (sign !== (exalted + 6) % 12 && relIn(n) !== 0)) dwadasa++;
    }
    const house = houseFrom(chart.bodies.Lagna.sign, b.sign);
    // Houses 4 to 6 and 10 to 12 are masculine, the others feminine; male planets also gain by day and female ones by night.
    const masculineHouse = Math.floor((house - 1) / 3) % 2 === 1;
    const male = HARSHA_MALE.has(g);
    const harshaParts: [boolean, boolean, boolean, boolean] = [house === HARSHA_HOUSE[g], signLord(b.sign) === g || b.sign === exalted, masculineHouse === male, chart.panchanga.isDay === male];
    const harsha = 5 * harshaParts.filter(Boolean).length;
    return { graha: g, kshetra, uchcha, hadda, haddaLord: lord, drekkana, navamsa, pancha, panchaGrade: PANCHA_GRADES[Math.min(4, Math.floor(pancha / 5))], dwadasa, harsha, harshaGrade: HARSHA_GRADES[harsha / 5], harshaParts };
  });
}
