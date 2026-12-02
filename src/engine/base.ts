/** Shared vocabulary of the engine: signs, grahas, nakshatras, dignities, relationships, formatting. */
import { norm360 } from "./astro.js";

export const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"] as const;
export const SIGN_ABBR = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"] as const;
export const SIGN_SANSKRIT = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrischika", "Dhanus", "Makara", "Kumbha", "Meena"] as const;

/** The nine grahas in the order the reference program uses internally: weekday order, then the nodes. */
export const GRAHAS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const;
export type Graha = (typeof GRAHAS)[number];
export const SEVEN = GRAHAS.slice(0, 7) as readonly Graha[];
export const GRAHA_ABBR: Record<string, string> = { Sun: "Su", Moon: "Mo", Mars: "Ma", Mercury: "Me", Jupiter: "Ju", Venus: "Ve", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke", Lagna: "As", Uranus: "Ur", Neptune: "Ne", Pluto: "Pl" };
export const GRAHA_SANSKRIT: Record<Graha, string> = { Sun: "Surya", Moon: "Chandra", Mars: "Mangala", Mercury: "Budha", Jupiter: "Guru", Venus: "Sukra", Saturn: "Sani", Rahu: "Rahu", Ketu: "Ketu" };

export const NAKSHATRAS = ["Aswini", "Bharani", "Krittika", "Rohini", "Mrigasira", "Ardra", "Punarvasu", "Pushya", "Aslesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Visakha", "Anuradha", "Jyeshtha", "Moola", "Purva Ashadha", "Uttara Ashadha", "Sravana", "Dhanishtha", "Satabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"] as const;
export const NAK_SPAN = 360 / 27;
/** Vimsottari lords of the nakshatras, starting from Aswini. */
export const NAK_LORDS: Graha[] = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];
export const nakshatraLord = (nak: number): Graha => NAK_LORDS[nak % 9];
/** Starts of the 28 stars when Abhijit is counted: Uttarashadha ends at 276°40′ and Abhijit at 280°53′40″. */
export const STAR28_START = [...Array.from({ length: 21 }, (_, i) => i * NAK_SPAN), 276 + 40 / 60, 280 + 53 / 60 + 40 / 3600, ...Array.from({ length: 5 }, (_, i) => (22 + i) * NAK_SPAN)];
export const STAR28_NAMES = [...NAKSHATRAS.slice(0, 21), "Abhijit", ...NAKSHATRAS.slice(21)];
/** Lords of the 28 stars: the Vimsottari lords, with Abhijit given to the Sun. */
export const STAR28_LORDS: Graha[] = [...Array.from({ length: 21 }, (_, i) => NAK_LORDS[i % 9]), "Sun", ...Array.from({ length: 6 }, (_, i) => NAK_LORDS[(21 + i) % 9])];
/** Index (0..27, Abhijit 21) of the star holding a longitude when Abhijit is counted. */
export const star28Of = (lon: number): number => {
  const x = ((lon % 360) + 360) % 360;
  let i = 27;
  while (STAR28_START[i] > x) i--;
  return i;
};

