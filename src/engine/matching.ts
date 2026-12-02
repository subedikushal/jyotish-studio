/** Ashtakoota (eight-fold) marriage compatibility from the Moon's nakshatra and sign of bride and groom. */
import { NAK_SPAN, naturalRelation, ordinal, signLord } from "./base.js";

export interface Koota {
  name: string;
  score: number;
  max: number;
  note: string;
}
// Varna by the element of the Moon sign (fire, earth, air, water); a higher rank is a higher varna.
const VARNA_RANK = [2, 1, 0, 3];
const VARNA_NAME = ["Kshatriya", "Vaisya", "Sudra", "Brahmin"];
const VASHYA_NAMES = ["Chatushpada", "Manava", "Jalachara", "Vanachara", "Keeta"];
const VASHYA_SCORE = [
  [2, 1, 1, 0.5, 1],
  [1, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0, 0, 0, 2, 0],
  [1, 1, 1, 0, 2],
];
function vashya(lon: number): number {
  const sign = Math.floor(lon / 30);
  const firstHalf = lon % 30 < 15;
  if (sign === 4) return 3;
  if (sign === 7) return 4;
  if (sign === 3 || sign === 11 || (sign === 9 && !firstHalf)) return 2;
  if ([2, 5, 6, 10].includes(sign) || (sign === 8 && firstHalf)) return 1;
  return 0;
}
const YONI = ["Horse", "Elephant", "Sheep", "Serpent", "Serpent", "Dog", "Cat", "Sheep", "Cat", "Rat", "Rat", "Cow", "Buffalo", "Tiger", "Buffalo", "Tiger", "Deer", "Deer", "Dog", "Monkey", "Mongoose", "Monkey", "Lion", "Horse", "Lion", "Cow", "Elephant"];
const YONI_ENEMIES = [["Cow", "Tiger"], ["Elephant", "Lion"], ["Horse", "Buffalo"], ["Dog", "Deer"], ["Serpent", "Mongoose"], ["Monkey", "Sheep"], ["Cat", "Rat"]];
const GANA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0]; // 0 deva, 1 manushya, 2 rakshasa
const GANA_NAME = ["Deva", "Manushya", "Rakshasa"];
/** Rows: bride's gana; columns: groom's gana. */
const GANA_SCORE = [
  [6, 5, 1],
  [6, 6, 0],
  [0, 0, 6],
];
const NADI = [0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2];
const NADI_NAME = ["Aadi", "Madhya", "Antya"];

/** The five traits read from the Moon's star and sign that a kundali lists and a match compares. */
export function kootaTraits(moonLon: number): { varna: string; vashya: string; yoni: string; gana: string; nadi: string } {
  const lon = ((moonLon % 360) + 360) % 360;
  const nak = Math.floor(lon / NAK_SPAN);
  return { varna: VARNA_NAME[Math.floor(lon / 30) % 4], vashya: VASHYA_NAMES[vashya(lon)], yoni: YONI[nak], gana: GANA_NAME[GANA[nak]], nadi: NADI_NAME[NADI[nak]] };
}

