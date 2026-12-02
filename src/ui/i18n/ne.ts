/**
 * English to Nepali for the texts of the interface. The names that the engine already has in Devanagari
 * (signs, grahas, stars, tithis, yogas, karanas, weekdays, months, bhavas) are taken from there; the words
 * of the interface itself are in `ne-words.ts`. A text that is in neither stays in English.
 */
import * as E from "../../engine";
import { WORDS } from "./ne-words";

export const NE_SIGN_ABBR: Record<string, string> = Object.fromEntries(E.SIGN_ABBR.map((a, i) => [a, E.SIGNS_NE[i]]));
export const NE: Record<string, string> = {};
const zip = (en: readonly string[], ne: readonly string[]) => en.forEach((x, i) => { NE[x] = ne[i]; });
// Some English names serve two things (Pushya, Magha, Jyeshtha and Sravana are stars and lunar months; Chaitra is a lunar and a solar month).
// The later table wins: stars over months, the solar months of the B.S. calendar over the lunar ones. A view that shows a lunar month gives its Nepali name itself.
zip(E.LUNAR_MONTHS, E.LUNAR_MONTHS_NE);
zip(E.BS_MONTHS, E.BS_MONTHS_NE);
zip(E.SIGNS, E.SIGNS_NE);
zip(E.SIGN_SANSKRIT, E.SIGNS_NE);
zip(E.SIGN_ABBR, E.SIGNS_NE);
zip(E.YOGAS, E.YOGAS_NE);
zip(E.WEEKDAYS, E.WEEKDAYS_NE);
zip(E.BHAVA_NAMES, E.BHAVA_NAMES_NE);
zip(E.NAKSHATRAS, E.NAKSHATRAS_NE);
// the stars as the Sarvatobhadra chakra shortens them
zip(E.NAKSHATRAS.map((x) => x.slice(0, 6)), E.NAKSHATRAS_NE);
NE.Abhijit = "अभिजित्";
NE.Abhiji = "अभिजित्";
zip(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], E.AD_MONTHS_NE);
for (const g of E.GRAHAS) {
  NE[g] = E.GRAHAS_NE[g];
  NE[E.GRAHA_SANSKRIT[g]] = E.GRAHAS_NE[g];
  NE[E.GRAHA_ABBR[g]] = E.GRAHA_ABBR_NE[g];
}
NE.Lagna = "लग्न";
NE.As = "ल";
for (let i = 0; i < 30; i++) NE[E.tithiName(i)] = i % 15 === 14 ? E.tithiNe(i) : `${E.PAKSHA_NE[i < 15 ? 0 : 1]} ${E.tithiNe(i)}`;
E.TITHIS.forEach((t, i) => { NE[t] = E.tithiNe(i); });
for (let i = 0; i < 60; i++) NE[E.karanaName(i)] = E.karanaNe(i);
for (const table of [E.VARNA_NE, E.VASHYA_NE, E.YONI_NE, E.GANA_NE, E.NADI_NE]) Object.assign(NE, table);
const DIGNITY: Record<E.Dignity, string> = { exalted: "उच्च", moolatrikona: "मूलत्रिकोण", own: "स्वराशि", greatFriend: "अधिमित्र", friend: "मित्र", neutral: "सम", enemy: "शत्रु", greatEnemy: "अधिशत्रु", debilitated: "नीच" };
for (const [k, label] of Object.entries(E.DIGNITY_LABEL)) {
  NE[label] = DIGNITY[k as E.Dignity];
  NE[label.toLowerCase()] = DIGNITY[k as E.Dignity];
}
Object.assign(NE, WORDS);
