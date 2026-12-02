/**
 * Yogas of the rasi chart or of any varga, found by the rules of the reference program: the same
 * combinations, in the same groups and order. Each entry states the rule that was applied, so it can be
 * checked against the chart. Houses are whole signs from the lagna of the chart examined; lords are the
 * plain sign lords; "linked" means in the same sign or in signs joined by rasi drishti.
 */
import { GRAHAS, Graha, SEVEN, compoundRelation, houseFrom, isOdd, naturalRelation, ownSigns, signLord } from "./base.js";
import { Chart, signIn } from "./chart.js";
import { MOOLATRIKONA_SIGN, bhavaArudhas, charaKarakas, exaltationSign, signsLinked } from "./points.js";

export type YogaCategory = "Pancha maha purusha" | "Solar" | "Lunar" | "Naabhasa" | "Other" | "Raja" | "Raja sambandha" | "Dhana" | "Daridra" | "Parivraja" | "Additional";
export interface Yoga {
  name: string;
  category: YogaCategory;
  definition: string;
  /** Planets or houses that form the yoga in this chart. */
  formedBy: string;
}

const BENEFICS: Graha[] = ["Moon", "Mercury", "Jupiter", "Venus"];
const MALEFICS: Graha[] = ["Sun", "Mars", "Saturn", "Rahu", "Ketu"];
const ORDINAL = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"];
const mod = (x: number, m: number) => ((x % m) + m) % m;

/** Graha drishti by sign as the raja yoga rule takes it: the 7th for all but Ketu, and the special aspects of Mars, Jupiter, Saturn and Rahu. */
function aspectsBySign(g: Graha, from: number, to: number): boolean {
  if (g === "Ketu") return false;
  const d = mod(to - from, 12);
  if (d === 6) return true;
  if (g === "Mars") return d === 3 || d === 7;
  if (g === "Jupiter") return d === 4 || d === 8;
  if (g === "Saturn") return d === 2 || d === 9;
  if (g === "Rahu") return d === 4 || d === 8 || d === 1;
  return false;
}

/** Dhana yogas by lagna sign: the first planet in the 5th and the others in the 11th. */
const DHANA_5_11: Graha[][] = [
  ["Sun", "Saturn", "Moon", "Jupiter"], ["Mercury", "Jupiter", "Moon", "Mars"], ["Venus", "Mars"], ["Mars", "Venus"], ["Jupiter", "Mercury"], ["Saturn", "Moon", "Sun"],
  ["Saturn", "Sun", "Moon"], ["Jupiter", "Mercury"], ["Mars", "Venus"], ["Venus", "Mars"], ["Mercury", "Jupiter", "Moon", "Mars"], ["Moon", "Saturn"],
];
/** Dhana yogas by lagna sign: the first planet in the lagna, linked with each of the others. */
const DHANA_LAGNA: Graha[][] = [
  ["Mars", "Mercury", "Venus", "Saturn"], ["Venus", "Mercury", "Saturn"], ["Mercury", "Jupiter", "Saturn"], ["Moon", "Mercury", "Jupiter"], ["Sun", "Mars", "Jupiter"], ["Mercury", "Jupiter", "Saturn"],
  ["Venus", "Mercury", "Saturn"], ["Mars", "Mercury", "Venus", "Saturn"], ["Jupiter", "Mars", "Mercury"], ["Saturn", "Mars", "Jupiter"], ["Saturn", "Mars", "Jupiter"], ["Jupiter", "Mars", "Mercury"],
];

