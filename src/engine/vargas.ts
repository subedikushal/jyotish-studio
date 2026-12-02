/**
 * Divisional charts (vargas). Each function maps a sidereal longitude to a sign of the varga and
 * to a "divisional longitude" (the position inside the division stretched to 30 degrees).
 *
 * Definitions follow Parasara. Variants are named as in the reference program's menus. The twelve
 * hora variants reproduce that program's tables (see FINDINGS.md, F9).
 */
import { norm360 } from "./astro.js";
import { element, isOdd, mobility } from "./base.js";

export interface VargaInfo {
  n: number;
  name: string;
  /** What the chart is read for. */
  theme: string;
}
export const VARGAS: VargaInfo[] = [
  { n: 1, name: "Rasi", theme: "Body, life as a whole" },
  { n: 2, name: "Hora", theme: "Wealth" },
  { n: 3, name: "Drekkana", theme: "Siblings" },
  { n: 4, name: "Chaturthamsa", theme: "Fortune, property" },
  { n: 5, name: "Panchamsa", theme: "Fame, power" },
  { n: 6, name: "Shashthamsa", theme: "Health" },
  { n: 7, name: "Saptamsa", theme: "Children" },
  { n: 8, name: "Ashtamsa", theme: "Sudden troubles" },
  { n: 9, name: "Navamsa", theme: "Spouse, dharma" },
  { n: 10, name: "Dasamsa", theme: "Career" },
  { n: 11, name: "Rudramsa", theme: "Destruction, death" },
  { n: 12, name: "Dwadasamsa", theme: "Parents" },
  { n: 16, name: "Shodasamsa", theme: "Vehicles, comforts" },
  { n: 20, name: "Vimsamsa", theme: "Spiritual pursuits" },
  { n: 24, name: "Siddhamsa", theme: "Learning" },
  { n: 27, name: "Nakshatramsa", theme: "Strengths and weaknesses" },
  { n: 30, name: "Trimsamsa", theme: "Evils" },
  { n: 40, name: "Khavedamsa", theme: "Maternal legacy" },
  { n: 45, name: "Akshavedamsa", theme: "Paternal legacy" },
  { n: 60, name: "Shashtyamsa", theme: "Past karma" },
  { n: 81, name: "Nava-navamsa", theme: "Subtle dharma" },
  { n: 108, name: "Ashtottaramsa", theme: "Subtle karma" },
  { n: 144, name: "Dwadasamsa-dwadasamsa", theme: "Subtle lineage" },
];
export const vargaName = (n: number): string => VARGAS.find((v) => v.n === n)?.name ?? `D-${n}`;

