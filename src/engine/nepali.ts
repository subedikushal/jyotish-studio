/**
 * Names in Devanagari as a Nepali patro and a cheena (चिना) write them: signs, stars, tithis, yogas,
 * karanas, weekdays, months, seasons and the grahas, with Devanagari numerals. The tables follow the
 * order of the English ones in `base.ts`, so an index means the same thing in both.
 */
import { Graha } from "./base.js";

const DIGITS = "०१२३४५६७८९";
/** A number or a string with its digits in Devanagari. */
export const toDevanagari = (value: number | string): string => String(value).replace(/\d/g, (d) => DIGITS[Number(d)]);

export const SIGNS_NE = ["मेष", "वृष", "मिथुन", "कर्कट", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुम्भ", "मीन"] as const;
export const NAKSHATRAS_NE = ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्वाफाल्गुनी", "उत्तराफाल्गुनी", "हस्त", "चित्रा", "स्वाती", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढा", "उत्तराषाढा", "श्रवण", "धनिष्ठा", "शतभिषा", "पूर्वाभाद्रपदा", "उत्तराभाद्रपदा", "रेवती"] as const;
const TITHIS_NE = ["प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पञ्चमी", "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी", "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी"] as const;
/** Name of tithi 0..29 counted from Shukla Pratipada: the fifteenth of the bright half is Purnima, of the dark half Aunsi. */
export const tithiNe = (index: number): string => (index % 15 === 14 ? (index < 15 ? "पूर्णिमा" : "औंसी") : TITHIS_NE[index % 15]);
export const PAKSHA_NE = ["शुक्ल", "कृष्ण"] as const;
export const YOGAS_NE = ["विष्कुम्भ", "प्रीति", "आयुष्मान", "सौभाग्य", "शोभन", "अतिगण्ड", "सुकर्मा", "धृति", "शूल", "गण्ड", "वृद्धि", "ध्रुव", "व्याघात", "हर्षण", "वज्र", "सिद्धि", "व्यतीपात", "वरीयान", "परिघ", "शिव", "सिद्ध", "साध्य", "शुभ", "शुक्ल", "ब्रह्म", "ऐन्द्र", "वैधृति"] as const;
const MOVABLE_KARANAS_NE = ["बव", "बालव", "कौलव", "तैतिल", "गर", "वणिज", "विष्टि"] as const;
/** Name of karana 0..59 counted from the first half of Shukla Pratipada. */
export const karanaNe = (index: number): string => (index === 0 ? "किंस्तुघ्न" : index >= 57 ? ["शकुनि", "चतुष्पद", "नाग"][index - 57] : MOVABLE_KARANAS_NE[(index - 1) % 7]);
export const WEEKDAYS_NE = ["आइतबार", "सोमबार", "मङ्गलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"] as const;
/** Lunar months from Chaitra, as `LUNAR_MONTHS`. */
export const LUNAR_MONTHS_NE = ["चैत्र", "वैशाख", "ज्येष्ठ", "आषाढ", "श्रावण", "भाद्र", "आश्विन", "कार्तिक", "मार्ग", "पौष", "माघ", "फाल्गुन"] as const;
export const AD_MONTHS_NE = ["जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन", "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर"] as const;
/** The six seasons from Vasanta. */
export const RITUS_NE = ["वसन्त", "ग्रीष्म", "वर्षा", "शरद", "हेमन्त", "शिशिर"] as const;
export const AYANAS_NE = ["उत्तरायण", "दक्षिणायन"] as const;
export const GRAHAS_NE: Record<Graha | "Lagna", string> = { Lagna: "लग्न", Sun: "सूर्य", Moon: "चन्द्र", Mars: "मङ्गल", Mercury: "बुध", Jupiter: "बृहस्पति", Venus: "शुक्र", Saturn: "शनि", Rahu: "राहु", Ketu: "केतु" };
/** The two letters a kundali writes for each graha inside a chart. */
export const GRAHA_ABBR_NE: Record<Graha, string> = { Sun: "सू", Moon: "चं", Mars: "मं", Mercury: "बु", Jupiter: "बृ", Venus: "शु", Saturn: "श", Rahu: "रा", Ketu: "के" };
/** The twelve bhavas, as `BHAVA_NAMES`. */
export const BHAVA_NAMES_NE = ["तनु", "धन", "सहज", "बन्धु", "पुत्र", "अरि", "युवती", "रन्ध्र", "धर्म", "कर्म", "लाभ", "व्यय"] as const;
/** The traits a kundali lists from the Moon's star and sign, keyed by the names `kootaTraits` gives. */
export const VARNA_NE: Record<string, string> = { Brahmin: "ब्राह्मण", Kshatriya: "क्षत्रिय", Vaisya: "वैश्य", Sudra: "शूद्र" };
export const VASHYA_NE: Record<string, string> = { Chatushpada: "चतुष्पद", Manava: "मानव", Jalachara: "जलचर", Vanachara: "वनचर", Keeta: "कीट" };
export const YONI_NE: Record<string, string> = { Horse: "अश्व", Elephant: "गज", Sheep: "मेष", Serpent: "सर्प", Dog: "श्वान", Cat: "मार्जार", Rat: "मूषक", Cow: "गौ", Buffalo: "महिष", Tiger: "व्याघ्र", Deer: "मृग", Monkey: "वानर", Mongoose: "नकुल", Lion: "सिंह" };
export const GANA_NE: Record<string, string> = { Deva: "देव", Manushya: "मनुष्य", Rakshasa: "राक्षस" };
export const NADI_NE: Record<string, string> = { Aadi: "आद्य", Madhya: "मध्य", Antya: "अन्त्य" };