/** All yogas found in D-n. */
export function findYogas(chart: Chart, n = 1): Yoga[] {
  const out: Yoga[] = [];
  const add = (name: string, category: YogaCategory, definition: string, formedBy: string) => out.push({ name, category, definition, formedBy: [...new Set(formedBy.split(", "))].join(", ") });
  const S = (id: string) => signIn(chart, id, n);
  const lagna = S("Lagna");
  const sgn = (house: number) => mod(lagna + house - 1, 12);
  /** House (1..12) of a body from the lagna. */
  const H = (id: string) => houseFrom(lagna, S(id));
  const L = (house: number): Graha => signLord(sgn(house));
  const from = (a: string, b: string) => mod(S(b) - S(a), 12);
  const kendraFrom = (a: string, b: string) => from(a, b) % 3 === 0;
  const konaFrom = (a: string, b: string) => from(a, b) % 4 === 0;
  const inKendra = (g: string) => (H(g) - 1) % 3 === 0;
  const inKona = (g: string) => (H(g) - 1) % 4 === 0;
  const inKendraKona = (g: string) => inKendra(g) || inKona(g);
  const count = (list: readonly Graha[], sign: number) => list.filter((g) => S(g) === mod(sign, 12)).length;
  const ben = (sign: number) => count(BENEFICS, sign);
  const mal = (sign: number) => count(MALEFICS, sign);
  const seven = (sign: number) => count(SEVEN, sign);
  const nine = (sign: number) => count(GRAHAS, sign);
  const owns = (g: Graha, sign: number) => signLord(sign) === g || (g === "Rahu" && sign === 10) || (g === "Ketu" && sign === 7);
  const exalted = (g: Graha) => S(g) === exaltationSign(chart, g);
  const debilitated = (g: Graha) => S(g) === (exaltationSign(chart, g) + 6) % 12;
  const ownOrExalted = (g: Graha) => owns(g, S(g)) || exalted(g);
  const linked = (a: string, b: string) => signsLinked(S(a), S(b));
  const dispositor = (g: Graha): Graha => signLord(S(g));
  /** In a friendly place: an own or exaltation sign, the sign of a natural friend, or of a compound friend or great friend. */
  const wellPlaced = (g: Graha) => ownOrExalted(g) || naturalRelation(g, dispositor(g)) > 0 || (dispositor(g) !== g && compoundRelation(g, dispositor(g), S(g), S(dispositor(g))) >= 1);
  const strong = (g: Graha) => inKendraKona(g) || wellPlaced(g);
  /** A graha that occupies or owns the 2nd or the 7th from the lagna is in the sign or has rasi drishti on it. */
  const maraka = (sign: number) => GRAHAS.some((p) => (S(p) === sgn(2) || S(p) === sgn(7) || owns(p, sgn(2)) || owns(p, sgn(7))) && signsLinked(S(p), sign));
  const navLord = (g: Graha): Graha => signLord(signIn(chart, g, 9));
  const names = (list: readonly string[]) => list.join(", ");
  const inHouses = (list: readonly Graha[], houses: number[]) => list.filter((g) => houses.includes(H(g)));
  const lordText = (house: number) => `${L(house)} (lord of the ${ORDINAL[house]})`;

  // ------------------------------------------------------------ 1. Pancha maha purusha
  const maha: [Graha, string, number[]][] = [["Jupiter", "Hamsa", [8, 11, 3]], ["Venus", "Malavya", [1, 6, 11]], ["Mercury", "Bhadra", [2, 5]], ["Mars", "Ruchaka", [0, 7, 9]], ["Saturn", "Sasa", [9, 10, 6]]];
  for (const [g, name, signs] of maha) if (inKendra(g) && signs.includes(S(g))) add(`${name} yoga`, "Pancha maha purusha", `${g} in a quadrant from the lagna, in its own, moolatrikona or exaltation sign.`, `${g} in the ${ORDINAL[H(g)]}`);

  // ------------------------------------------------------------ 2. Solar
  const five: Graha[] = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
  const flank = (centre: Graha, names3: [string, string, string], other: string, category: YogaCategory): boolean => {
    const second = five.filter((g) => from(centre, g) === 1);
    const twelfth = five.filter((g) => from(centre, g) === 11);
    if (second.length && twelfth.length) add(`${names3[0]} yoga`, category, `Planets other than the ${other} in both the 2nd and the 12th from the ${centre}.`, names([...second, ...twelfth]));
    else if (second.length) add(`${names3[1]} yoga`, category, `Planets other than the ${other} in the 2nd from the ${centre}.`, names(second));
    else if (twelfth.length) add(`${names3[2]} yoga`, category, `Planets other than the ${other} in the 12th from the ${centre}.`, names(twelfth));
    return second.length + twelfth.length > 0;
  };
  flank("Sun", ["Ubhayachari", "Vesi", "Vasi"], "Moon", "Solar");
  if ([0, 6].includes(from("Sun", "Mercury"))) add("Nipuna (Budha-Aditya) yoga", "Solar", "The Sun and Mercury together or in the 7th from each other.", "Sun, Mercury");

  // ------------------------------------------------------------ 3. Lunar
  if (!flank("Moon", ["Durudhara", "Sunapha", "Anapha"], "Sun", "Lunar") && !SEVEN.some((g) => g !== "Moon" && inKendra(g))) add("Kemadruma yoga", "Lunar", "No planet in the 2nd or 12th from the Moon (the Sun not counted) and none but the Moon in a quadrant from the lagna.", "Moon");
  if ([0, 6].includes(from("Moon", "Mars"))) add("Chandra-Mangala yoga", "Lunar", "The Moon and Mars together or in the 7th from each other.", "Moon, Mars");
  if (kendraFrom("Moon", "Jupiter")) add("Gaja-Kesari yoga", "Lunar", "The Moon and Jupiter in quadrants from each other.", "Moon, Jupiter");
  {
    const there = SEVEN.filter((g) => [5, 6, 7].includes(from("Moon", g)));
    const good = there.filter((g) => g === "Mercury" || g === "Jupiter" || g === "Venus");
    if (good.length > 1 && there.length - good.length <= good.length) add("Adhi yoga", "Lunar", "At least two of Mercury, Jupiter and Venus in the 6th, 7th and 8th from the Moon, and no more of the other planets there than of these.", names(good));
  }

  // ------------------------------------------------------------ 4. Naabhasa (the seven planets, houses from the lagna)
  {
    const occupied = Array.from({ length: 12 }, (_, s) => seven(s) > 0);
    const houseOccupied = (h0: number) => occupied[mod(lagna + h0, 12)];
    /** Every planet is in one of these houses (0-based). */
    const allIn = (h0s: number[]) => occupied.every((on, s) => !on || h0s.includes(mod(s - lagna, 12)));
    /** Every one of these houses is occupied and no planet is elsewhere. */
    const exactly = (h0s: number[]) => allIn(h0s) && h0s.every(houseOccupied);
    const nb = (name: string, definition: string) => add(`${name} yoga`, "Naabhasa", definition, "The seven planets");
    const quality = ["movable", "fixed", "dual"];
    ["Rajju", "Musala", "Nala"].forEach((name, q) => { if (occupied.every((on, s) => !on || s % 3 === q)) nb(name, `All seven planets in ${quality[q]} signs.`); });
    const kendras = [0, 3, 6, 9].map((k) => mod(lagna + k, 12));
    if (kendras.filter((s) => ben(s) > 0 && mal(s) <= ben(s)).length > 2) nb("Maala", "Three quadrants held by benefics, with no more malefics than benefics in them.");
    if (kendras.filter((s) => mal(s) > 0 && ben(s) <= mal(s)).length > 2) nb("Sarpa", "Three quadrants held by malefics, with no more benefics than malefics in them.");
    if ([[0, 3], [3, 6], [6, 9], [9, 0]].some(allIn)) nb("Gada", "All seven planets in two successive quadrants.");
    if (allIn([0, 6])) nb("Sakata", "All seven planets in the 1st and 7th houses.");
    if (allIn([3, 9])) nb("Vihanga", "All seven planets in the 4th and 10th houses.");
    if (allIn([0, 4, 8])) nb("Sringataka", "All seven planets in the trines from the lagna.");
    if ([[1, 5, 9], [2, 6, 10], [3, 7, 11]].some(allIn)) nb("Hala", "All seven planets in signs trine to one another that are not the trines from the lagna.");
    const benLead = (h0: number) => ben(lagna + h0) > mal(lagna + h0);
    const malLead = (h0: number) => mal(lagna + h0) > ben(lagna + h0);
    if (benLead(0) && benLead(6) && malLead(3) && malLead(9)) nb("Vajra", "Benefics prevail in the 1st and 7th and malefics in the 4th and 10th.");
    if (benLead(3) && benLead(9) && malLead(0) && malLead(6)) nb("Yava", "Malefics prevail in the 1st and 7th and benefics in the 4th and 10th.");
    if (exactly([0, 3, 6, 9])) nb("Kamala", "The seven planets fill the four quadrants and nothing else.");
    if (exactly([1, 4, 7, 10]) || exactly([2, 5, 8, 11])) nb("Vapi", "The seven planets fill the four succedent houses, or the four cadent houses, and nothing else.");
    ([["Yupa", 0], ["Sara", 3], ["Sakti", 6], ["Danda", 9]] as [string, number][]).forEach(([name, h0]) => { if (exactly([0, 1, 2, 3].map((k) => (h0 + k) % 12))) nb(name, `The seven planets fill the four houses from the ${ORDINAL[h0 + 1]} and nothing else.`); });
    for (let start = 0, run = 0, first = 0; start < 24; start++) {
      if (!occupied[start % 12]) { run = 0; continue; }
      if (run === 0) first = mod(start - lagna, 12);
      if (++run === 7) {
        const name = ({ 0: "Nauka", 3: "Koota", 6: "Chatra", 9: "Chapa" } as Record<number, string>)[first] ?? "Ardha-Chandra";
        nb(name, first % 3 === 0 ? `The seven planets in the seven houses from the ${ORDINAL[first + 1]}.` : "The seven planets in seven successive houses that start from a succedent or cadent house.");
        break;
      }
    }
    if (exactly([0, 2, 4, 6, 8, 10])) nb("Chakra", "The seven planets fill the six odd houses and nothing else.");
    if (exactly([1, 3, 5, 7, 9, 11])) nb("Samudra", "The seven planets fill the six even houses and nothing else.");
    const signsHeld = occupied.filter(Boolean).length;
    nb(["", "Gola", "Yuga", "Soola", "Kedara", "Pasa", "Dama", "Veena"][signsHeld], `The seven planets in ${signsHeld} sign${signsHeld === 1 ? "" : "s"}.`);
  }

  // ------------------------------------------------------------ 5. Other named yogas
  const o = (name: string, definition: string, formedBy: string) => add(`${name} yoga`, "Other", definition, formedBy);
  if (ben(sgn(2)) > 0 && ben(sgn(12)) > 0) o("Subha", "Benefics in both the 2nd and the 12th house.", names(inHouses(BENEFICS, [2, 12])));
  if (mal(sgn(2)) > 0 && mal(sgn(12)) > 0) o("Asubha", "Malefics in both the 2nd and the 12th house.", names(inHouses(MALEFICS, [2, 12])));
  if ([0, 6].includes(from("Mars", "Jupiter"))) o("Guru-Mangala", "Jupiter and Mars together or in the 7th from each other.", "Jupiter, Mars");
  {
    const tenth = sgn(10);
    const tenthFromMoon = mod(S("Moon") + 9, 12);
    if (mal(tenth) === 0 && mal(tenthFromMoon) === 0 && (ben(tenth) > 0 || ben(tenthFromMoon) > 0)) o("Amala", "Only benefics in the 10th from the lagna or from the Moon.", names(BENEFICS.filter((g) => S(g) === tenth || S(g) === tenthFromMoon)));
  }
  if ([1, 4, 7, 10].filter((h) => ben(sgn(h)) > 0).length > 1 && mal(sgn(7)) === 0 && mal(sgn(8)) === 0) o("Parvata", "Benefics in at least two quadrants and no malefic in the 7th or the 8th.", names(BENEFICS.filter(inKendra)));
  if (L(4) !== "Jupiter" && kendraFrom(L(4), "Jupiter") && strong(L(1))) o("Kahala", "Jupiter and the 4th lord in quadrants from each other, with a strong lagna lord.", `${lordText(4)}, Jupiter`);
  else if (S(L(4)) === S(L(10)) && ownOrExalted(L(4))) o("Kahala", "The 4th lord in its own or exaltation sign, joined by the 10th lord.", `${lordText(4)}, ${lordText(10)}`);
  if (exalted(L(1)) && inKendra(L(1)) && linked(L(1), "Jupiter")) o("Chamara", "The lagna lord exalted in a quadrant and linked with Jupiter.", `${lordText(1)}, Jupiter`);
  else if (ben(sgn(7)) + ben(sgn(9)) + ben(sgn(10)) > 1) o("Chamara", "Two benefics in the 7th, 9th and 10th houses.", names(inHouses(BENEFICS, [7, 9, 10])));
  if (L(5) !== L(6) && kendraFrom(L(5), L(6)) && strong(L(1))) o("Sankha", "The 5th and 6th lords in quadrants from each other, with a strong lagna lord.", `${lordText(5)}, ${lordText(6)}`);
  else if (L(1) !== L(10) && S(L(1)) === S(L(10)) && S(L(1)) % 3 === 0 && strong(L(9))) o("Sankha", "The lagna lord and the 10th lord together in a movable sign, with a strong 9th lord.", `${lordText(1)}, ${lordText(10)}, ${lordText(9)}`);
  if ([1, 2, 7, 12].every((h) => nine(sgn(h)) > 0) && strong(L(9))) o("Bheri", "Planets in the 1st, 2nd, 7th and 12th houses, with a strong 9th lord.", names(inHouses(GRAHAS, [1, 2, 7, 12])));
  else if (kendraFrom("Jupiter", L(1)) && kendraFrom("Jupiter", "Venus") && strong(L(9))) o("Bheri", "Jupiter, Venus and the lagna lord in quadrants from one another, with a strong 9th lord.", `${lordText(1)}, Jupiter, Venus, ${lordText(9)}`);
  {
    const dignified = GRAHAS.filter((g) => inKendraKona(g) && ownOrExalted(g));
    if (dignified.length > 1 && strong(L(1))) o("Mridanga", "Planets in own or exaltation signs in quadrants and trines, with a strong lagna lord.", names(dignified));
  }
  if (S(L(7)) === sgn(10) && exalted(L(7)) && S(L(9)) === S(L(10))) o("Sreenatha", "The 7th lord exalted in the 10th, and the 10th lord with the 9th lord.", `${lordText(7)}, ${lordText(9)}, ${lordText(10)}`);
  if (ben(sgn(1)) > 0 && ben(sgn(9)) > 0 && nine(sgn(5)) > 0 && mal(sgn(4)) > 0 && mal(sgn(8)) > 0) o("Matsya", "Benefics in the 1st and 9th, a planet in the 5th, malefics in the 4th and 8th.", names(inHouses(GRAHAS, [1, 4, 5, 8, 9])));
  {
    const good = BENEFICS.filter((g) => [5, 6, 7].includes(H(g)) && wellPlaced(g));
    const bad = MALEFICS.filter((g) => [1, 3, 11].includes(H(g)) && ownOrExalted(g));
    if (good.length > 1 && bad.length > 1) o("Koorma", "Benefics in the 5th, 6th and 7th in own, exaltation or friendly signs, and malefics in the 1st, 3rd and 11th in own or exaltation signs.", names([...good, ...bad]));
  }
  if (S(L(2)) === sgn(9) && S(L(9)) === sgn(2) && inKendraKona(L(1))) o("Khadga", "The 2nd lord in the 9th, the 9th lord in the 2nd, and the lagna lord in a quadrant or trine.", `${lordText(1)}, ${lordText(2)}, ${lordText(9)}`);
  if (H("Saturn") === 10 && inKona("Moon") && lagna % 3 === 1 && inKendra("Venus") && ben(S("Moon")) > 1) o("Kusuma", "A fixed lagna, Venus in a quadrant, the Moon in a trine with a benefic, and Saturn in the 10th.", "Venus, Moon, Saturn");
  if (H("Jupiter") === 2 && linked("Jupiter", "Mercury") && linked("Jupiter", "Venus")) o("Kalanidhi", "Jupiter in the 2nd, linked with both Mercury and Venus.", "Jupiter, Mercury, Venus");
  {
    const d = dispositor(L(1));
    const four: Graha[] = [L(1), d, signLord(signIn(chart, d, 1)), navLord(d)];
    if (four.every((g) => ownOrExalted(g) || inKendraKona(g))) o("Kalpadruma (Parijata)", "The lagna lord, its dispositor, and that planet's rasi and navamsa dispositors are each in an own or exaltation sign or in a quadrant or trine.", names([...new Set(four)]));
  }
  if (ben(sgn(7)) > 0 && ben(sgn(8)) > 0 && mal(sgn(7)) === 0 && mal(sgn(8)) === 0) o("Lagnadhi", "Benefics and no malefics in the 7th and the 8th.", names(inHouses(BENEFICS, [7, 8])));
  if (S("Jupiter") === 8 && S(L(2)) === 8 && exalted(L(1))) o("Go", "The lagna lord exalted, and Jupiter in Sagittarius with the 2nd lord.", `${lordText(1)}, Jupiter, ${lordText(2)}`);
  if (exalted(L(11)) && S(L(11)) === S("Venus") && kendraFrom(L(1), L(11))) o("Vidyut", "The 11th lord exalted with Venus, in a quadrant from the lagna lord.", `${lordText(11)}, Venus, ${lordText(1)}`);
  if (S(L(4)) === sgn(10) && S(L(10)) === sgn(4) && exalted(L(1))) o("Chapa", "The 4th lord in the 10th, the 10th lord in the 4th, and the lagna lord exalted.", `${lordText(1)}, ${lordText(4)}, ${lordText(10)}`);
  if (S(L(1)) === S("Moon")) {
    const d = dispositor(L(1));
    const friendly = dispositor(d) === d || compoundRelation(d, dispositor(d), S(d), S(dispositor(d))) === 2;
    if ((inKendra(d) || friendly) && signsLinked(lagna, S(d)) && nine(lagna) > 0) o("Pushkala", "The lagna lord with the Moon; their dispositor in a quadrant, its own sign or a great friend's sign, and linked with the lagna; a planet in the lagna.", `${lordText(1)}, Moon, ${d}`);
  }
  if (S("Jupiter") === mod(S(L(9)) + 8, 12) && ben(S("Jupiter") + 8) > 0 && H("Saturn") === 10) o("Makuta", "Jupiter in the 9th from the 9th lord, a benefic in the 9th from Jupiter, and Saturn in the 10th.", `Jupiter, ${lordText(9)}, Saturn`);
  if (exalted(L(10)) && debilitated(L(6))) o("Jaya", "The 10th lord exalted and the 6th lord debilitated.", `${lordText(10)}, ${lordText(6)}`);
  ([[6, "Harsha"], [8, "Sarala"], [12, "Vimala"]] as [number, string][]).forEach(([h, name]) => { if (H(L(h)) === h) o(name, `The ${ORDINAL[h]} lord in the ${ORDINAL[h]} house.`, lordText(h)); });
  if (linked("Venus", "Saturn") && linked("Saturn", "Ketu") && linked("Ketu", "Venus")) o("Tapaswi", "Venus, Saturn and Ketu together or linked with one another.", "Venus, Saturn, Ketu");
  else if (konaFrom("Venus", "Saturn") && konaFrom("Venus", "Ketu")) o("Tapaswi", "Venus, Saturn and Ketu in trines from one another.", "Venus, Saturn, Ketu");
  const arudhas = bhavaArudhas(chart, n);
  const al = arudhas[0];
  if (ben(al + 2) + ben(al + 5) > 0 && mal(al + 2) + mal(al + 5) === 0) o("Sadhu", "Only benefics in the 3rd and the 6th from the arudha lagna.", names(BENEFICS.filter((g) => S(g) === mod(al + 2, 12) || S(g) === mod(al + 5, 12))));
  ([["Hari", 2, [1, 11, 7], "2nd, 12th and 8th from the 2nd lord"], ["Hara", 7, [3, 8, 7], "4th, 9th and 8th from the 7th lord"], ["Brahma", 1, [3, 9, 10], "4th, 10th and 11th from the lagna lord"]] as [string, number, number[], string][]).forEach(([name, h, offsets, where]) => {
    const signs = offsets.map((k) => mod(S(L(h)) + k, 12));
    const b = signs.reduce((t, s) => t + ben(s), 0);
    const m = signs.reduce((t, s) => t + mal(s), 0);
    if (b === 4 || (b > 2 && m < b)) o(name, `Benefics in the ${where}.`, names(BENEFICS.filter((g) => signs.includes(S(g)))));
  });
  if (kendraFrom(L(9), "Jupiter") && kendraFrom(L(11), "Venus") && (kendraFrom(L(1), "Mercury") || kendraFrom(L(10), "Mercury"))) o("Brahma", "Jupiter in a quadrant from the 9th lord, Venus from the 11th lord, and Mercury from the lagna lord or the 10th lord.", "Jupiter, Venus, Mercury");
  if (H(L(9)) === 2 && H(L(10)) === 2 && H(navLord(L(9))) === 2) o("Vishnu", "The 9th lord, the 10th lord and the navamsa dispositor of the 9th lord together in the 2nd.", `${lordText(9)}, ${lordText(10)}, ${navLord(L(9))}`);
  if (H(L(5)) === 9 && H(L(9)) === 10 && H(L(10)) === 5) o("Siva", "The 5th lord in the 9th, the 9th lord in the 10th and the 10th lord in the 5th.", `${lordText(5)}, ${lordText(9)}, ${lordText(10)}`);
  if (konaFrom("Moon", "Sun") && konaFrom("Moon", "Mars")) o("Trilochana", "The Sun, the Moon and Mars in trines from one another.", "Sun, Moon, Mars");
  if (exalted(navLord(L(10))) && H(navLord(L(10))) === 10 && H(L(1)) === 10) o("Gouri", "The navamsa dispositor of the 10th lord exalted in the 10th, with the lagna lord.", `${navLord(L(10))}, ${lordText(1)}`);
  if (lagna % 3 === 1 && signsLinked(lagna, S(L(6))) && S(navLord(L(6))) === S("Sun") && S(navLord(L(9))) === S("Sun")) o("Chandika", "A fixed lagna linked with the 6th lord, and the Sun joined by the navamsa dispositors of the 6th and 9th lords.", `${lordText(6)}, Sun, ${navLord(L(6))}, ${navLord(L(9))}`);
  if (inKendra(L(9)) && ownOrExalted(L(9)) && strong(L(1))) o("Lakshmi", "The 9th lord in a quadrant in its own or exaltation sign, with a strong lagna lord.", `${lordText(9)}, ${lordText(1)}`);
  if (H(L(10)) === 5 && inKendra("Mercury") && S("Sun") === 4 && (konaFrom("Moon", "Mercury") || konaFrom("Moon", "Jupiter")) && H("Mars") === 11) o("Sarada", "The 10th lord in the 5th, Mercury in a quadrant, the Sun in Leo, Mercury or Jupiter in a trine from the Moon, and Mars in the 11th.", `${lordText(10)}, Mercury, Sun, Jupiter, Mars`);
  for (const h of [2, 5, 11]) {
    const d = navLord(L(h));
    if (S(d) !== S(L(9)) || !exalted(d)) continue;
    o("Bharati", `The navamsa dispositor of the ${ORDINAL[h]} lord is exalted and joins the 9th lord.`, `${d}, ${lordText(9)}`);
    break;
  }
  if ((["Mercury", "Jupiter", "Venus"] as Graha[]).every((g) => H(g) === 2 || inKendraKona(g)) && wellPlaced("Jupiter")) o("Saraswati", "Mercury, Jupiter and Venus in quadrants, trines or the 2nd, with Jupiter in its own, exaltation or a friendly sign.", "Mercury, Jupiter, Venus");
  if (exalted("Saturn") && inKendra("Saturn") && inKendra("Jupiter") && inKendra("Venus")) o("Amsavatara", "Jupiter, Venus and an exalted Saturn in quadrants.", "Jupiter, Venus, Saturn");
  if (lagna % 3 === 1 && H(L(2)) === 10 && H(L(10)) === 2 && H(L(1)) === 11 && H(L(11)) === 1) o("Devendra", "A fixed lagna, with the 2nd and 10th lords exchanging houses and the 1st and 11th lords also.", `${lordText(1)}, ${lordText(2)}, ${lordText(10)}, ${lordText(11)}`);
  if (H(L(5)) === 11 && H(L(11)) === 5 && H("Moon") === 5) o("Indra", "The 5th lord in the 11th, and the 11th lord in the 5th with the Moon.", `${lordText(5)}, ${lordText(11)}, Moon`);
  if (H("Sun") === 10 && H(L(10)) === 3 && H("Saturn") === 3) o("Ravi", "The Sun in the 10th, and the 10th lord in the 3rd with Saturn.", `Sun, ${lordText(10)}, Saturn`);
  if (from("Moon", "Sun") === 1 && from("Moon", "Mercury") === 2 && [4, 8].includes(from("Moon", "Jupiter"))) o("Bhaskara", "From the Moon: the Sun in the 2nd, Mercury in the 3rd and Jupiter in the 5th or 9th.", "Sun, Mercury, Jupiter, Moon");
  if (SEVEN.every((g) => [lagna, S("Moon"), S("Sun")].includes(mod(S(g) + 8, 12)))) o("Kulavardhana", "Every planet in the 5th from the lagna, the Moon or the Sun.", "The seven planets");
  {
    const b = inHouses(BENEFICS, [3, 6, 10, 11]);
    if (b.length === 4 || (b.length > 2 && inHouses(MALEFICS, [3, 6, 10, 11]).length < b.length)) o("Vasumati", "Benefics in the 3rd, 6th, 10th and 11th houses.", names(b));
  }
  if (exalted("Sun") && H("Moon") === 9 && mod(S(L(10)) - sgn(7), 12) % 4 === 0 && linked(L(1), "Jupiter")) o("Gandharva", "The Sun exalted, the Moon in the 9th, the 10th lord in a trine from the 7th house, and the lagna lord linked with Jupiter.", `Sun, Moon, ${lordText(10)}, ${lordText(1)}, Jupiter`);

  // ------------------------------------------------------------ 6. Raja yogas
  const r = (name: string, definition: string, formedBy: string) => add(name, "Raja", definition, formedBy);
  {
    const seen: [Graha, Graha][] = [];
    for (const konaHouse of [9, 5, 1])
      for (const kendraHouse of [10, 1, 4, 7]) {
        const k = L(konaHouse);
        const q = L(kendraHouse);
        if (q === k) {
          if (kendraHouse !== 1 && konaHouse !== 1) r("Yogakaraka", "One planet owns both a quadrant and a trine.", `${k} (${ORDINAL[kendraHouse]} and ${ORDINAL[konaHouse]})`);
          continue;
        }
        const how = S(q) === S(k) ? "together" : aspectsBySign(q, S(q), S(k)) && aspectsBySign(k, S(k), S(q)) ? "aspecting each other" : signLord(S(q)) === k && signLord(S(k)) === q ? "in each other's signs" : null;
        if (!how) continue;
        const pair = `${q} (lord of the ${ORDINAL[kendraHouse]}) and ${k} (lord of the ${ORDINAL[konaHouse]}), ${how}`;
        if (kendraHouse === 1 && konaHouse === 9) r("Raja (Lakshmi) yoga", "The lagna lord and the 9th lord together, in mutual aspect or in each other's signs.", pair);
        else if (kendraHouse === 10 && konaHouse === 9) r("Raja (Dharma-Karmadhipati) yoga", "The 9th and 10th lords together, in mutual aspect or in each other's signs.", pair);
        else if (seen.some(([a, b]) => (a === q && b === k) || (a === k && b === q))) continue;
        else r("Raja yoga", "A quadrant lord and a trine lord together, in mutual aspect or in each other's signs.", pair);
        seen.push([q, k]);
      }
  }
  const karakas = charaKarakas(chart);
  const karaka = (abbr: string): Graha | undefined => karakas.find((x) => x.abbr.split("/").includes(abbr))?.graha;
  const ak = karakas[0].graha;
  const amk = karakas[1].graha;
  const firstOrFifthOrSame = (a: Graha, b: Graha) => ([1, 5].includes(H(a)) && [1, 5].includes(H(b))) || H(a) === H(b);
  const pk = karaka("PK");
  const pik = karaka("PiK");
  if (pk && firstOrFifthOrSame(ak, pk)) r("Raja yoga (Atmakaraka and Putrakaraka)", "The Atmakaraka and the Putrakaraka together, or each in the 1st or 5th.", `${ak}, ${pk}`);
  // (Without a Pitrikaraka the reference program reads the empty place as the lagna; the yoga is left out then.)
  if (pik && firstOrFifthOrSame(ak, pik)) r("Raja yoga (Atmakaraka and Pitrikaraka)", "The Atmakaraka and the Pitrikaraka together, or each in the 1st or 5th.", `${ak}, ${pik}`);
  {
    const tied = (g: Graha, point: string) => S(g) === S(point) || owns(g, S(point)) || signsLinked(S(g), S(point));
    const hasPoints = Boolean(chart.bodies.HL && chart.bodies.GL);
    for (const g of hasPoints ? GRAHAS : []) {
      if (!tied(g, "Lagna")) continue;
      const hl = tied(g, "HL");
      const gl = tied(g, "GL");
      if (hl && gl) r("Maha Yogada", "A planet tied to the lagna, the Hora Lagna and the Ghati Lagna by position, ownership or rasi drishti.", g);
      else if (gl) r("Yogada (Ghati Lagna)", "A planet tied to the lagna and the Ghati Lagna by position, ownership or rasi drishti.", g);
      else if (hl) r("Yogada (Hora Lagna)", "A planet tied to the lagna and the Hora Lagna by position, ownership or rasi drishti.", g);
    }
  }
  if ([1, 5, 7].includes(H(L(9))) && [1, 5, 7].includes(H(ak))) r("Raja yoga", "The Atmakaraka and the 9th lord in the lagna, the 5th or the 7th.", `${ak}, ${lordText(9)}`);
  {
    // (The reference program counts the 2nd twice and leaves out the 4th.)
    const weight = (sign: number) => ben(sign + 1) + ben(sign + 3) + ben(sign + 4);
    if (weight(S(ak)) > 2 && weight(S(L(1))) > 2) r("Raja yoga", "Three or more benefics in the 2nd, 4th and 5th from both the Atmakaraka and the lagna lord.", `${ak}, ${lordText(1)}`);
  }
  if (inHouses(BENEFICS, [1, 4, 7, 10]).length === 4 && inHouses(MALEFICS, [3, 6, 11]).length === 5) r("Raja yoga", "All the benefics in quadrants and all the malefics in the 3rd, 6th and 11th.", "The nine grahas");
  const lagnaLordOnLagna = signsLinked(lagna, S(L(1)));
  {
    const fallen = [6, 8, 12].filter((h) => debilitated(L(h)));
    if (ownOrExalted(L(1)) && lagnaLordOnLagna && fallen.length) r("Raja yoga", "The lagna lord in its own or exaltation sign, in or aspecting the lagna, and a lord of the 6th, 8th or 12th debilitated.", names([lordText(1), ...fallen.map(lordText)]));
  }
  if ((S(L(5)) === S(L(9)) || S(L(5)) === S(L(1))) && [1, 4, 10].includes(H(L(5)))) r("Raja yoga", "The 5th lord with the lagna lord or the 9th lord, in the 1st, 4th or 10th.", lordText(5));
  if ([0, 6].includes(from(L(9), L(5)))) r("Raja yoga", lagnaLordOnLagna ? "The 5th and 9th lords together or in the 7th from each other, with the lagna lord in or aspecting the lagna." : "The 5th and 9th lords together or in the 7th from each other.", `${lordText(5)}, ${lordText(9)}`);
  {
    const high = GRAHAS.filter((g) => S(g) === MOOLATRIKONA_SIGN[g] || exalted(g));
    if (high.length > 3) r("Raja yoga", "Four or more planets in moolatrikona or exaltation signs.", names(high));
  }
  ([[6, [8, 12]], [8, [6, 12]], [12, [6, 8]]] as [number, number[]][]).forEach(([h, where]) => { if (where.includes(H(L(h)))) r("Viparita raja yoga", `The ${ORDINAL[h]} lord in the ${ORDINAL[where[0]]} or the ${ORDINAL[where[1]]}.`, `${lordText(h)} in the ${ORDINAL[H(L(h))]}`); });
  {
    const axis = (a: number, b: number) => [0, 6].includes(from(L(a), L(b)));
    const v = (houses: number[]) => r("Viparita raja yoga", `The lords of the ${houses.map((h) => ORDINAL[h]).join(", ")} together or in the 7th from each other.`, names(houses.map(lordText)));
    if (axis(6, 8) && axis(6, 12)) v([6, 8, 12]);
    else if (axis(6, 8)) v([6, 8]);
    else if (axis(6, 12)) v([6, 12]);
    else if (axis(8, 12)) v([8, 12]);
  }
  {
    const everywhere = GRAHAS.filter((g) => [1, 9, 2, 3, 12, 30].every((d) => signsLinked(signIn(chart, "Lagna", d), signIn(chart, g, d))));
    if (everywhere.length) r("Raja yoga", "The same planet in or aspecting the lagna in the rasi, navamsa, hora, drekkana, dwadasamsa and trimsamsa.", names(everywhere));
  }

  // ------------------------------------------------------------ 7. Raja sambandha
  const rs = (definition: string, formedBy: string) => add("Raja sambandha yoga", "Raja sambandha", definition, formedBy);
  if (linked(amk, L(10))) rs("The Amatyakaraka with the 10th lord or linked with it.", `${amk}, ${lordText(10)}`);
  else if (linked(dispositor(amk), L(10))) rs("The dispositor of the Amatyakaraka with the 10th lord or linked with it.", `${dispositor(amk)}, ${lordText(10)}`);
  if (S(amk) === S(ak)) rs("The Atmakaraka and the Amatyakaraka together.", `${ak}, ${amk}`);
  if (ownOrExalted(amk)) rs("The Amatyakaraka in its own or exaltation sign.", amk);
  if (inKona(amk)) rs("The Amatyakaraka in a trine.", amk);
  if (kendraFrom(ak, amk) || konaFrom(ak, amk)) rs("The Amatyakaraka in a quadrant or trine from the Atmakaraka.", `${amk}, ${ak}`);
  if ([lagna, al, S(ak)].every((base) => mal(base + 2) > 0 && mal(base + 5) > 0)) rs("Malefics in the 3rd and 6th from the lagna, the arudha lagna and the Atmakaraka.", names(MALEFICS));
  if (ownOrExalted(ak) && inKendraKona(ak) && linked(L(9), ak)) rs("The Atmakaraka in its own or exaltation sign in a quadrant or trine, linked with the 9th lord.", `${ak}, ${lordText(9)}`);
  {
    const withBenefic = ben(S(ak)) > (BENEFICS.includes(ak) ? 1 : 0);
    if (owns(ak, S("Moon")) && H(ak) === 1) {
      if (withBenefic) rs("The Atmakaraka in the lagna with a benefic, and the Moon in a sign of the Atmakaraka.", `${ak}, Moon`);
    } else {
      if ([5, 7, 9, 10].includes(H(ak)) && withBenefic) rs("The Atmakaraka in the 5th, 7th, 9th or 10th with a benefic.", ak);
      if (H(ak) === 9 && arudhas[8] === lagna) rs("The Atmakaraka in the 9th and the arudha of the 9th in the lagna.", ak);
    }
  }
  if (H(L(1)) === 10 && H(L(10)) === 1) rs("The lagna lord in the 10th and the 10th lord in the lagna.", `${lordText(1)}, ${lordText(10)}`);
  if (from(ak, "Moon") === 3 && from(ak, "Venus") === 3) rs("The Moon and Venus together in the 4th from the Atmakaraka.", `Moon, Venus, ${ak}`);
  if (S(ak) === S(L(5)) && inKendraKona(ak)) rs("The Atmakaraka with the 5th lord in a quadrant or trine.", `${ak}, ${lordText(5)}`);
  if (S(L(1)) === S(L(5)) && inKendraKona(L(1))) rs("The lagna lord with the 5th lord in a quadrant or trine.", `${lordText(1)}, ${lordText(5)}`);

  // ------------------------------------------------------------ 8. Dhana
  {
    const [fifth, ...eleventh] = DHANA_5_11[lagna];
    if (H(fifth) === 5 && eleventh.every((g) => H(g) === 11)) add("Dhana yoga", "Dhana", `For this lagna: ${fifth} in the 5th and ${eleventh.join(", ")} in the 11th.`, names([fifth, ...eleventh]));
    const [first, ...others] = DHANA_LAGNA[lagna];
    if (H(first) === 1 && others.every((g) => linked(first, g))) add("Dhana yoga", "Dhana", `For this lagna: ${first} in the lagna, joined or aspected by ${others.join(", ")}.`, names([first, ...others]));
  }

  // ------------------------------------------------------------ 9. Daridra
  const dy = (definition: string, formedBy: string) => add("Daridra yoga", "Daridra", definition, formedBy);
  const onMaraka = (g: Graha) => maraka(S(g));
  if (H(L(1)) === 12 && H(L(12)) === 1 && (onMaraka(L(1)) || onMaraka(L(12)))) dy("The lagna lord in the 12th and the 12th lord in the lagna, one of them under a maraka's influence.", `${lordText(1)}, ${lordText(12)}`);
  if (H(L(1)) === 6 && H(L(6)) === 1 && (onMaraka(L(1)) || onMaraka(L(6)))) dy("The lagna lord in the 6th and the 6th lord in the lagna, one of them under a maraka's influence.", `${lordText(1)}, ${lordText(6)}`);
  if (H(L(1)) === 8 && onMaraka(L(1)) && (S("Ketu") === lagna || S("Ketu") === S("Moon"))) dy("The lagna lord in the 8th under a maraka's influence, and Ketu with the lagna or the Moon.", `${lordText(1)}, Ketu`);
  if ([6, 8, 12].includes(H(L(1))) && mal(S(L(1))) > (MALEFICS.includes(L(1)) ? 1 : 0) && (debilitated(L(2)) || naturalRelation(L(2), dispositor(L(2))) < 0)) dy("The lagna lord in the 6th, 8th or 12th with a malefic, and the 2nd lord debilitated or in an enemy's sign.", `${lordText(1)}, ${lordText(2)}`);
  if (H(L(5)) === 6 && H(L(9)) === 12 && (onMaraka(L(5)) || onMaraka(L(9)))) dy("The 5th lord in the 6th and the 9th lord in the 12th, one of them under a maraka's influence.", `${lordText(5)}, ${lordText(9)}`);
  if (mal(lagna) > 1 && H(L(9)) !== 1 && H(L(10)) !== 1 && maraka(lagna)) dy("Malefics in the lagna under a maraka's influence, without the 9th or 10th lord there.", names(inHouses(MALEFICS, [1])));

  // ------------------------------------------------------------ 10. Parivraja
  const pv = (definition: string, formedBy: string) => add("Parivraja (Pravrajya) yoga", "Parivraja", definition, formedBy);
  if (S("Moon") === S("Saturn")) {
    if (S("Moon") === al) pv("The Moon and Saturn together in the arudha lagna.", "Moon, Saturn");
    else if (signsLinked(S("Moon"), al)) pv("The Moon and Saturn together, aspecting the arudha lagna.", "Moon, Saturn");
  }
  if (nine(S(L(10))) > 4 && inKendraKona(L(10))) pv("The 10th lord in a quadrant or trine with at least four other planets.", names(GRAHAS.filter((g) => S(g) === S(L(10)))));
  if (Math.floor(chart.bodies.Lagna.deg) >= 28 && ben(lagna) > 0 && inKendraKona("Jupiter")) pv("The lagna at the end of a sign with a benefic in it, and Jupiter in a quadrant or trine.", names([...inHouses(BENEFICS, [1]), "Jupiter"]));
  if ([9, 10].includes(signIn(chart, "Moon", 3)) && linked("Moon", "Mars") && linked("Moon", "Saturn")) pv("The Moon in a drekkana of Saturn, joined or aspected by Mars and Saturn.", "Moon, Mars, Saturn");
  if ([0, 7].includes(signIn(chart, "Moon", 9)) && linked("Moon", "Saturn")) pv("The Moon in a navamsa of Mars, joined or aspected by Saturn.", "Moon, Saturn");
  {
    const d = dispositor("Moon");
    if ((["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus"] as Graha[]).every((g) => g === d || !linked(d, g)) && (d === "Saturn" || linked(d, "Saturn"))) pv("The Moon's dispositor joined or aspected by Saturn alone.", `${d}, Saturn`);
  }

  // ------------------------------------------------------------ Additional: well-known combinations the reference program does not list
  const extra = (name: string, definition: string, formedBy: string) => add(name, "Additional", definition, formedBy);
  {
    const arc = SEVEN.map((g) => houseFrom(S("Rahu"), S(g)));
    if (arc.every((h) => h >= 1 && h <= 7) || arc.every((h) => h === 1 || h >= 7)) extra("Kala sarpa yoga", "All seven planets on one side of the Rahu-Ketu axis.", "Rahu, Ketu");
    for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) if (ownSigns(SEVEN[i]).includes(S(SEVEN[j])) && ownSigns(SEVEN[j]).includes(S(SEVEN[i]))) extra("Parivartana yoga", "Two planets in each other's signs.", `${SEVEN[i]} and ${SEVEN[j]} (houses ${H(SEVEN[i])} and ${H(SEVEN[j])})`);
    if (n === 1) {
      const vargottama = ["Lagna", ...GRAHAS].filter((id) => signIn(chart, id, 1) === signIn(chart, id, 9));
      if (vargottama.length) extra("Vargottama", "The same sign in rasi and navamsa.", names(vargottama));
      const odd = [lagna, S("Sun"), S("Moon")].every(isOdd);
      const even = [lagna, S("Sun"), S("Moon")].every((s) => !isOdd(s));
      if ((chart.birth.gender !== "female" && chart.panchanga.isDay && odd) || (chart.birth.gender === "female" && !chart.panchanga.isDay && even)) extra("Mahabhagya yoga", "A day birth with the lagna, Sun and Moon in odd signs (for a man), or a night birth with all three in even signs (for a woman).", "Lagna, Sun, Moon");
    }
  }
  return out;
}

export const YOGA_CATEGORIES: YogaCategory[] = ["Pancha maha purusha", "Solar", "Lunar", "Naabhasa", "Other", "Raja", "Raja sambandha", "Dhana", "Daridra", "Parivraja", "Additional"];