export const HORA_VARIANTS = { umaShambhu: "Parasara hora with parivritti and even-sign reversal (Uma-Shambhu)", parasara: "Traditional Parasara hora (only Cancer and Leo)", jagannatha: "Jagannatha hora (1st/7th, day/night)", parivritti: "Parivritti-dwaya (bicyclical) hora", samasaptaka: "Samasaptaka hora (rasi and 7th)", mandooka: "Mandooka hora (rasi and 3rd)", kashinatha: "Kashinatha hora (ownership, day/night)", labhaMandooka: "Labha Mandooka hora (rasi and 11th)", raman: "Raman hora (1st/11th, day/night)", ramanSjc: "Raman hora (SJC modified)", niranjan: "Niranjan hora (3rd/8th, 2nd/7th, day/night)", niranjanSjc: "Niranjan hora (SJC modified)" } as const;
export const DREKKANA_VARIANTS = { parasara: "Traditional Parasara drekkana", umaShambhu: "Parasara drekkana with parivritti and even-sign reversal (Uma-Shambhu)", parivritti: "Parivritti-traya drekkana", somanatha: "Somanatha drekkana", jagannatha: "Jagannatha drekkana" } as const;
export const NAVAMSA_VARIANTS = { parasara: "Parasara navamsa", kalachakra: "Kalachakra navamsa", krishnaMishra: "Krishna Mishra navamsa (non-uniform; Nadi navamsa)", evenReversal: "Parasara navamsa with even-sign reversal (uniform Krishna Mishra)" } as const;
export const SAPTAMSA_VARIANTS = { parasara: "Traditional Parasara saptamsa (even: from the 7th, forward)", reverseFrom7th: "Even-sign reversal (even: from the 7th, backward)", reverseTo7th: "Even-sign reversal (even: backward, ending in the 7th)" } as const;
export const DASAMSA_VARIANTS = { parasara: "Traditional Parasara dasamsa (even: from the 9th, forward)", reverseFrom9th: "Even-sign reversal (even: from the 9th, backward)", reverseTo9th: "Even-sign reversal (even: backward, ending in the 9th)", reverseFromReverse9th: "Even-sign reversal (even: from the reverse 9th, backward)", parivritti: "Parivritti dasamsa (Ojha)" } as const;
export const SIDDHAMSA_VARIANTS = { parasara: "Traditional Parasara siddhamsa (odd Leo to Cancer, even Cancer to Gemini)", evenReversal: "Even-sign reversal (odd Leo to Cancer, even Cancer to Leo)", doubleReversal: "Even-sign double reversal (odd and even Leo to Cancer)" } as const;
export const SHASHTYAMSA_VARIANTS = { fromSign: "Traditional Parasara shashtyamsa (from the sign)", fromAries: "Parasara shashtyamsa (from Aries)", fromSignReversed: "Even-sign reversal (from the sign)", fromAriesReversed: "Even-sign reversal (from Aries)" } as const;
export const NAVANAVAMSA_VARIANTS = { parasara: "Parasara's nava-navamsa", kalachakra: "Kalachakra nava-navamsa" } as const;
export const ASHTOTTARAMSA_VARIANTS = { navamsaDwadasamsa: "Navamsa divided into twelve parts", rasi108: "Rasi divided into 108 parts" } as const;
export const TRIMSAMSA_VARIANTS = { parasara: "Parasara trimsamsa", parivritti: "Parivritti (cyclical) trimsamsa", shashtyamsaLike: "Shashtyamsa-like trimsamsa" } as const;

export interface VargaOptions {
  hora: keyof typeof HORA_VARIANTS;
  drekkana: keyof typeof DREKKANA_VARIANTS;
  chaturthamsa: "parasara" | "parivritti";
  panchamsa: "parasara" | "parivritti";
  saptamsa: keyof typeof SAPTAMSA_VARIANTS;
  navamsa: keyof typeof NAVAMSA_VARIANTS;
  dasamsa: keyof typeof DASAMSA_VARIANTS;
  ashtamsa: "regular" | "raman";
  rudramsa: "rath" | "raman";
  dwadasamsa: "parasara" | "evenReversal";
  shodasamsa: "parasara" | "evenReversal";
  vimsamsa: "parasara" | "evenReversal";
  siddhamsa: keyof typeof SIDDHAMSA_VARIANTS;
  nakshatramsa: "parasara" | "evenReversal";
  trimsamsa: keyof typeof TRIMSAMSA_VARIANTS;
  shashtyamsa: keyof typeof SHASHTYAMSA_VARIANTS;
  navanavamsa: keyof typeof NAVANAVAMSA_VARIANTS;
  ashtottaramsa: keyof typeof ASHTOTTARAMSA_VARIANTS;
}
/** The reference program's "restore default calculation options" set (FINDINGS.md, F7). */
export const DEFAULT_VARGA_OPTIONS: VargaOptions = { hora: "umaShambhu", drekkana: "parasara", chaturthamsa: "parasara", panchamsa: "parasara", saptamsa: "parasara", navamsa: "parasara", dasamsa: "parasara", ashtamsa: "regular", rudramsa: "rath", dwadasamsa: "parasara", shodasamsa: "parasara", vimsamsa: "parasara", siddhamsa: "parasara", nakshatramsa: "parasara", trimsamsa: "parasara", shashtyamsa: "fromSign", navanavamsa: "parasara", ashtottaramsa: "navamsaDwadasamsa" };

export interface VargaPosition {
  sign: number;
  /** Divisional longitude, 0..360. */
  lon: number;
  /** Zero-based index of the division inside the rasi. */
  part: number;
}