/** Ashtakoota score (out of 36) from the sidereal longitudes of the two Moons. */
export function ashtakoota(brideMoon: number, groomMoon: number): { kootas: Koota[]; total: number } {
  const bn = Math.floor(brideMoon / NAK_SPAN);
  const gn = Math.floor(groomMoon / NAK_SPAN);
  const bs = Math.floor(brideMoon / 30);
  const gs = Math.floor(groomMoon / 30);
  const kootas: Koota[] = [];
  kootas.push({ name: "Varna", score: VARNA_RANK[gs % 4] >= VARNA_RANK[bs % 4] ? 1 : 0, max: 1, note: `Bride ${VARNA_NAME[bs % 4]}, groom ${VARNA_NAME[gs % 4]}` });
  kootas.push({ name: "Vashya", score: VASHYA_SCORE[vashya(brideMoon)][vashya(groomMoon)], max: 2, note: `Bride ${VASHYA_NAMES[vashya(brideMoon)]}, groom ${VASHYA_NAMES[vashya(groomMoon)]}` });
  const taraGood = (from: number, to: number) => ![3, 5, 7].includes((((to - from + 27) % 27) + 1) % 9);
  const tara = (taraGood(bn, gn) ? 1.5 : 0) + (taraGood(gn, bn) ? 1.5 : 0);
  kootas.push({ name: "Tara", score: tara, max: 3, note: "Star of each counted from the other's" });
  const by = YONI[bn];
  const gy = YONI[gn];
  const yoni = by === gy ? 4 : YONI_ENEMIES.some((p) => p.includes(by) && p.includes(gy)) ? 0 : 2;
  kootas.push({ name: "Yoni", score: yoni, max: 4, note: `Bride ${by}, groom ${gy} (same 4, sworn enemies 0, otherwise 2)` });
  const bl = signLord(bs);
  const gl = signLord(gs);
  const rel = [naturalRelation(bl, gl), naturalRelation(gl, bl)].sort((a, b) => b - a).join(",");
  const maitri = bl === gl ? 5 : ({ "1,1": 5, "1,0": 4, "0,0": 3, "1,-1": 1, "0,-1": 0.5, "-1,-1": 0 } as Record<string, number>)[rel];
  kootas.push({ name: "Graha maitri", score: maitri, max: 5, note: `Sign lords ${bl} and ${gl}` });
  kootas.push({ name: "Gana", score: GANA_SCORE[GANA[bn]][GANA[gn]], max: 6, note: `Bride ${GANA_NAME[GANA[bn]]}, groom ${GANA_NAME[GANA[gn]]}` });
  const distance = ((gs - bs + 12) % 12) + 1;
  kootas.push({ name: "Bhakoot", score: [2, 12, 5, 9, 6, 8].includes(distance) ? 0 : 7, max: 7, note: `Groom's sign is the ${ordinal(distance)} from the bride's` });
  kootas.push({ name: "Nadi", score: NADI[bn] === NADI[gn] ? 0 : 8, max: 8, note: `Bride ${NADI_NAME[NADI[bn]]}, groom ${NADI_NAME[NADI[gn]]}` });
  return { kootas, total: kootas.reduce((t, k) => t + k.score, 0) };
}

// ---------------------------------------------------------------- the guna table

