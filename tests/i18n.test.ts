/** The interface in Nepali: what is known is translated, numerals follow, and nothing is left half translated. */
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../src/ui/i18n/lang";
import * as E from "../src/engine";
import { translate, tx } from "../src/ui/i18n/translate";

afterEach(() => setLanguage("en"));

describe("translate", () => {
  it("leaves every text alone in English", () => {
    expect(translate("Graha positions")).toBe("Graha positions");
    expect(tx("{0} found", 31)).toBe("31 found");
  });
  it("translates words of the interface and names of the engine", () => {
    setLanguage("ne");
    expect(translate("Graha positions")).toBe("ग्रह स्पष्ट");
    expect(translate("Saturn")).toBe("शनि");
    expect(translate("Cancer")).toBe("कर्कट");
    expect(translate("Krishna Trayodasi")).toBe("कृष्ण त्रयोदशी");
    expect(translate("Purnima")).toBe("पूर्णिमा");
    expect(translate("Great enemy")).toBe("अधिशत्रु");
    expect(translate(" Lord ")).toBe(" स्वामी ");
    expect(translate("MCP connector")).toBe("MCP कनेक्टर");
    expect(translate("MCP server address")).toBe("MCP सर्भर ठेगाना");
    expect(translate("Copy")).toBe("कपी गर्नुहोस्");
    expect(translate("The connector address is shown on the deployed site.")).toBe("कनेक्टरको ठेगाना प्रकाशित साइटमा देखाइन्छ।");
    expect(translate("Run this in a terminal. It adds the connector for every project.")).toBe("यो टर्मिनलमा चलाउनुहोस्। यसले कनेक्टरलाई सबै प्रोजेक्टका लागि थप्छ।");
  });
  it("puts together a text made of known parts", () => {
    setLanguage("ne");
    expect(translate("Pushya 1")).toBe("पुष्य १");
    expect(translate("Mars – Rahu")).toBe("मङ्गल – राहु");
    expect(translate("Own sign, retrograde")).toBe("स्वराशि, वक्री");
    expect(translate("Sun, Moon, Mercury")).toBe("सूर्य, चन्द्र, बुध");
    expect(translate("Navamsa (D-9)")).toBe("नवांश (D-9)");
    expect(translate("Vimsottari dasa")).toBe("विंशोत्तरी दशा");
    expect(translate("Chara dasa (K.N. Rao)")).toBe("चर दशा (के.एन. राव)");
    expect(translate("Jupiter in Aquarius")).toBe("कुम्भमा बृहस्पति");
    expect(translate("3rd")).toBe("तेस्रो");
    expect(translate("14 Li 48′ 02″")).toBe("तुला १४° ४८′ ०२″");
    expect(translate("Su Mo (Sa)")).toBe("सू चं (श)");
    expect(translate("2052-05-15 BS*")).toBe("२०५२-०५-१५ वि.सं.*");
    expect(translate("28°16′ N")).toBe("२८°१६′ उ.");
    // what forms a yoga: lords of houses, joined by "and"
    expect(translate("Venus (lord of the 1st) and Saturn (lord of the 9th), together")).toBe("शुक्र (पहिलो भावेश) र शनि (नवौं भावेश), सँगै");
    expect(translate("Jupiter (lord of the 8th) in the 6th")).toBe("बृहस्पति (आठौं भावेश) छैटौं भावमा");
    expect(translate("UTC+5:45")).toBe("UTC+५:४५");
  });
  it("shows a text in English when any part of it is unknown, never half and half", () => {
    setLanguage("ne");
    expect(translate("Venus (lord of the 1st) and Saturn (regent of the 9th), together")).toBe("Venus (lord of the 1st) and Saturn (regent of the 9th), together");
    expect(translate("Pokhara, Kaski, Nepal")).toBe("Pokhara, Kaski, Nepal");
    expect(translate("Saturn, Xyz")).toBe("Saturn, Xyz");
  });
  it("leaves what is already Devanagari and writes numerals in Devanagari", () => {
    setLanguage("ne");
    expect(translate("सीता शर्मा")).toBe("सीता शर्मा");
    expect(translate("10:30")).toBe("१०:३०");
    expect(translate("7° 45′ 07″")).toBe("७° ४५′ ०७″");
  });
  it("fills the values of a sentence where Nepali wants them", () => {
    setLanguage("ne");
    // Bhadra is the month here, though a yoga bears the same name.
    expect(tx("{0} {1} {2} B.S.", 15, "Bhadra", 2052)).toBe("वि.सं. २०५२ भदौ १५");
    expect(translate("Bhadra yoga")).toBe("भद्र योग");
    expect(translate("Hamsa yoga")).toBe("हंस योग");
    // the rule of a yoga that carries values
    expect(translate("Jupiter in a quadrant from the lagna, in its own, moolatrikona or exaltation sign.")).toBe("बृहस्पति लग्नबाट केन्द्रमा, स्वराशि, मूलत्रिकोण वा उच्चमा।");
    expect(translate("The 5th lord in the 5th house.")).toBe("पाँचौं भावेश पाँचौं भावमा।");
    expect(translate("The lords of the 2nd, 4th, 5th together or in the 7th from each other.")).toBe("दोस्रो, चौथो, पाँचौं भावका स्वामी सँगै वा एकअर्काबाट सातौंमा।");
    expect(tx("Saturn in {0}, {1} from the Moon", "Pisces", "9th")).toBe("शनि मीनमा, चन्द्रबाट नवौं");
    expect(tx("{0} house, {1}, {2}", "2nd", "Gemini", "neutral")).toBe("दोस्रो भाव, मिथुन, सम");
    expect(tx("From the {0}", "lagna, Moon, Venus")).toBe("लग्न, चन्द्र, शुक्रबाट");
    expect(tx("Add this to {0} (every project) or {1} (one project):", "~/.cursor/mcp.json", ".cursor/mcp.json")).toBe("यसलाई ~/.cursor/mcp.json (सबै प्रोजेक्ट) वा .cursor/mcp.json (एउटा प्रोजेक्ट) मा थप्नुहोस्:");
    // "Gemini" is the CLI here, not the sign.
    expect(tx("Inside {0}, /mcp shows whether it is connected.", "Gemini CLI")).toBe("Gemini CLI भित्र /mcp ले यो जोडिएको छ कि छैन देखाउँछ।");
    // A sentence the dictionary does not have stays whole in English.
    expect(tx("{0} unknown things", 3)).toBe("3 unknown things");
  });
});

describe("what one kundali never shows", () => {
  const births: E.BirthData[] = [[1947, 8, 15, 0], [1869, 10, 2, 7], [1990, 9, 1, 10], [2026, 3, 27, 12], [1975, 1, 20, 22], [2001, 6, 9, 15]].map(([year, month, day, hour]) => ({ name: "", year, month, day, hour, minute: 30, second: 0, tz: 5.75, lat: 27.7017, lon: 85.3206 }));
  it("has every dasha system's name and note in Nepali", () => {
    setLanguage("ne");
    const english = E.DASA_SYSTEMS.flatMap((d) => [d.name, d.note ?? ""]).filter((x) => x && translate(x) === x);
    expect(english).toEqual([]);
  });
  it("has the name, the rule and the forming grahas of every yoga found in six kundalis in Nepali", () => {
    setLanguage("ne");
    const english = new Set<string>();
    for (const b of births) for (const n of [1, 9]) for (const y of E.findYogas(E.computeChart(b), n)) for (const x of [y.name, y.definition, y.formedBy]) if (translate(x) === x) english.add(x);
    expect([...english]).toEqual([]);
  });
});