const mod12 = (x: number) => ((x % 12) + 12) % 12;
const JAGANNATHA_LUNAR = [0, 1, 2, 3, 10, 11, 0, 1, 2, 3, 10, 11];
const JAGANNATHA_SOLAR = [6, 7, 8, 9, 4, 5, 6, 7, 8, 9, 4, 5];
const NIGHT_SIGN = [0, 1, 2, 3, 3, 2, 1, 0, 8, 9, 9, 8];
const DAY_SIGN = [7, 6, 5, 4, 4, 5, 6, 7, 11, 10, 10, 11];
/** Day or night sign owned by the lord of `sign`; without `sjc`, Cancer and Leo stay as they are. */
const dayNightSign = (sign: number, solar: boolean, sjc: boolean): number => (!sjc && (sign === 3 || sign === 4) ? sign : (solar ? DAY_SIGN : NIGHT_SIGN)[sign]);

function horaSign(sign: number, half: number, variant: VargaOptions["hora"]): number {
  const solar = isOdd(sign) ? half === 0 : half === 1;
  switch (variant) {
    case "parasara":
      return solar ? 4 : 3;
    case "jagannatha":
      return (solar ? JAGANNATHA_SOLAR : JAGANNATHA_LUNAR)[sign];
    case "parivritti":
      return mod12(sign * 2 + half);
    case "umaShambhu":
      return mod12(sign * 2 + (isOdd(sign) ? half : 1 - half));
    case "samasaptaka":
      return mod12(sign + half * 6);
    case "mandooka":
      return mod12(sign + half * 2);
    case "labhaMandooka":
      return mod12(sign + half * 10);
    case "kashinatha":
      return dayNightSign(sign, solar, true);
    case "raman":
    case "ramanSjc":
      return dayNightSign(half === 0 ? sign : mod12(sign + 10), solar, variant === "ramanSjc");
    case "niranjan":
    case "niranjanSjc": {
      const base = isOdd(sign) ? sign : mod12(sign + 11);
      return dayNightSign(mod12(base + (half === 0 ? 2 : 7)), solar, variant === "niranjanSjc");
    }
  }
}

const SOMANATHA_ODD_START = [0, 3, 6, 9, 0, 3]; // Ar, Ge, Le, Li, Sg, Aq
const SOMANATHA_EVEN_START = [11, 8, 5, 2, 11, 8]; // Ta, Cn, Vi, Sc, Cp, Pi (counted backwards)
/** Kalachakra navamsa: the regular navamsa sign, replaced through this table in every second 40-degree block. */
const KALACHAKRA = [7, 6, 5, 3, 4, 2, 1, 0, 11, 10, 9, 8];
const kalachakraSign = (lon: number, regular: number): number => (Math.floor(lon / 40) % 2 === 1 ? KALACHAKRA[regular] : regular);
const TRIMSAMSA_ODD: [number, number][] = [[5, 0], [10, 10], [18, 8], [25, 2], [30, 6]];
const TRIMSAMSA_EVEN: [number, number][] = [[5, 1], [12, 5], [20, 11], [25, 9], [30, 7]];

/**
 * Position in the varga D-n.
 * @param lon sidereal longitude
 */
