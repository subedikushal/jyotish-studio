/**
 * The kundali as an astrologer reads it off: the birth details a kundali lists, the twelve houses with
 * their lords, occupants and aspects, the conditions commonly noted (Mangal dosha, Kaal Sarpa, Sade Sati)
 * and the Vimsottari periods with the houses each lord rules and occupies. These are facts of the chart
 * and nothing else: what they mean is for the astrologer to say, so no interpretation is written here.
 */
import { norm360 } from "./astro.js";
import { Dignity, GRAHAS, Graha, SEVEN, WEEKDAYS, YOGAS, houseFrom, karanaName, nakshatraLord, signLord, signOf, tithiName } from "./base.js";
import { Chart, grahaLongitude, houseOf, signIn } from "./chart.js";
import { DEFAULT_DASA_OPTIONS, DasaOptions, Period, dasaSystem, runningPeriods } from "./dasas.js";
import { kootaTraits } from "./matching.js";
import { aspectsSign, dignity } from "./points.js";
import { ashtakavarga } from "./strength.js";

// ---------------------------------------------------------------- birth details

/** Syllables that begin a name, for the four quarters of each star (the Avakahada chakra). */
export const NAME_SYLLABLES: string[][] = [
  ["Chu", "Che", "Cho", "La"], ["Li", "Lu", "Le", "Lo"], ["A", "I", "U", "E"], ["O", "Va", "Vi", "Vu"], ["Ve", "Vo", "Ka", "Ki"], ["Ku", "Gha", "Nga", "Chha"], ["Ke", "Ko", "Ha", "Hi"], ["Hu", "He", "Ho", "Da"], ["Di", "Du", "De", "Do"],
  ["Ma", "Mi", "Mu", "Me"], ["Mo", "Ta", "Ti", "Tu"], ["Te", "To", "Pa", "Pi"], ["Pu", "Sha", "Na", "Tha"], ["Pe", "Po", "Ra", "Ri"], ["Ru", "Re", "Ro", "Ta"], ["Ti", "Tu", "Te", "To"], ["Na", "Ni", "Nu", "Ne"], ["No", "Ya", "Yi", "Yu"],
  ["Ye", "Yo", "Bha", "Bhi"], ["Bhu", "Dha", "Pha", "Dha"], ["Bhe", "Bho", "Ja", "Ji"], ["Khi", "Khu", "Khe", "Kho"], ["Ga", "Gi", "Gu", "Ge"], ["Go", "Sa", "Si", "Su"], ["Se", "So", "Da", "Di"], ["Du", "Tha", "Jha", "Na"], ["De", "Do", "Cha", "Chi"],
];
export const NAME_SYLLABLES_DEVANAGARI: string[][] = [
  ["चू", "चे", "चो", "ला"], ["ली", "लू", "ले", "लो"], ["अ", "ई", "उ", "ए"], ["ओ", "वा", "वी", "वू"], ["वे", "वो", "का", "की"], ["कू", "घ", "ङ", "छ"], ["के", "को", "हा", "ही"], ["हू", "हे", "हो", "डा"], ["डी", "डू", "डे", "डो"],
  ["मा", "मी", "मू", "मे"], ["मो", "टा", "टी", "टू"], ["टे", "टो", "पा", "पी"], ["पू", "ष", "ण", "ठ"], ["पे", "पो", "रा", "री"], ["रू", "रे", "रो", "ता"], ["ती", "तू", "ते", "तो"], ["ना", "नी", "नू", "ने"], ["नो", "या", "यी", "यू"],
  ["ये", "यो", "भा", "भी"], ["भू", "धा", "फा", "ढा"], ["भे", "भो", "जा", "जी"], ["खी", "खू", "खे", "खो"], ["गा", "गी", "गू", "गे"], ["गो", "सा", "सी", "सू"], ["से", "सो", "दा", "दी"], ["दू", "थ", "झ", "ञ"], ["दे", "दो", "चा", "ची"],
];
/** Stars at the junctions of water and fire signs, whose births are called gandamoola. */
const GANDAMOOLA = [0, 8, 9, 17, 18, 26];