export const TITHIS = ["Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami", "Navami", "Dasami", "Ekadasi", "Dwadasi", "Trayodasi", "Chaturdasi"] as const;
export const tithiName = (index: number): string => {
  const paksha = index < 15 ? "Sukla" : "Krishna";
  const n = index % 15;
  return n === 14 ? (index < 15 ? "Purnima" : "Amavasya") : `${paksha} ${TITHIS[n]}`;
};
export const YOGAS = ["Vishkambha", "Priti", "Ayushman", "Saubhagya", "Sobhana", "Atiganda", "Sukarma", "Dhriti", "Soola", "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyan", "Parigha", "Siva", "Siddha", "Sadhya", "Subha", "Sukla", "Brahma", "Indra", "Vaidhriti"] as const;
const MOVABLE_KARANAS = ["Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija", "Vishti"];
/** Name of the karana with index 0..59 counted from the new moon. */
export const karanaName = (index: number): string => (index === 0 ? "Kimstughna" : index >= 57 ? ["Sakuni", "Chatushpada", "Naga"][index - 57] : MOVABLE_KARANAS[(index - 1) % 7]);
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const WEEKDAY_LORDS: Graha[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
/** Order of the planetary hours: each hora lord is the sixth weekday lord from the previous one. */
export const HORA_ORDER: Graha[] = ["Sun", "Venus", "Mercury", "Moon", "Saturn", "Jupiter", "Mars"];
/** Names of the choghadiyas by their ruling planet. */
export const CHOGHADIYA_NAMES: Record<string, string> = { Sun: "Udveg", Moon: "Amrit", Mars: "Rog", Mercury: "Labh", Jupiter: "Shubh", Venus: "Char", Saturn: "Kaal" };
export const LUNAR_MONTHS = ["Chaitra", "Vaisakha", "Jyeshtha", "Ashadha", "Sravana", "Bhadrapada", "Aswayuja", "Kartika", "Margasira", "Pushya", "Magha", "Phalguna"] as const;

// ---------------------------------------------------------------- sign properties

export const signOf = (lon: number): number => Math.floor(norm360(lon) / 30);
export const degInSign = (lon: number): number => norm360(lon) % 30;
export const nakshatraOf = (lon: number): number => Math.floor(norm360(lon) / NAK_SPAN);
export const padaOf = (lon: number): number => Math.floor((norm360(lon) % NAK_SPAN) / (NAK_SPAN / 4)) + 1;
export const isOdd = (sign: number): boolean => sign % 2 === 0;
export type Mobility = "movable" | "fixed" | "dual";
export const mobility = (sign: number): Mobility => (["movable", "fixed", "dual"] as const)[sign % 3];
export type Element = "fire" | "earth" | "air" | "water";
export const element = (sign: number): Element => (["fire", "earth", "air", "water"] as const)[sign % 4];
/** Odd-footed (vishamapada) signs: Ar, Ta, Ge, Li, Sc, Sg. */
export const isOddFooted = (sign: number): boolean => [0, 1, 2, 6, 7, 8].includes(sign);
/** House number (1..12) of `sign` counted from `from`. */
export const houseFrom = (from: number, sign: number): number => ((sign - from + 12) % 12) + 1;
/** Sign that is the `house`-th (1..12) from `from`. */
export const signAt = (from: number, house: number): number => (((from + house - 1) % 12) + 12) % 12;

export const SIGN_LORDS: Graha[] = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];
export const signLord = (sign: number): Graha => SIGN_LORDS[((sign % 12) + 12) % 12];
export const ownSigns = (g: Graha): number[] => (g === "Rahu" ? [10] : g === "Ketu" ? [7] : SIGN_LORDS.flatMap((l, i) => (l === g ? [i] : [])));

/** Exaltation sign and the degree of deepest exaltation. */
export const EXALTATION: Record<Graha, { sign: number; deg: number }> = { Sun: { sign: 0, deg: 10 }, Moon: { sign: 1, deg: 3 }, Mars: { sign: 9, deg: 28 }, Mercury: { sign: 5, deg: 15 }, Jupiter: { sign: 3, deg: 5 }, Venus: { sign: 11, deg: 27 }, Saturn: { sign: 6, deg: 20 }, Rahu: { sign: 2, deg: 20 }, Ketu: { sign: 8, deg: 20 } };
export const exaltationPoint = (g: Graha): number => EXALTATION[g].sign * 30 + EXALTATION[g].deg;
export const debilitationSign = (g: Graha): number => (EXALTATION[g].sign + 6) % 12;
/** Moolatrikona sign with its degree range. */
export const MOOLATRIKONA: Partial<Record<Graha, { sign: number; from: number; to: number }>> = { Sun: { sign: 4, from: 0, to: 20 }, Moon: { sign: 1, from: 3, to: 30 }, Mars: { sign: 0, from: 0, to: 12 }, Mercury: { sign: 5, from: 15, to: 20 }, Jupiter: { sign: 8, from: 0, to: 10 }, Venus: { sign: 6, from: 0, to: 15 }, Saturn: { sign: 10, from: 0, to: 20 } };

export type Dignity = "exalted" | "moolatrikona" | "own" | "greatFriend" | "friend" | "neutral" | "enemy" | "greatEnemy" | "debilitated";
export const DIGNITY_LABEL: Record<Dignity, string> = { exalted: "Exalted", moolatrikona: "Moolatrikona", own: "Own sign", greatFriend: "Great friend", friend: "Friend", neutral: "Neutral", enemy: "Enemy", greatEnemy: "Great enemy", debilitated: "Debilitated" };

