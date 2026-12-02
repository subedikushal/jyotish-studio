/**
 * Time-based computations: daily and monthly panchanga, ephemeris, ingress / conjunction / station
 * searches, lunations, eclipses, transit analysis against a natal chart, KP sub lords and prasna numbers.
 */
import { Astronomy as A, Place, diff180, jdOf, julianDay, moonEvent, norm360, searchAngle, sunEvent, timeOf, weekdayOfJd } from "./astro.js";
import { GRAHAS, Graha, HORA_ORDER, LUNAR_MONTHS, NAK_LORDS, NAK_SPAN, NAKSHATRAS, WEEKDAY_LORDS, YOGAS, houseFrom, karanaName, nakshatraOf, signOf, tithiName } from "./base.js";
import { CalcOptions, Chart, grahaLongitude, lagnaLongitude } from "./chart.js";
import { taraOf } from "./points.js";
import { ashtakavarga } from "./strength.js";
import { varga } from "./vargas.js";

// ---------------------------------------------------------------- generic searches

/** Sidereal longitude of a graha or the lagna at `jd`. */
export const pointLongitude = (id: string, jd: number, opts: CalcOptions, place: Place): number => (id === "Lagna" ? lagnaLongitude(jd, place, opts) : grahaLongitude(id as Graha, jd, opts));
const STEP: Record<string, number> = { Lagna: 0.01, Moon: 0.25, Sun: 3, Mercury: 1, Venus: 2, Mars: 3, Jupiter: 5, Saturn: 5, Rahu: 5, Ketu: 5 };