export interface JanmaDetails {
  lagna: number;
  lagnaLord: Graha;
  /** The Moon's sign. */
  rashi: number;
  rashiLord: Graha;
  sunSign: number;
  nakshatra: number;
  pada: number;
  nakshatraLord: Graha;
  syllable: string;
  syllableDevanagari: string;
  tithi: string;
  paksha: "Shukla" | "Krishna";
  weekday: string;
  yoga: string;
  karana: string;
  varna: string;
  vashya: string;
  yoni: string;
  gana: string;
  nadi: string;
  gandamoola: boolean;
  dayBirth: boolean;
}
/** The details a kundali opens with. */
export function janmaDetails(chart: Chart): JanmaDetails {
  const moon = chart.bodies.Moon;
  const p = chart.panchanga;
  return {
    lagna: chart.bodies.Lagna.sign,
    lagnaLord: signLord(chart.bodies.Lagna.sign),
    rashi: moon.sign,
    rashiLord: signLord(moon.sign),
    sunSign: chart.bodies.Sun.sign,
    nakshatra: moon.nakshatra,
    pada: moon.pada,
    nakshatraLord: nakshatraLord(moon.nakshatra),
    syllable: NAME_SYLLABLES[moon.nakshatra][moon.pada - 1],
    syllableDevanagari: NAME_SYLLABLES_DEVANAGARI[moon.nakshatra][moon.pada - 1],
    tithi: tithiName(p.tithi),
    paksha: p.tithi < 15 ? "Shukla" : "Krishna",
    weekday: WEEKDAYS[p.weekday],
    yoga: YOGAS[p.yoga],
    karana: karanaName(p.karana),
    ...kootaTraits(moon.lon),
    gandamoola: GANDAMOOLA.includes(moon.nakshatra),
    dayBirth: p.isDay,
  };
}

// ---------------------------------------------------------------- the twelve houses

/** Names of the twelve bhavas as Parasara gives them. */
export const BHAVA_NAMES = ["Tanu", "Dhana", "Sahaja", "Bandhu", "Putra", "Ari", "Yuvati", "Randhra", "Dharma", "Karma", "Labha", "Vyaya"] as const;

export interface HouseRow {
  house: number;
  name: string;
  sign: number;
  lord: Graha;
  lordHouse: number;
  lordSign: number;
  lordDignity: Dignity;
  occupants: Graha[];
  /** Grahas outside the house that cast their full graha drishti on it. */
  aspectedBy: Graha[];
  /** Points of the sign in the sarvashtakavarga (337 over the twelve signs). */
  points: number;
}
/** The twelve houses from the lagna: the sign on each, where its lord stands, what occupies it and what aspects it. */
export function houseTable(chart: Chart): HouseRow[] {
  const sav = ashtakavarga(chart).sav;
  const lagna = chart.bodies.Lagna.sign;
  return BHAVA_NAMES.map((name, i) => {
    const sign = (lagna + i) % 12;
    const lord = signLord(sign);
    return { house: i + 1, name, sign, lord, lordHouse: houseOf(chart, lord), lordSign: signIn(chart, lord), lordDignity: dignity(chart, lord), occupants: GRAHAS.filter((g) => signIn(chart, g) === sign), aspectedBy: GRAHAS.filter((g) => signIn(chart, g) !== sign && aspectsSign(chart, g, sign)), points: sav[sign] };
  });
}

// ---------------------------------------------------------------- conditions commonly noted

const MANGAL_HOUSES = [1, 2, 4, 7, 8, 12];
/** Mangal dosha: Mars in the 1st, 2nd, 4th, 7th, 8th or 12th, counted from the lagna, from the Moon and from Venus. */
export function mangalDosha(chart: Chart): { from: "Lagna" | "Moon" | "Venus"; house: number; present: boolean }[] {
  const mars = chart.bodies.Mars.sign;
  return (["Lagna", "Moon", "Venus"] as const).map((from) => {
    const house = houseFrom(chart.bodies[from].sign, mars);
    return { from, house, present: MANGAL_HOUSES.includes(house) };
  });
}
/** Kaal Sarpa: all seven grahas on one side of the line from Rahu to Ketu. */
export function kaalSarpa(chart: Chart): { present: boolean; side: "from Rahu to Ketu" | "from Ketu to Rahu" | null } {
  const rahu = chart.bodies.Rahu.lon;
  const arcs = SEVEN.map((g) => norm360(chart.bodies[g].lon - rahu));
  if (arcs.every((a) => a < 180)) return { present: true, side: "from Rahu to Ketu" };
  if (arcs.every((a) => a > 180)) return { present: true, side: "from Ketu to Rahu" };
  return { present: false, side: null };
}