// ---------------------------------------------------------------- relationships

// Natural relationships as the reference program tabulates them, including its entries for the nodes.
const FRIENDS: Record<Graha, Graha[]> = { Sun: ["Moon", "Mars", "Jupiter"], Moon: ["Sun", "Mercury"], Mars: ["Sun", "Moon", "Jupiter", "Ketu"], Mercury: ["Sun", "Venus"], Jupiter: ["Sun", "Moon", "Mars"], Venus: ["Mercury", "Saturn", "Rahu", "Ketu"], Saturn: ["Mercury", "Venus", "Rahu"], Rahu: ["Venus", "Saturn", "Ketu"], Ketu: ["Venus", "Saturn", "Rahu"] };
const ENEMIES: Record<Graha, Graha[]> = { Sun: ["Venus", "Saturn", "Rahu", "Ketu"], Moon: ["Rahu", "Ketu"], Mars: ["Mercury", "Rahu"], Mercury: ["Moon"], Jupiter: ["Mercury", "Venus"], Venus: ["Sun", "Moon"], Saturn: ["Sun", "Moon", "Mars", "Ketu"], Rahu: ["Sun", "Moon", "Mars"], Ketu: ["Sun", "Moon", "Mars"] };
/** Natural relationship of `a` towards `b`: 1 friend, 0 neutral, -1 enemy. */
export const naturalRelation = (a: Graha, b: Graha): number => (FRIENDS[a].includes(b) ? 1 : ENEMIES[a].includes(b) ? -1 : 0);
/** Temporary relationship from sign positions: friends in the 2nd, 3rd, 4th, 10th, 11th and 12th. */
export const temporaryRelation = (signA: number, signB: number): number => ([2, 3, 4, 10, 11, 12].includes(houseFrom(signA, signB)) ? 1 : -1);
/** Compound relationship score from -2 (great enemy) to +2 (great friend). */
export const compoundRelation = (a: Graha, b: Graha, signA: number, signB: number): number => naturalRelation(a, b) + temporaryRelation(signA, signB);
export const relationDignity = (score: number): Dignity => (score >= 2 ? "greatFriend" : score === 1 ? "friend" : score === 0 ? "neutral" : score === -1 ? "enemy" : "greatEnemy");

/** Natural benefics and malefics. The Moon and Mercury are decided by the chart, see `isBenefic` in chart.ts. */
export const NATURAL_MALEFICS: Graha[] = ["Sun", "Mars", "Saturn", "Rahu", "Ketu"];

// ---------------------------------------------------------------- formatting

export function dms(value: number, secDigits = 0): { d: number; m: number; s: number; neg: boolean } {
  const neg = value < 0;
  let total = Math.abs(value) * 3600;
  const f = 10 ** secDigits;
  total = Math.round(total * f) / f;
  const d = Math.floor(total / 3600);
  const m = Math.floor((total - d * 3600) / 60);
  const s = total - d * 3600 - m * 60;
  return { d, m, s, neg };
}
const pad = (n: number, w = 2) => String(n).padStart(w, "0");
/** "12 Ar 34' 56.78\"" */
export function formatLon(lon: number, secDigits = 2): string {
  const x = norm360(lon);
  let sign = Math.floor(x / 30);
  let p = dms(x - sign * 30, secDigits);
  if (p.d === 30) {
    sign = (sign + 1) % 12;
    p = { d: 0, m: 0, s: 0, neg: false };
  }
  const sec = secDigits > 0 ? p.s.toFixed(secDigits).padStart(3 + secDigits, "0") : pad(Math.round(p.s));
  return `${p.d} ${SIGN_ABBR[sign]} ${pad(p.m)}′ ${sec}″`;
}
export function formatDeg(value: number, secDigits = 0): string {
  const p = dms(value, secDigits);
  const sec = secDigits > 0 ? p.s.toFixed(secDigits).padStart(3 + secDigits, "0") : pad(Math.round(p.s));
  return `${p.neg ? "−" : ""}${p.d}° ${pad(p.m)}′ ${sec}″`;
}
export const ordinal = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