export function varga(lon: number, n: number, opts: VargaOptions = DEFAULT_VARGA_OPTIONS): VargaPosition {
  const x = norm360(lon);
  const sign = Math.floor(x / 30);
  const deg = x - sign * 30;
  const odd = isOdd(sign);
  const width = 30 / n;
  let part = Math.min(n - 1, Math.floor(deg / width + 1e-12));
  let frac = (deg - part * width) / width;
  const cyclic = () => mod12(sign * n + part);
  // Mirror the divisions inside even signs: the first division of an even sign takes what the last one would get.
  const cyclicEvenReversed = () => {
    if (odd) return cyclic();
    frac = 1 - frac;
    return mod12(sign * n + (n - 1 - part));
  };
  const fromStart = (start: number) => mod12(start + part);
  const byMobility = (m: number, f: number, d: number) => fromStart({ movable: m, fixed: f, dual: d }[mobility(sign)]);
  /** "With even-sign reversal": even signs count their divisions from the last one. */
  const reverseEven = (on: boolean) => {
    if (on && !odd) {
      part = n - 1 - part;
      frac = 1 - frac;
    }
  };
  let out: number;
  switch (n) {
    case 1:
      out = sign;
      break;
    case 2:
      out = horaSign(sign, part, opts.hora);
      if (opts.hora === "umaShambhu" && !odd) frac = 1 - frac;
      break;
    case 3:
      if (opts.drekkana === "parivritti") out = cyclic();
      else if (opts.drekkana === "umaShambhu") out = cyclicEvenReversed();
      else if (opts.drekkana === "somanatha") {
        out = odd ? mod12(SOMANATHA_ODD_START[sign / 2] + part) : mod12(SOMANATHA_EVEN_START[(sign - 1) / 2] - part);
        if (!odd) frac = 1 - frac;
      }
      else if (opts.drekkana === "jagannatha") out = mod12(sign - (sign % 3) * 4 + part * 4);
      else out = mod12(sign + part * 4);
      break;
    case 4:
      out = opts.chaturthamsa === "parivritti" ? cyclic() : mod12(sign + part * 3);
      break;
    case 5:
      out = opts.panchamsa === "parivritti" ? cyclic() : (odd ? [0, 10, 8, 2, 6] : [1, 5, 11, 9, 7])[part];
      break;
    case 6:
      out = fromStart(odd ? 0 : 6);
      break;
    case 7:
      if (odd || opts.saptamsa === "parasara") out = fromStart(odd ? sign : sign + 6);
      else {
        frac = 1 - frac;
        out = opts.saptamsa === "reverseFrom7th" ? mod12(sign + 6 - part) : mod12(sign + 6 + (6 - part));
      }
      break;
    case 8:
      out = opts.ashtamsa === "raman" ? byMobility(0, 4, 8) : byMobility(0, 8, 4);
      break;
    case 9:
      if (opts.navamsa === "evenReversal") out = cyclicEvenReversed();
      else if (opts.navamsa === "kalachakra") out = kalachakraSign(x, cyclic());
      else if (opts.navamsa === "krishnaMishra") {
        const start = mod12(sign + [0, 8, 4][sign % 3]);
        if (!odd) frac = 1 - frac;
        out = mod12(odd ? start + part : start - part);
      } else out = cyclic();
      break;
    case 10:
      if (opts.dasamsa === "parivritti") out = cyclic();
      else if (odd || opts.dasamsa === "parasara") out = fromStart(odd ? sign : sign + 8);
      else {
        frac = 1 - frac;
        out = opts.dasamsa === "reverseFrom9th" ? mod12(sign + 8 - part) : opts.dasamsa === "reverseTo9th" ? mod12(sign + 8 + (9 - part)) : mod12(sign - 8 - part);
      }
      break;
    case 11:
      out = opts.rudramsa === "raman" ? mod12(sign - part + 11) : cyclic();
      if (opts.rudramsa === "raman" && !odd) frac = 1 - frac;
      break;
    case 12:
      reverseEven(opts.dwadasamsa === "evenReversal");
      out = fromStart(sign);
      break;
    case 16:
      reverseEven(opts.shodasamsa === "evenReversal");
      out = byMobility(0, 4, 8);
      break;
    case 20:
      reverseEven(opts.vimsamsa === "evenReversal");
      out = byMobility(0, 8, 4);
      break;
    case 24:
      if (odd || opts.siddhamsa === "doubleReversal") out = fromStart(4);
      else if (opts.siddhamsa === "evenReversal") {
        frac = 1 - frac;
        out = mod12(3 - part);
      } else out = fromStart(3);
      break;
    case 27:
      reverseEven(opts.nakshatramsa === "evenReversal");
      out = fromStart({ fire: 0, earth: 3, air: 6, water: 9 }[element(sign)]);
      break;
    case 30:
      if (opts.trimsamsa === "parivritti") out = cyclic();
      else if (opts.trimsamsa === "shashtyamsaLike") out = fromStart(sign);
      else {
        const table = odd ? TRIMSAMSA_ODD : TRIMSAMSA_EVEN;
        part = table.findIndex(([hi]) => deg < hi);
        if (part < 0) part = table.length - 1;
        // The divisional longitude maps each degree of the rasi to thirty degrees (the reference program's default).
        frac = deg % 1;
        out = table[part][1];
      }
      break;
    case 40:
      out = fromStart(odd ? 0 : 6);
      break;
    case 45:
      out = byMobility(0, 4, 8);
      break;
    case 60:
      reverseEven(opts.shashtyamsa === "fromSignReversed" || opts.shashtyamsa === "fromAriesReversed");
      out = opts.shashtyamsa === "fromAries" || opts.shashtyamsa === "fromAriesReversed" ? mod12(part) : fromStart(sign);
      break;
    case 81: {
      // The navamsa of the navamsa position; the Kalachakra form applies its rule at both steps.
      const kala = opts.navanavamsa === "kalachakra";
      const n9 = Math.floor(x * 0.3 + 1e-12);
      let inner = (x - n9 * (10 / 3)) * 9;
      let navSign = n9 % 12;
      if (kala && Math.floor(x / 40) % 2 === 1) {
        inner = 30 - inner;
        navSign = KALACHAKRA[navSign];
      }
      const y = navSign * 30 + Math.min(Math.max(inner, 0), 29.999999999);
      out = Math.floor(y * 0.3 + 1e-12) % 12;
      if (kala) out = kalachakraSign(y, out);
      frac = ((y * 0.3) % 1 + 1) % 1;
      break;
    }
    case 108:
      // Counted from the navamsa sign (the dwadasamsa of the navamsa) or from the rasi itself. The navamsa is the one chosen in the options.
      out = mod12((opts.ashtottaramsa === "rasi108" ? sign : varga(x, 9, opts).sign) + part);
      break;
    case 144:
      // Counted from the dwadasamsa sign, by the dwadasamsa chosen in the options.
      out = mod12(varga(x, 12, opts).sign + part);
      break;
    default:
      out = cyclic();
  }
  return { sign: out, lon: out * 30 + Math.min(Math.max(frac, 0), 0.999999999) * 30, part };
}