export type SaturnPhase = "Sade Sati" | "Dhaiya (4th from the Moon)" | "Dhaiya (8th from the Moon)";
const phaseOf = (house: number): SaturnPhase | null => (house === 12 || house === 1 || house === 2 ? "Sade Sati" : house === 4 ? "Dhaiya (4th from the Moon)" : house === 8 ? "Dhaiya (8th from the Moon)" : null);
/** Where Saturn stands from the natal Moon at a moment, and the phase it makes: Sade Sati in the 12th, 1st and 2nd (its first, middle and last parts), dhaiya in the 4th and 8th. */
export function saturnFromMoon(chart: Chart, jd: number): { house: number; sign: number; phase: SaturnPhase | null; part: "first" | "middle" | "last" | null } {
  const sign = signOf(grahaLongitude("Saturn", jd, chart.opts));
  const house = houseFrom(chart.bodies.Moon.sign, sign);
  return { house, sign, phase: phaseOf(house), part: house === 12 ? "first" : house === 1 ? "middle" : house === 2 ? "last" : null };
}
/**
 * Spans of Sade Sati and dhaiya over `years` from birth. Saturn's short returns to the sign behind,
 * while retrograde, do not break a span.
 */
export function saturnPeriods(chart: Chart, years = 100): { phase: SaturnPhase; start: number; end: number }[] {
  const moon = chart.bodies.Moon.sign;
  const at = (jd: number) => phaseOf(houseFrom(moon, signOf(grahaLongitude("Saturn", jd, chart.opts))));
  const cross = (a: number, b: number): number => {
    const before = at(a);
    for (let i = 0; i < 26; i++) {
      const mid = (a + b) / 2;
      if (at(mid) === before) a = mid;
      else b = mid;
    }
    return (a + b) / 2;
  };
  const out: { phase: SaturnPhase; start: number; end: number }[] = [];
  const step = 12;
  const end = chart.jd + years * 365.25;
  let t = chart.jd;
  let phase = at(t);
  let start = t;
  for (let next = t + step; next <= end + step; next += step) {
    const now = at(next);
    if (now !== phase) {
      const when = cross(next - step, next);
      if (phase) out.push({ phase, start, end: when });
      phase = now;
      start = when;
    }
    t = next;
  }
  if (phase) out.push({ phase, start, end: t });
  // Join the pieces of one span that a retrograde return to the previous sign separates (under 300 days apart; whole spans are years apart).
  const joined: typeof out = [];
  for (const p of out) {
    const last = joined.filter((x) => x.phase === p.phase).at(-1);
    if (last && p.start - last.end < 300) last.end = p.end;
    else joined.push({ ...p });
  }
  return joined.sort((a, b) => a.start - b.start);
}

// ---------------------------------------------------------------- the Vimsottari periods

/** Where the lord of a period stands in the chart. */
export interface PeriodFacts {
  period: Period;
  lord: Graha;
  /** Houses whose signs the lord owns (none for Rahu and Ketu). */
  rules: number[];
  house: number;
  sign: number;
  dignity: Dignity;
  /** For Rahu and Ketu: the lord of the sign they stand in. */
  dispositor: Graha | null;
}
/** The houses a period's lord rules and the house and sign it occupies. */
export function periodFacts(chart: Chart, period: Period): PeriodFacts | null {
  if (!(GRAHAS as readonly string[]).includes(period.lord)) return null;
  const lord = period.lord as Graha;
  const lagna = chart.bodies.Lagna.sign;
  const node = lord === "Rahu" || lord === "Ketu";
  const sign = signIn(chart, lord);
  return { period, lord, rules: node ? [] : Array.from({ length: 12 }, (_, i) => i + 1).filter((h) => signLord((lagna + h - 1) % 12) === lord), house: houseOf(chart, lord), sign, dignity: dignity(chart, lord), dispositor: node ? signLord(sign) : null };
}
/** The Vimsottari periods running at `jd` (mahadasha, antardasha, pratyantardasha). */
export function runningPeriodFacts(chart: Chart, jd: number, options: DasaOptions = DEFAULT_DASA_OPTIONS): PeriodFacts[] {
  return runningPeriods(chart, dasaSystem("vimsottari"), options, jd, 3).map((p) => periodFacts(chart, p)).filter((x): x is PeriodFacts => x !== null);
}
/** Mahadashas of the Vimsottari dasha with the age at which each begins and ends. */
export function lifePeriods(chart: Chart, options: DasaOptions = DEFAULT_DASA_OPTIONS): { period: Period; facts: PeriodFacts | null; ageFrom: number; ageTo: number }[] {
  return dasaSystem("vimsottari").periods(chart, options).filter((p) => p.end > chart.jd).map((p) => ({ period: p, facts: periodFacts(chart, p), ageFrom: Math.max(0, (p.start - chart.jd) / 365.2564), ageTo: (p.end - chart.jd) / 365.2564 }));
}
