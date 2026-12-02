/**
 * Nepali for the interface. The pages are written in English; when the language is Nepali, every piece of
 * text is looked up here as it becomes an element (see `jsx-runtime.ts`) and replaced when the dictionary
 * has it. A text made of known parts ("Pushya 1", "Great enemy, retrograde", "Mars – Rahu") is translated
 * part by part, but only when every part is known: a text is shown wholly in Nepali or wholly in English,
 * never half and half. Numerals are written in Devanagari in what is shown in Nepali.
 */
import { getLanguage } from "./lang";
import { NE, NE_SIGN_ABBR } from "./ne";

const DIGITS = "०१२३४५६७८९";
/** Numerals in Devanagari; the names of divisional charts (D-9) keep theirs. */
const digits = (s: string): string => s.replace(/D-\d+|\d/g, (m) => (m.length > 1 ? m : DIGITS[Number(m)]));
const ORDINALS = ["", "पहिलो", "दोस्रो", "तेस्रो", "चौथो", "पाँचौं", "छैटौं", "सातौं", "आठौं", "नवौं", "दसौं", "एघारौं", "बाह्रौं"];
const DEVANAGARI = /[\u0900-\u097f]/;
const LATIN = /[A-Za-z]{2}/;
const SEPARATORS = [" · ", "; ", ", ", " – ", " / ", ": "];
const COMPASS: Record<string, string> = { N: "उ.", S: "द.", E: "पू.", W: "प." };

/** Texts met while the language was Nepali that the dictionary did not have: the list to translate next (read it in the console as `__i18nMissing`). */
const missing = new Set<string>();
if (typeof window !== "undefined") (window as unknown as { __i18nMissing: Set<string> }).__i18nMissing = missing;
const cache = new Map<string, string | null>();