export const vargaSign = (lon: number, n: number, opts?: VargaOptions): number => varga(lon, n, opts).sign;

export type CustomStart = "base" | "oddEven7" | "oddEven9" | "oddEven5" | "oddEven11" | "oddEven3" | "mobility159" | "mobility195" | "element14710" | "element11074";
export const CUSTOM_START_LABELS: Record<CustomStart, string> = { base: "The base", oddEven7: "1st/7th from base (odd/even sign)", oddEven9: "1st/9th from base (odd/even sign)", oddEven5: "1st/5th from base (odd/even sign)", oddEven11: "1st/11th from base (odd/even sign)", oddEven3: "1st/3rd from base (odd/even sign)", mobility159: "1st/5th/9th from base (movable/fixed/dual)", mobility195: "1st/9th/5th from base (movable/fixed/dual)", element14710: "1st/4th/7th/10th from base (fire/earth/air/water)", element11074: "1st/10th/7th/4th from base (fire/earth/air/water)" };
export interface CustomVarga {
  n: number;
  cyclical: boolean;
  base: "aries" | "sign";
  start: CustomStart;
  reverseEven: boolean;
}

/** Custom divisional chart D-n for research, with the mapping rules of the reference program's dialog. */
export function customVarga(lon: number, c: CustomVarga): VargaPosition {
  const x = norm360(lon);
  const sign = Math.floor(x / 30);
  const deg = x - sign * 30;
  const width = 30 / c.n;
  const part = Math.min(c.n - 1, Math.floor(deg / width + 1e-12));
  let frac = (deg - part * width) / width;
  let out: number;
  if (c.cyclical) out = mod12(sign * c.n + part);
  else {
    const base = c.base === "aries" ? 0 : sign;
    const odd = isOdd(sign);
    const mob = { movable: 0, fixed: 1, dual: 2 }[mobility(sign)];
    const el = { fire: 0, earth: 1, air: 2, water: 3 }[element(sign)];
    const offset: Record<CustomStart, number> = { base: 0, oddEven7: odd ? 0 : 6, oddEven9: odd ? 0 : 8, oddEven5: odd ? 0 : 4, oddEven11: odd ? 0 : 10, oddEven3: odd ? 0 : 2, mobility159: [0, 4, 8][mob], mobility195: [0, 8, 4][mob], element14710: [0, 3, 6, 9][el], element11074: [0, 9, 6, 3][el] };
    const idx = c.reverseEven && !odd ? c.n - 1 - part : part;
    if (c.reverseEven && !odd) frac = 1 - frac;
    out = mod12(base + offset[c.start] + idx);
  }
  return { sign: out, lon: out * 30 + Math.min(Math.max(frac, 0), 0.999999999) * 30, part };
}

/** D-m x D-n: the varga D-n of the divisional longitude in D-m. */
export function subVarga(lon: number, m: number, n: number, opts?: VargaOptions): VargaPosition {
  return varga(varga(lon, m, opts).lon, n, opts);
}