/** The 36 groups of star quarters that share a sign (Aswini, Bharani, Krittika 1, Krittika 2 to 4, Rohini, ...), for each of the 108 quarters. */
const GUNA_GROUPS = [0, 0, 0, 0, 1, 1, 1, 1, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 6, 6, 7, 7, 7, 7, 8, 8, 8, 9, 10, 10, 10, 10, 11, 11, 11, 11, 12, 12, 12, 12, 13, 13, 13, 13, 14, 15, 15, 15, 16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 19, 19, 20, 20, 20, 21, 22, 22, 22, 22, 23, 23, 23, 23, 24, 24, 24, 24, 25, 25, 25, 25, 26, 27, 27, 27, 28, 28, 28, 28, 29, 29, 30, 30, 31, 31, 31, 31, 32, 32, 32, 33, 34, 34, 34, 34, 35, 35, 35, 35];
/** The traditional table of guna totals as panchangas print it: a row for the bride's group, a column for the groom's. */
const GUNA_TABLE = [
  [28, 33, 28, 18, 21, 22, 26, 17, 18, 22, 31, 27, 21, 26, 17, 11, 9, 13, 22, 26, 22, 19, 26, 15, 13, 27, 24, 26, 24, 21, 21, 15, 16, 14, 24, 26],
  [34, 28, 29, 19, 22, 15, 18, 26, 26, 30, 23, 24, 21, 19, 28, 21, 19, 6, 14, 29, 22, 19, 17, 19, 20, 20, 27, 28, 26, 10, 10, 20, 24, 22, 16, 28],
  [27, 27, 28, 17, 9, 15, 19, 20, 21, 25, 26, 23, 17, 21, 22, 15, 15, 18, 27, 15, 19, 16, 20, 26, 24, 19, 14, 15, 10, 25, 25, 27, 19, 17, 19, 11],
  [18, 18, 19, 28, 19, 25, 16, 17, 18, 22, 23, 20, 19, 23, 24, 21, 21, 23, 22, 10, 14, 21, 25, 31, 20, 13, 9, 14, 10, 23, 29, 31, 23, 20, 22, 14],
  [23, 23, 10, 19, 28, 36, 27, 23, 23, 27, 26, 13, 12, 26, 28, 25, 26, 20, 19, 15, 9, 16, 30, 24, 14, 20, 11, 17, 18, 20, 26, 24, 30, 27, 26, 19],
  [22, 13, 15, 27, 34, 28, 20, 25, 23, 26, 19, 22, 21, 17, 25, 23, 27, 13, 10, 25, 17, 23, 22, 25, 15, 11, 18, 21, 24, 13, 19, 27, 29, 26, 17, 27],
  [27, 18, 21, 18, 25, 20, 28, 33, 31, 19, 10, 15, 24, 20, 28, 30, 34, 21, 14, 27, 19, 14, 11, 13, 23, 18, 24, 20, 25, 12, 13, 21, 23, 27, 17, 27],
  [19, 27, 21, 18, 24, 26, 34, 28, 25, 13, 20, 13, 23, 29, 22, 24, 24, 27, 20, 27, 20, 13, 17, 4, 16, 27, 27, 22, 22, 17, 18, 11, 16, 19, 27, 27],
  [19, 26, 22, 19, 23, 24, 32, 24, 28, 16, 23, 16, 22, 27, 21, 23, 24, 25, 18, 27, 21, 13, 20, 5, 13, 26, 27, 27, 23, 17, 18, 11, 17, 19, 27, 28],
  [21, 28, 23, 20, 24, 25, 19, 10, 14, 28, 35, 28, 15, 20, 14, 18, 18, 20, 20, 27, 20, 19, 26, 10, 8, 20, 21, 28, 27, 21, 12, 7, 11, 17, 25, 25],
  [30, 21, 26, 23, 24, 17, 10, 18, 21, 35, 28, 30, 18, 14, 23, 26, 27, 12, 11, 26, 21, 20, 19, 22, 17, 11, 22, 26, 25, 13, 4, 14, 18, 24, 18, 27],
  [25, 23, 22, 19, 12, 21, 13, 12, 15, 28, 28, 28, 15, 15, 17, 20, 20, 26, 25, 11, 16, 15, 20, 26, 22, 16, 8, 12, 13, 27, 18, 18, 12, 18, 20, 12],
  [21, 21, 17, 18, 11, 19, 22, 22, 21, 16, 18, 16, 28, 30, 26, 16, 16, 22, 25, 11, 17, 24, 26, 34, 24, 21, 11, 5, 4, 18, 24, 25, 18, 17, 18, 12],
  [27, 19, 21, 22, 25, 17, 20, 28, 27, 22, 16, 16, 30, 28, 34, 24, 22, 8, 11, 25, 19, 26, 24, 24, 19, 19, 27, 21, 18, 4, 11, 19, 24, 23, 16, 24],
  [18, 27, 22, 23, 27, 25, 28, 21, 21, 16, 25, 18, 26, 34, 28, 18, 16, 14, 17, 26, 17, 24, 32, 19, 10, 27, 28, 22, 20, 11, 18, 12, 16, 15, 26, 24],
  [13, 21, 16, 21, 25, 23, 30, 23, 23, 19, 28, 21, 17, 25, 19, 28, 25, 24, 16, 25, 16, 18, 27, 13, 15, 28, 29, 26, 25, 16, 16, 10, 14, 18, 29, 27],
  [11, 20, 16, 21, 26, 26, 33, 23, 23, 19, 28, 21, 17, 22, 17, 26, 28, 27, 19, 36, 17, 19, 26, 12, 14, 26, 27, 23, 24, 19, 19, 7, 14, 19, 27, 27],
  [13, 6, 19, 25, 20, 12, 19, 26, 24, 20, 12, 26, 23, 9, 15, 24, 27, 28, 20, 19, 26, 28, 11, 25, 28, 13, 21, 17, 19, 18, 18, 24, 18, 22, 11, 21],
  [22, 15, 28, 23, 20, 12, 13, 20, 18, 20, 12, 26, 25, 10, 17, 17, 20, 21, 28, 27, 34, 24, 7, 21, 28, 13, 21, 25, 27, 26, 20, 26, 20, 15, 4, 13],
  [27, 29, 17, 12, 16, 27, 27, 26, 26, 28, 28, 15, 13, 25, 25, 25, 27, 21, 28, 28, 20, 10, 23, 18, 23, 26, 18, 22, 23, 27, 21, 20, 25, 19, 20, 13],
  [22, 22, 20, 15, 10, 18, 19, 21, 21, 22, 21, 19, 17, 19, 18, 17, 18, 27, 34, 18, 28, 18, 17, 21, 28, 21, 13, 17, 17, 32, 26, 26, 22, 16, 13, 5],
  [16, 16, 14, 19, 14, 22, 13, 14, 14, 19, 18, 15, 21, 23, 21, 18, 19, 28, 23, 8, 17, 28, 27, 31, 23, 17, 9, 12, 12, 27, 27, 26, 22, 21, 18, 9],
  [24, 14, 19, 24, 27, 20, 11, 16, 21, 26, 18, 21, 24, 20, 29, 26, 27, 12, 7, 22, 17, 28, 28, 31, 16, 14, 22, 25, 26, 12, 12, 22, 24, 24, 18, 27],
  [12, 18, 24, 29, 22, 22, 13, 3, 6, 10, 20, 26, 31, 23, 16, 13, 12, 25, 20, 17, 20, 31, 30, 28, 15, 17, 17, 20, 20, 25, 25, 18, 11, 9, 21, 21],
  [12, 20, 24, 19, 13, 14, 21, 15, 12, 8, 17, 24, 25, 19, 9, 13, 13, 27, 27, 21, 27, 24, 26, 16, 28, 27, 25, 15, 15, 21, 25, 21, 11, 17, 25, 27],
  [27, 20, 19, 13, 20, 12, 18, 26, 26, 23, 13, 17, 21, 19, 27, 27, 26, 11, 11, 26, 19, 18, 18, 19, 27, 28, 34, 24, 23, 8, 15, 22, 29, 32, 23, 32],
  [25, 27, 14, 8, 11, 18, 24, 26, 26, 23, 24, 9, 11, 27, 28, 28, 27, 20, 20, 19, 12, 11, 25, 19, 25, 34, 28, 18, 15, 15, 22, 22, 28, 31, 32, 23],
  [28, 29, 16, 14, 17, 22, 20, 22, 22, 27, 28, 13, 6, 22, 23, 26, 25, 17, 24, 23, 16, 14, 28, 22, 16, 25, 19, 28, 25, 25, 17, 17, 23, 30, 32, 23],
  [27, 26, 13, 10, 17, 26, 23, 21, 23, 28, 26, 15, 17, 18, 20, 23, 25, 18, 25, 23, 16, 14, 28, 23, 17, 25, 15, 24, 28, 30, 20, 18, 23, 32, 31, 24],
  [20, 10, 26, 23, 20, 12, 8, 17, 17, 22, 13, 28, 18, 5, 12, 16, 18, 16, 24, 26, 30, 28, 14, 28, 21, 9, 16, 25, 21, 28, 18, 23, 21, 26, 15, 22],
  [20, 11, 26, 30, 27, 19, 10, 19, 19, 14, 5, 20, 25, 11, 19, 17, 21, 18, 19, 22, 25, 28, 12, 26, 29, 16, 13, 18, 21, 20, 28, 33, 28, 18, 7, 14],
  [15, 21, 28, 32, 25, 25, 18, 10, 10, 7, 15, 20, 26, 20, 13, 11, 8, 26, 26, 19, 26, 26, 21, 19, 22, 23, 23, 18, 18, 25, 33, 28, 19, 9, 17, 16],
  [18, 25, 20, 24, 31, 31, 24, 17, 17, 13, 20, 14, 19, 25, 17, 15, 17, 18, 19, 28, 21, 21, 27, 12, 15, 30, 29, 24, 25, 20, 27, 19, 28, 18, 23, 20],
  [14, 21, 16, 19, 26, 26, 25, 18, 18, 18, 25, 18, 16, 22, 14, 16, 18, 19, 12, 20, 14, 21, 27, 11, 15, 31, 30, 28, 30, 25, 17, 7, 16, 28, 33, 30],
  [24, 15, 18, 21, 25, 17, 16, 25, 27, 26, 19, 20, 17, 15, 25, 27, 26, 9, 3, 19, 12, 19, 20, 22, 24, 22, 31, 29, 29, 14, 6, 16, 21, 33, 28, 34],
  [25, 24, 11, 14, 17, 26, 25, 24, 25, 24, 27, 13, 12, 22, 22, 24, 26, 20, 13, 11, 5, 12, 27, 22, 27, 30, 21, 19, 22, 22, 14, 16, 18, 29, 33, 28],
];
export const GUNA_LEVELS = ["Below average", "Average", "Fair", "Good", "Excellent"];
/**
 * Guna score (out of 36) from the traditional table, with its level: below 18 below average, below 22
 * average, below 26 fair, up to 30 good, above that excellent. This is the figure the reference
 * program gives; the eight kootas worked out by rule in `ashtakoota` can differ from it by a point or two.
 */
export function gunaScore(brideMoon: number, groomMoon: number): { score: number; level: string } {
  const group = (lon: number) => GUNA_GROUPS[Math.floor((((lon % 360) + 360) % 360) / (NAK_SPAN / 4)) % 108];
  const score = GUNA_TABLE[group(brideMoon)][group(groomMoon)];
  return { score, level: GUNA_LEVELS[score < 18 ? 0 : score < 22 ? 1 : score < 26 ? 2 : score <= 30 ? 3 : 4] };
}