/** Next (or previous) moment at which the integer-valued `index(jd)` changes. */
export function nextChange(index: (jd: number) => number, jdStart: number, direction: 1 | -1, step: number, maxDays: number): number | null {
  const i0 = index(jdStart);
  let a = jdStart;
  for (let d = step; d <= maxDays + step; d += step) {
    const b = jdStart + direction * d;
    if (index(b) !== i0) {
      let lo = a;
      let hi = b;
      for (let k = 0; k < 60 && Math.abs(hi - lo) > 1e-6; k++) {
        const mid = (lo + hi) / 2;
        if (index(mid) === i0) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    }
    a = b;
  }
  return null;
}

export type Division = "sign" | "nakshatra" | number;
const divisionIndex = (lon: number, division: Division, opts: CalcOptions): number => (division === "sign" ? signOf(lon) : division === "nakshatra" ? nakshatraOf(lon) : Math.floor(lon / 30) * 1000 + varga(lon, division, opts.varga).part);

/** When a graha or the lagna next changes sign, nakshatra or its division in the varga D-n. */
export function nextIngress(id: string, jdStart: number, direction: 1 | -1, opts: CalcOptions, place: Place, division: Division = "sign"): number | null {
  const fine = typeof division === "number" ? Math.max(1, division / 3) : division === "nakshatra" ? 2 : 1;
  return nextChange((jd) => divisionIndex(pointLongitude(id, jd, opts, place), division, opts), jdStart, direction, STEP[id] / fine, id === "Lagna" ? 2 : id === "Moon" ? 40 : 12000);
}

/** When two points are next separated by `angle` degrees (0 = conjunction, 180 = opposition, measured from b to a). */
export function nextAspect(a: string, b: string, angle: number, jdStart: number, direction: 1 | -1, opts: CalcOptions, place: Place): number | null {
  const step = Math.min(STEP[a], STEP[b]);
  return searchAngle((jd) => norm360(pointLongitude(a, jd, opts, place) - pointLongitude(b, jd, opts, place)), angle, jdStart, direction, step, a === "Moon" || b === "Moon" || a === "Lagna" || b === "Lagna" ? 40 : 30000);
}

/** When a planet next turns retrograde or direct. */
export function nextStation(g: Graha, jdStart: number, direction: 1 | -1, opts: CalcOptions): { jd: number; turns: "retrograde" | "direct" } | null {
  const speed = (jd: number) => diff180(grahaLongitude(g, jd + 0.05, opts), grahaLongitude(g, jd - 0.05, opts));
  const jd = nextChange((t) => (speed(t) < 0 ? 1 : 0), jdStart, direction, 2, 900);
  return jd === null ? null : { jd, turns: speed(jd + direction * 0.5) < 0 === (direction === 1) ? "retrograde" : "direct" };
}

/** Next or previous new moon (phase 0) or full moon (phase 180). */
export const nextLunation = (phase: 0 | 180, jdStart: number, direction: 1 | -1, opts: CalcOptions): number | null => searchAngle((jd) => norm360(grahaLongitude("Moon", jd, opts) - grahaLongitude("Sun", jd, opts)), phase, jdStart, direction, 0.5, 31);

/** Next or previous entry of the Sun into a sidereal sign. */
export const solarIngress = (sign: number, jdStart: number, direction: 1 | -1, opts: CalcOptions): number | null => searchAngle((jd) => grahaLongitude("Sun", jd, opts), sign * 30, jdStart, direction, 3, 370);

export interface EclipseEvent {
  kind: string;
  /** Moment of maximum eclipse. */
  peak: number;
  start?: number;
  end?: number;
  obscuration?: number;
}
/** Eclipses before and after `jd`: lunar, solar anywhere on Earth, and solar visible from `place`. */
export function eclipsesAround(jd: number, place: Place): { lunar: [EclipseEvent, EclipseEvent]; solarGlobal: [EclipseEvent, EclipseEvent]; solarLocal: [EclipseEvent | null, EclipseEvent | null] } {
  const lunarOf = (e: A.LunarEclipseInfo): EclipseEvent => {
    // A penumbral eclipse has no partial phase; report its penumbral phase instead.
    const half = (e.sd_partial > 0 ? e.sd_partial : e.sd_penum) / 1440;
    return { kind: `Lunar (${e.kind})`, peak: jdOf(e.peak), start: jdOf(e.peak) - half, end: jdOf(e.peak) + half, obscuration: e.obscuration };
  };
  const globalOf = (e: A.GlobalSolarEclipseInfo): EclipseEvent => ({ kind: `Solar (${e.kind})`, peak: jdOf(e.peak), obscuration: e.obscuration });
  const localOf = (e: A.LocalSolarEclipseInfo): EclipseEvent => ({ kind: `Solar at this place (${e.kind})`, peak: jdOf(e.peak.time), start: jdOf(e.partial_begin.time), end: jdOf(e.partial_end.time), obscuration: e.obscuration });
  /** Last event before `jd` and first event after it. Local solar eclipses can be years apart, so the look-back widens. */
  const around = <T>(first: (t: A.AstroTime) => T, peak: (e: T) => number): [T | null, T] => {
    for (const back of [400, 1500, 4000, 9000]) {
      let prev = first(timeOf(jd - back));
      if (peak(prev) >= jd) continue;
      for (let i = 0; i < 80; i++) {
        const next = first(timeOf(peak(prev) + 10));
        if (peak(next) >= jd) return [prev, next];
        prev = next;
      }
    }
    return [null, first(timeOf(jd))];
  };
  const lunar = around((t) => A.SearchLunarEclipse(t), (e) => jdOf(e.peak)).map((e) => lunarOf(e!)) as [EclipseEvent, EclipseEvent];
  const solarGlobal = around((t) => A.SearchGlobalSolarEclipse(t), (e) => jdOf(e.peak)).map((e) => globalOf(e!)) as [EclipseEvent, EclipseEvent];
  const obs = new A.Observer(place.lat, place.lon, place.alt ?? 0);
  let solarLocal: [EclipseEvent | null, EclipseEvent | null] = [null, null];
  try {
    const [before, after] = around((t) => A.SearchLocalSolarEclipse(t, obs), (e) => jdOf(e.peak.time));
    solarLocal = [before ? localOf(before) : null, localOf(after)];
  } catch {
    solarLocal = [null, null];
  }
  return { lunar, solarGlobal, solarLocal };
}

// ---------------------------------------------------------------- panchanga

export interface Running {
  index: number;
  name: string;
  /** Moment the element ends; null if it could not be found. */
  end: number | null;
}
export interface DayPanchanga {
  year: number;
  month: number;
  day: number;
  weekday: number;
  sunrise: number | null;
  sunset: number | null;
  nextSunrise: number | null;
  moonrise: number | null;
  moonset: number | null;
  tithis: Running[];
  nakshatras: Running[];
  yogas: Running[];
  karanas: Running[];
  rahuKala: [number, number] | null;
  gulikaKala: [number, number] | null;
  yamaganda: [number, number] | null;
  sunSign: number;
  moonSign: number;
  moonSignChange: number | null;
  lunarMonth: string;
  adhika: boolean;
  horas: { lord: Graha; start: number }[];
}

function runningElements(angle: (jd: number) => number, span: number, count: number, name: (i: number) => string, from: number, until: number, step: number): Running[] {
  const out: Running[] = [];
  let t = from;
  for (let k = 0; k < 4; k++) {
    const index = Math.floor(norm360(angle(t)) / span) % count;
    const end = searchAngle(angle, ((index + 1) % count) * span, t, 1, step, 3);
    out.push({ index, name: name(index), end });
    if (end === null || end >= until) break;
    t = end + 1e-4;
  }
  return out;
}

const RAHU_PART = [8, 2, 7, 5, 6, 4, 3];
const YAMA_PART = [5, 4, 3, 2, 1, 7, 6];
const GULIKA_PART = [7, 6, 5, 4, 3, 2, 1];

/** Panchanga of the civil date at a place: the Vedic day that begins at that date's sunrise. */
export function dayPanchanga(year: number, month: number, day: number, place: Place, tz: number, opts: CalcOptions): DayPanchanga {
  const midnight = julianDay(year, month, day, 0) - tz / 24;
  const sunrise = sunEvent(1, midnight, place, opts.sunrise, 1.5, opts.positions);
  const sunset = sunrise === null ? null : sunEvent(-1, sunrise, place, opts.sunrise, 1.5, opts.positions);
  const nextSunrise = sunrise === null ? null : sunEvent(1, sunrise + 0.3, place, opts.sunrise, 1.5, opts.positions);
  const from = sunrise ?? midnight + 0.25;
  const until = nextSunrise ?? from + 1;
  const sun = (jd: number) => grahaLongitude("Sun", jd, opts);
  const moon = (jd: number) => grahaLongitude("Moon", jd, opts);
  const elong = (jd: number) => norm360(moon(jd) - sun(jd));
  const weekday = weekdayOfJd(julianDay(year, month, day, 12));
  const part = (table: number[]): [number, number] | null => (sunrise !== null && sunset !== null ? [sunrise + ((table[weekday] - 1) * (sunset - sunrise)) / 8, sunrise + (table[weekday] * (sunset - sunrise)) / 8] : null);
  const prevNew = nextLunation(0, from, -1, opts);
  const nextNew = nextLunation(0, from, 1, opts);
  const monthSign = prevNew === null ? signOf(sun(from)) : signOf(sun(prevNew));
  const first = HORA_ORDER.indexOf(WEEKDAY_LORDS[weekday]);
  return {
    year,
    month,
    day,
    weekday,
    sunrise,
    sunset,
    nextSunrise,
    moonrise: moonEvent(1, midnight, place, 1.2),
    moonset: moonEvent(-1, midnight, place, 1.2),
    tithis: runningElements(elong, 12, 30, tithiName, from, until, 0.25),
    nakshatras: runningElements(moon, NAK_SPAN, 27, (i) => NAKSHATRAS[i], from, until, 0.25),
    yogas: runningElements((jd) => norm360(sun(jd) + moon(jd)), NAK_SPAN, 27, (i) => YOGAS[i], from, until, 0.25),
    karanas: runningElements(elong, 6, 60, karanaName, from, until, 0.1),
    rahuKala: part(RAHU_PART),
    gulikaKala: part(GULIKA_PART),
    yamaganda: part(YAMA_PART),
    sunSign: signOf(sun(from)),
    moonSign: signOf(moon(from)),
    moonSignChange: (() => {
      const t = nextChange((jd) => signOf(moon(jd)), from, 1, 0.25, 3);
      return t !== null && t < until ? t : null;
    })(),
    lunarMonth: LUNAR_MONTHS[(monthSign + 1) % 12],
    adhika: prevNew !== null && nextNew !== null && signOf(sun(prevNew)) === signOf(sun(nextNew)),
    horas: Array.from({ length: 24 }, (_, i) => ({ lord: HORA_ORDER[(first + i) % 7], start: from + ((until - from) * i) / 24 })),
  };
}

export const daysInMonth = (year: number, month: number): number => Math.round(julianDay(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1) - julianDay(year, month, 1));
export const monthPanchanga = (year: number, month: number, place: Place, tz: number, opts: CalcOptions): DayPanchanga[] => Array.from({ length: daysInMonth(year, month) }, (_, i) => dayPanchanga(year, month, i + 1, place, tz, opts));

/** Sidereal longitudes of the nine grahas at local midnight of a civil day. */
export function dayEphemeris(year: number, month: number, day: number, tz: number, opts: CalcOptions): { day: number; jd: number; lon: Record<Graha, number>; retro: Record<Graha, boolean> } {
  const jd = julianDay(year, month, day, 0) - tz / 24;
  const lon = {} as Record<Graha, number>;
  const retro = {} as Record<Graha, boolean>;
  for (const g of GRAHAS) {
    lon[g] = grahaLongitude(g, jd, opts);
    retro[g] = diff180(grahaLongitude(g, jd + 0.5, opts), lon[g]) < 0;
  }
  return { day, jd, lon, retro };
}
/** Sidereal longitudes of the nine grahas at local midnight for each day of a month. */
export const monthEphemeris = (year: number, month: number, tz: number, opts: CalcOptions): { day: number; jd: number; lon: Record<Graha, number>; retro: Record<Graha, boolean> }[] => Array.from({ length: daysInMonth(year, month) }, (_, i) => dayEphemeris(year, month, i + 1, tz, opts));

/** Sign and nakshatra changes of the nine grahas during a month. */
export const monthMovements = (year: number, month: number, tz: number, opts: CalcOptions, place: Place): { jd: number; graha: Graha; what: string }[] => movementsBetween(julianDay(year, month, 1, 0) - tz / 24, julianDay(year, month, 1, 0) - tz / 24 + daysInMonth(year, month), opts, place);
/** Sign and nakshatra changes of the nine grahas between two moments. */
export function movementsBetween(start: number, end: number, opts: CalcOptions, place: Place): { jd: number; graha: Graha; what: string }[] {
  const out: { jd: number; graha: Graha; what: string }[] = [];
  for (const g of GRAHAS) {
    for (const division of ["sign", "nakshatra"] as const) {
      let t = start;
      for (let k = 0; k < 40; k++) {
        const next = nextIngress(g, t, 1, opts, place, division);
        if (next === null || next >= end) break;
        const lon = grahaLongitude(g, next + 0.01, opts);
        out.push({ jd: next, graha: g, what: division === "sign" ? `enters ${["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"][signOf(lon)]}` : `enters ${NAKSHATRAS[nakshatraOf(lon)]}` });
        t = next + 0.02;
      }
    }
  }
  return out.sort((a, b) => a.jd - b.jd);
}

// ---------------------------------------------------------------- transits against a natal chart

const VEDHA: Record<string, [number[], number[]]> = {
  Sun: [[3, 6, 10, 11], [9, 12, 4, 5]],
  Moon: [[1, 3, 6, 7, 10, 11], [5, 9, 12, 2, 4, 8]],
  Mars: [[3, 6, 11], [12, 9, 5]],
  Mercury: [[2, 4, 6, 8, 10, 11], [5, 3, 9, 1, 8, 12]],
  Jupiter: [[2, 5, 7, 9, 11], [12, 4, 3, 10, 8]],
  Venus: [[1, 2, 3, 4, 5, 8, 9, 11, 12], [8, 7, 1, 10, 9, 5, 11, 6, 3]],
  Saturn: [[3, 6, 11], [12, 9, 5]],
  Rahu: [[3, 6, 11], [12, 9, 5]],
  Ketu: [[3, 6, 11], [12, 9, 5]],
};
const MURTHI = ["", "Swarna (gold)", "Rajata (silver)", "Tamra (copper)", "Loha (iron)", "Rajata (silver)", "Swarna (gold)", "Tamra (copper)", "Loha (iron)", "Rajata (silver)", "Tamra (copper)", "Swarna (gold)", "Loha (iron)"];

export interface TransitRow {
  graha: Graha;
  lon: number;
  retrograde: boolean;
  houseFromLagna: number;
  houseFromMoon: number;
  nakshatra: number;
  tara: number;
  /** Bindus the planet has in the transit sign in its own natal ashtakavarga (nodes: null). */
  bindus: number | null;
  sav: number;
  favourable: boolean;
  /** Planets obstructing a favourable transit: every graha standing in the vedha place. The nodes suffer no vedha, though they cause it. */
  vedhaBy: Graha[];
  murthi: string;
}
/** Transit positions at `jd` judged against a natal chart: houses, tara, ashtakavarga, vedha and murthi. */
export function transitTable(natal: Chart, jd: number, place: Place): TransitRow[] {
  const opts = natal.opts;
  const av = ashtakavarga(natal);
  const moonSign = natal.bodies.Moon.sign;
  const lon = Object.fromEntries(GRAHAS.map((g) => [g, grahaLongitude(g, jd, opts)])) as Record<Graha, number>;
  return GRAHAS.map((g) => {
    const sign = signOf(lon[g]);
    const fromMoon = houseFrom(moonSign, sign);
    const [good, vedha] = VEDHA[g];
    const k = good.indexOf(fromMoon);
    let vedhaBy: Graha[] = [];
    if (k >= 0 && g !== "Rahu" && g !== "Ketu") vedhaBy = GRAHAS.filter((o) => o !== g && houseFrom(moonSign, signOf(lon[o])) === vedha[k] && !((g === "Sun" && o === "Saturn") || (g === "Saturn" && o === "Sun") || (g === "Moon" && o === "Mercury") || (g === "Mercury" && o === "Moon")));
    // Murthi is judged from the Moon's place at the moment the planet entered its present sign.
    const entered = nextIngress(g, jd, -1, opts, place, "sign");
    const moonThen = entered === null ? fromMoon : houseFrom(moonSign, signOf(grahaLongitude("Moon", entered, opts)));
    return { graha: g, lon: lon[g], retrograde: diff180(grahaLongitude(g, jd + 0.5, opts), lon[g]) < 0, houseFromLagna: houseFrom(natal.bodies.Lagna.sign, sign), houseFromMoon: fromMoon, nakshatra: nakshatraOf(lon[g]), tara: taraOf(nakshatraOf(lon[g]), natal.bodies.Moon.nakshatra), bindus: av.bav[g] ? av.bav[g][sign] : null, sav: av.sav[sign], favourable: k >= 0, vedhaBy, murthi: MURTHI[moonThen] };
  });
}

// ---------------------------------------------------------------- KP

const VIMSOTTARI_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
/** Nakshatra lord followed by `levels - 1` levels of sub lords (sub, prati-sub, sookshma, prana, deha). */
export function kpLords(lon: number, levels = 6): Graha[] {
  const x = norm360(lon);
  let lord = nakshatraOf(x) % 9;
  let start = nakshatraOf(x) * NAK_SPAN;
  let span = NAK_SPAN;
  const out: Graha[] = [NAK_LORDS[lord]];
  for (let level = 1; level < levels; level++) {
    let acc = start;
    for (let k = 0; k < 9; k++) {
      const i = (lord + k) % 9;
      const width = (span * VIMSOTTARI_YEARS[i]) / 120;
      if (x < acc + width || k === 8) {
        lord = i;
        start = acc;
        span = width;
        break;
      }
      acc += width;
    }
    out.push(NAK_LORDS[lord]);
  }
  return out;
}

/** The 249 KP divisions of the zodiac: each nakshatra's nine subs, split where a sub crosses a sign boundary. */
export function kpTable(): { number: number; start: number; end: number; starLord: Graha; subLord: Graha }[] {
  const out: { number: number; start: number; end: number; starLord: Graha; subLord: Graha }[] = [];
  for (let nak = 0; nak < 27; nak++) {
    let acc = nak * NAK_SPAN;
    for (let k = 0; k < 9; k++) {
      const i = ((nak % 9) + k) % 9;
      const end = acc + (NAK_SPAN * VIMSOTTARI_YEARS[i]) / 120;
      const boundary = (Math.floor(acc / 30 + 1e-9) + 1) * 30;
      const pieces = end > boundary + 1e-9 ? [[acc, boundary], [boundary, end]] : [[acc, end]];
      for (const [s, e] of pieces) out.push({ number: out.length + 1, start: s, end: e, starLord: NAK_LORDS[nak % 9], subLord: NAK_LORDS[i] });
      acc = end;
    }
  }
  return out;
}

/** Prasna lagna from a number: 1..108 (navamsas), 1..249 (KP subs) or 1..1800 (minutes of a sign pair). */
export function prasnaLagna(number: number, scheme: 108 | 249 | 1800): number {
  if (scheme === 108) return (number - 1) * (30 / 9) + 30 / 18;
  if (scheme === 249) {
    const row = kpTable()[Math.max(0, Math.min(248, number - 1))];
    return (row.start + row.end) / 2;
  }
  return (number - 1) * 0.2 + 0.1;
}