/** The text in Nepali, or null when some part of it is not known. */
function core(s: string): string | null {
  const known = NE[s];
  if (known !== undefined) return known;
  // Nothing to translate: already Nepali (a name typed in Devanagari, a sentence built by `tx`), or figures and signs only.
  if (DEVANAGARI.test(s) || !LATIN.test(s) || /^UTC ?[+−-][\d:]+$/.test(s)) return s.replace(/^(\d+°\d+′) ([NSEW])$/, (_, a, c) => `${a} ${COMPASS[c]}`);
  if (cache.has(s)) return cache.get(s)!;
  const out = compose(s);
  if (cache.size < 20000) cache.set(s, out);
  return out;
}
function compose(s: string): string | null {
  let m: RegExpMatchArray | null;
  // "3rd", "3rd house"
  if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)( house)?$/)) && Number(m[1]) >= 1 && Number(m[1]) <= 12) return ORDINALS[Number(m[1])] + (m[2] ? " भाव" : "");
  // "14 Li 48′ 02″": a longitude with the sign abbreviated
  if ((m = s.match(/^(\d{1,2}) ([A-Z][a-z]) (\d.*)$/)) && NE_SIGN_ABBR[m[2]]) return `${NE_SIGN_ABBR[m[2]]} ${m[1]}° ${m[3]}`;
  // "2052-05-15 BS*", "1995-08-31 AD"
  if ((m = s.match(/^([\d\s:.-]+) (BS\*?|AD)$/))) return `${m[1]} ${m[2] === "AD" ? "ई.सं." : m[2] === "BS" ? "वि.सं." : "वि.सं.*"}`;
  // "enters Aquarius", "until 2083-09-19 BS", "Sun hora"
  if ((m = s.match(/^enters (.+)$/))) { const a = core(m[1]); if (a !== null) return `${a}मा प्रवेश`; }
  if ((m = s.match(/^until (.+)$/))) { const a = core(m[1]); if (a !== null) return `${a} सम्म`; }
  if ((m = s.match(/^(.+) hora$/))) { const a = core(m[1]); if (a !== null) return `${a} होरा`; }
  // "Mangsir 2083 BS", and the titles made with it
  if ((m = s.match(/^([A-Z][a-z]+) (\d{4}) (BS\*?|AD)$/)) && NE[m[1]]) return `${m[3] === "AD" ? "ई.सं." : "वि.सं."} ${m[2]} ${NE[m[1]]}${m[3] === "BS*" ? "*" : ""}`;
  if ((m = s.match(/^(Panchanga|Ephemeris) for (.+)$/))) { const a = core(m[2]); if (a !== null) return `${a}को ${m[1] === "Panchanga" ? "पञ्चाङ्ग" : "ग्रहस्थिति तालिका"}`; }
  if ((m = s.match(/^Planetary movements in (.+)$/))) { const a = core(m[1]); if (a !== null) return `${a}मा ग्रह सञ्चार`; }
  // the basis of a koota: "Bride Deva, groom Deva", "Sign lords Moon and Mars", "Groom's sign is the 10th from the bride's"
  if ((m = s.match(/^Bride (.+), groom (.+)$/))) { const a = core(m[1]); const b = core(m[2]); if (a !== null && b !== null) return `वधू ${a}, वर ${b}`; }
  if ((m = s.match(/^Sign lords (.+) and (.+)$/))) { const a = core(m[1]); const b = core(m[2]); if (a !== null && b !== null) return `राशि स्वामी ${a} र ${b}`; }
  if ((m = s.match(/^Groom's sign is the (\d{1,2})(?:st|nd|rd|th) from the bride's$/))) return `वरको राशि वधूको राशिबाट ${ORDINALS[Number(m[1])]}`;
  // "in the 5th from" (a choice between two grahas)
  if ((m = s.match(/^in the (\d{1,2})(?:st|nd|rd|th) from$/))) return `${ORDINALS[Number(m[1])]} स्थानमा, यसबाट`;
  // "Transit Mars"
  if ((m = s.match(/^Transit (.+)$/))) { const a = core(m[1]); if (a !== null) return `गोचर ${a}`; }
  // "Varnada of house 4"
  if ((m = s.match(/^Varnada of house (\d{1,2})$/))) return `भाव ${m[1]} को वर्णद`;
  // "Hamsa yoga"
  if ((m = s.match(/^(.+) yoga$/))) { const a = core(m[1]); if (a !== null) return `${a} योग`; }
  // "on 2nd" (argala on a house)
  if ((m = s.match(/^on (\d{1,2})(?:st|nd|rd|th)$/)) && Number(m[1]) <= 12) return `${ORDINALS[Number(m[1])]}मा`;
  // "2069-01-23 09:32 BS to 2085-01-22 11:56 BS*"
  if ((m = s.match(/^(.+ (?:BS\*?|AD)) to (.+ (?:BS\*?|AD))$/))) { const a = core(m[1]); const b = core(m[2]); if (a !== null && b !== null) return `${a} देखि ${b} सम्म`; }
  // "Ashtakavarga of Moon", "Prastara ashtakavarga of Moon"
  if ((m = s.match(/^(Prastara ashtakavarga|Ashtakavarga) of (.+)$/))) { const a = core(m[2]); if (a !== null) return `${a}को ${m[1] === "Ashtakavarga" ? "अष्टकवर्ग" : "प्रस्तार अष्टकवर्ग"}`; }
  // the rules of yogas that carry values
  const ord = (x: string): string => ORDINALS[parseInt(x, 10)] ?? x;
  if ((m = s.match(/^(.+) in a quadrant from the lagna, in its own, moolatrikona or exaltation sign\.$/))) { const a = core(m[1]); if (a !== null) return `${a} लग्नबाट केन्द्रमा, स्वराशि, मूलत्रिकोण वा उच्चमा।`; }
  if ((m = s.match(/^All seven planets in (movable|fixed|dual) signs\.$/))) return `सातै ग्रह ${{ movable: "चर", fixed: "स्थिर", dual: "द्विस्वभाव" }[m[1] as "movable" | "fixed" | "dual"]} राशिमा।`;
  if ((m = s.match(/^The seven planets in (\d) signs?\.$/))) return `सात ग्रह ${m[1]} राशिमा।`;
  if ((m = s.match(/^For this lagna: (.+) in the 5th and (.+) in the 11th\.$/))) { const a = core(m[1]); const b = core(m[2]); if (a !== null && b !== null) return `यस लग्नका लागि: ${a} पाँचौंमा र ${b} एघारौंमा।`; }
  if ((m = s.match(/^For this lagna: (.+) in the lagna, joined or aspected by (.+)\.$/))) { const a = core(m[1]); const b = core(m[2]); if (a !== null && b !== null) return `यस लग्नका लागि: ${a} लग्नमा, ${b}सँग युत वा दृष्ट।`; }
  if ((m = s.match(/^Benefics in the (.+)\.$/))) { const a = core(m[1]); if (a !== null) return `${a}मा शुभ ग्रह।`; }
  if ((m = s.match(/^The (\d+)(?:st|nd|rd|th) lord in the (\d+)(?:st|nd|rd|th) house\.$/))) return `${ord(m[1])} भावेश ${ord(m[2])} भावमा।`;
  if ((m = s.match(/^The (\d+)(?:st|nd|rd|th) lord in the (\d+)(?:st|nd|rd|th) or the (\d+)(?:st|nd|rd|th)\.$/))) return `${ord(m[1])} भावेश ${ord(m[2])} वा ${ord(m[3])} भावमा।`;
  if ((m = s.match(/^The lords of the ([\d a-z,]+) together or in the 7th from each other\.$/))) return `${m[1].split(", ").map(ord).join(", ")} भावका स्वामी सँगै वा एकअर्काबाट सातौंमा।`;
  if ((m = s.match(/^The navamsa dispositor of the (\d+)(?:st|nd|rd|th) lord is exalted and joins the 9th lord\.$/))) return `${ord(m[1])} भावेशको नवांशेश उच्च भई नवमेशसँग युत।`;
  if ((m = s.match(/^The seven planets fill the four houses from the (\d+)(?:st|nd|rd|th) and nothing else\.$/))) return `सात ग्रहले ${ord(m[1])} भावदेखिका चार भाव मात्र भरेका।`;
  if ((m = s.match(/^The seven planets in the seven houses from the (\d+)(?:st|nd|rd|th)\.$/))) return `सात ग्रह ${ord(m[1])} भावदेखिका सात भावमा।`;
  // "Vimsottari dasa"
  if ((m = s.match(/^(.+) das[ah]$/))) { const a = core(m[1]); if (a !== null) return `${a} दशा`; }
  // "name (remark)"
  if ((m = s.match(/^(.+?) \(([^()]+)\)$/))) {
    const a = core(m[1]);
    const b = core(m[2]);
    if (a !== null && b !== null) return `${a} (${b})`;
  }
  for (const sep of SEPARATORS) {
    if (!s.includes(sep)) continue;
    const done = s.split(sep).map((p) => core(p));
    if (done.every((p) => p !== null)) return done.join(sep);
  }
  // "Venus (lord of the 1st) and Saturn (lord of the 9th)", "10th and 9th"
  if ((m = s.match(/^(.+) and (.+)$/))) { const a = core(m[1]); const b = core(m[2]); if (a !== null && b !== null) return `${a} र ${b}`; }
  // "lord of the 9th"
  if ((m = s.match(/^lord of the (\d{1,2})(?:st|nd|rd|th)$/)) && Number(m[1]) >= 1 && Number(m[1]) <= 12) return `${ORDINALS[Number(m[1])]} भावेश`;
  // "Jupiter (lord of the 8th) in the 6th"
  if ((m = s.match(/^(.+) in the (\d{1,2})(?:st|nd|rd|th)$/)) && Number(m[2]) >= 1 && Number(m[2]) <= 12) { const a = core(m[1]); if (a !== null) return `${a} ${ORDINALS[Number(m[2])]} भावमा`; }
  // "Jupiter in Aquarius"
  if ((m = s.match(/^(.+) in ([A-Z][a-z]+)$/)) && NE[m[2]]) { const who = core(m[1]); if (who !== null) return `${NE[m[2]]}मा ${who}`; }
  // "Su Mo (Sa)": abbreviations in a row
  const words = s.split(" ");
  if (words.length > 1 && words.every((w) => w.length <= 4 && NE[w.replace(/^\((.+)\)$/, "$1")] !== undefined)) return words.map((w) => w.replace(/^(\(?)([^()]+)(\)?)$/, (_, a, b, c) => a + NE[b] + c)).join(" ");
  // "Pushya 1", "House 10": a name and a number
  if ((m = s.match(/^(.+?) (\d[\d.]*)$/))) { const a = core(m[1]); if (a !== null) return `${a} ${m[2]}`; }
  return null;
}

/** A text of the interface in the language in force. */
export function translate(text: string): string {
  if (getLanguage() !== "ne" || !text.trim()) return text;
  const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
  const ne = core(m[2]);
  if (ne === null) {
    if (missing.size < 5000) missing.add(m[2]);
    return text;
  }
  return m[1] + digits(ne) + m[3];
}
/** A number as it is written in the language in force. */
export const localNumber = (n: number | string): string => (getLanguage() === "ne" ? digits(String(n)) : String(n));
/**
 * A sentence with values in it: `tx("Saturn in {0}, {1} from the Moon", sign, ordinal)`. The sentence is looked
 * up whole, so that the values can stand where Nepali wants them; each value is translated by itself.
 */
export function tx(template: string, ...values: (string | number)[]): string {
  const fill = (t: string, value: (v: string) => string) => t.replace(/\{(\d)\}/g, (_, i) => value(String(values[Number(i)])));
  if (getLanguage() !== "ne") return fill(template, (v) => v);
  const known = NE[template];
  if (known === undefined) {
    if (missing.size < 5000) missing.add(template);
    return fill(template, (v) => v);
  }
  return digits(fill(known, (v) => core(v) ?? v));
}
