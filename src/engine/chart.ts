/**
 * Chart construction: from a moment and a place to sidereal positions of the grahas, the lagna,
 * special lagnas, upagrahas and the panchanga of the moment.
 */
import { AyanamsaId, CustomStar, DEFAULT_CUSTOM_STAR, HouseSystem, jagannathaLongitude, jagannathaOfDate, nutation, onSolarPlane, solarPlanePin, Place, PositionMode, RiseDefinition, angles, diff180, fromJulianDay, houseCusps, julianDay, meanNode, norm360, planetPosition, siderealOffset, trueNode, vedicDay, weekdayOfJd } from "./astro.js";
import { GRAHAS, Graha, HORA_ORDER, NAK_SPAN, WEEKDAY_LORDS, degInSign, isOdd, mobility, nakshatraLord, nakshatraOf, padaOf, signLord, signOf } from "./base.js";
import { DEFAULT_VARGA_OPTIONS, VargaOptions, varga } from "./vargas.js";

export interface BirthData {
  name: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** Hours east of UTC in force at the moment (daylight time included). */
  tz: number;
  lat: number;
  /** East positive. */
  lon: number;
  alt?: number;
  /** Air pressure (millibars) and temperature (degrees Celsius) at the place, used for the refraction at sunrise and sunset. */
  pressure?: number;
  temperature?: number;
  place?: string;
  country?: string;
  gender?: "unknown" | "male" | "female";
  calendar?: "gregorian" | "julian";
  /** IANA zone the offset was taken from, kept for display. */
  zone?: string;
  notes?: string;
}

export type UpagrahaMoment = 0 | 0.5 | 1;
export interface CalcOptions {
  ayanamsa: AyanamsaId;
  /** Degrees added to the chosen ayanamsa. */
  ayanamsaCorrection: number;
  /** For the "chosen star" ayanamsa: the star (ICRS position and proper motion) and the sidereal longitude it is pinned to. */
  customStar: CustomStar;
  nodes: "mean" | "true";
  positions: PositionMode;
  sunrise: RiseDefinition;
  karakas: 8 | 7;
  /** Seven-karaka scheme only: the Matri karaka also serves as Putra karaka and the fifth planet is Pitri karaka. */
  putraWithMatri: boolean;
  /** Parasara's mixed scheme, which overrides the two settings above: seven karakas (Putra with Matri) unless two planets stand in the same degree, and then eight with Rahu, the fixed significators filling the place of a tie. */
  karakasMixed: boolean;
  varga: VargaOptions;
  houseSystem: HouseSystem | "rasi" | "nakshatraPada";
  /** True: a cusp is the middle of its house. False: the start. */
  cuspIsMiddle: boolean;
  gulikaAt: UpagrahaMoment;
  mandiAt: UpagrahaMoment;
  kalaAt: UpagrahaMoment;
  /** Gulika and Mandi rise in Saturn's portion (true) or in the lordless eighth portion (false). */
  gulikaInSaturnPortion: boolean;
  /** Rahu exalted in Taurus and Ketu in Scorpio (true) or Gemini and Sagittarius (false). */
  nodesExaltedTaurusScorpio: boolean;
  /** Reckon bhava, hora, ghati and vighati lagnas from the Sun's position at birth instead of at sunrise, which removes the jump at sunrise. */
  continuousSpecialLagnas: boolean;
  /** Vyatipata = Dhuma + 53 deg 20 min (true) instead of 360 deg - Dhuma (false). */
  vyatipataFromDhuma: boolean;
  /** The weekday and the horas change at 6 a.m. local mean time, each hora lasting exactly an hour (true), instead of at sunrise with horas of a 24th of the day from sunrise to sunrise (false). */
  weekdayAt6amLmt: boolean;
  /** The Mahakala hora and day start at 6 a.m. standard (clock) time (true) instead of 6 a.m. local mean time (false). */
  mahakalaFromStandardTime: boolean;
  /** The sixteen kaalas are equal parts of the day and night together (true) instead of eight parts of the day and eight of the night (false). */
  kaalaEqualParts: boolean;
  /** Combustion: one orb of six degrees for the five star planets, as the reference program has it, or the orbs of the Surya Siddhanta (Moon 12, Mars 17, Mercury 14 or 12 when retrograde, Jupiter 11, Venus 10 or 8 when retrograde, Saturn 15). */
  combustionOrbs: "six" | "suryaSiddhanta";
  /** A retrograde Mercury and a direct Venus are never combust (Sanjay Rath). */
  combustionRathRule: boolean;
  /** Planetary war: between any two of the nine grahas within a degree, the one ahead in longitude winning (the reference program), or between the five star planets only, the more northerly winning (Surya Siddhanta). */
  yuddhaRule: "longitude" | "northern";
  /** The Moon's mrityu bhaga degrees: those of Saravali, Jataka Parijata and Sarvartha Chintamani, or those of Phala Deepika and Brihat Prajapatya. */
  mrityuBhagaMoon: "saravali" | "phalaDeepika";
  /** Where the fatal region lies for a tabulated degree d: from d to d + 1, from d - 0.5 to d + 0.5, or from d - 1 to d. */
  mrityuBhagaRegion: "after" | "around" | "before";
  /** Pushkara bhagas as Jataka Parijata lists them (a degree for each sign) or as C.S. Patel does in "Nadi and Navamsha Astrology" (one for each element). */
  pushkaraBhaga: "jatakaParijata" | "patel";
}

/**
 * Defaults mirror the reference program's "restore default calculation options" values where they
 * were recovered from the binary (FINDINGS.md, F7): True Chitrapaksha ayanamsa, mean nodes, true
 * positions, sunrise with the centre of the disc truly on the horizon, eight chara karakas.
 */
export const DEFAULT_OPTIONS: CalcOptions = { ayanamsa: "trueChitra", ayanamsaCorrection: 0, customStar: DEFAULT_CUSTOM_STAR, nodes: "mean", positions: "true", sunrise: "centerTrue", karakas: 8, putraWithMatri: false, karakasMixed: false, varga: DEFAULT_VARGA_OPTIONS, houseSystem: "equal", cuspIsMiddle: true, gulikaAt: 0, mandiAt: 0.5, kalaAt: 0.5, gulikaInSaturnPortion: true, nodesExaltedTaurusScorpio: false, continuousSpecialLagnas: false, vyatipataFromDhuma: false, weekdayAt6amLmt: false, mahakalaFromStandardTime: false, kaalaEqualParts: false, combustionOrbs: "six", combustionRathRule: true, yuddhaRule: "longitude", mrityuBhagaMoon: "saravali", mrityuBhagaRegion: "before", pushkaraBhaga: "jatakaParijata" };

export type BodyKind = "lagna" | "graha" | "outer" | "specialLagna" | "upagraha" | "sphuta";
export interface Body {
  id: string;
  name: string;
  kind: BodyKind;
  /** Sidereal longitude. */
  lon: number;
  lat: number;
  /** Degrees per day; 0 for points without a meaningful speed. */
  speed: number;
  retrograde: boolean;
  sign: number;
  deg: number;
  nakshatra: number;
  pada: number;
}

export interface Panchanga {
  /** 0..29 from Sukla Pratipada. */
  tithi: number;
  /** Fraction of the tithi elapsed. */
  tithiElapsed: number;
  nakshatra: number;
  nakshatraElapsed: number;
  yoga: number;
  karana: number;
  /** Weekday of the Vedic day (sunrise to sunrise), 0 = Sunday. */
  weekday: number;
  horaLord: Graha | null;
  /** Sign of the running twelfth part (about five minutes) of the hora. */
  horaSign: number | null;
  /** Ruler of the running kaala, one of the sixteen parts of the day and night (the part ruled by Rahu is Rahu kaalam). */
  kaalaLord: Graha | null;
  /** Hora lord by the Mahakala reckoning: whole hours from 6 a.m. */
  mahakalaHora: Graha | null;
  mahakalaHoraSign: number | null;
  /** Kaala lord by the Mahakala reckoning. */
  mahakalaKaalaLord: Graha | null;
  /** Planet ruling the running choghadiya, one of the eight parts of the day or of the night. */
  choghadiya: Graha | null;
  sunrise: number | null;
  sunset: number | null;
  nextSunrise: number | null;
  isDay: boolean;
}

export interface Chart {
  birth: BirthData;
  opts: CalcOptions;
  /** Julian day (UT) of the moment. */
  jd: number;
  /** Amount taken off the tropical longitudes of date (nutation included). */
  ayanamsa: number;
  /** The ayanamsa as it is usually quoted: the mean value, without nutation. */
  ayanamsaMean: number;
  bodies: Record<string, Body>;
  /** Tropical-to-sidereal offset applied to every longitude of this chart. */
  offset: number;
  panchanga: Panchanga;
  /** Sidereal house cusps (first to twelfth); for "rasi" houses these are the sign starts. */
  cusps: number[];
}

export const birthJd = (b: BirthData): number => julianDay(b.year, b.month, b.day, b.hour + b.minute / 60 + b.second / 3600 - b.tz, b.calendar !== "julian");
export const placeOf = (b: BirthData): Place => ({ lat: b.lat, lon: b.lon, alt: b.alt ?? 0, pressure: b.pressure, temperature: b.temperature });

const OUTER = ["Uranus", "Neptune", "Pluto"] as const;

function mkBody(id: string, name: string, kind: BodyKind, lon: number, lat = 0, speed = 0): Body {
  const l = norm360(lon);
  return { id, name, kind, lon: l, lat, speed, retrograde: speed < 0, sign: signOf(l), deg: degInSign(l), nakshatra: nakshatraOf(l), pada: padaOf(l) };
}

/** Sidereal longitude of a graha at any moment. */
export function grahaLongitude(g: Graha, jd: number, opts: CalcOptions): number {
  const off = siderealOffset(opts.ayanamsa, jd, opts.ayanamsaCorrection, opts.positions, opts.customStar);
  if (g === "Rahu" || g === "Ketu") {
    const node = opts.nodes === "true" ? trueNode(jd) : meanNode(jd);
    if (onSolarPlane(opts.ayanamsa, opts.customStar)) return norm360(jagannathaOfDate(node - nutation(jd).dpsi + (g === "Ketu" ? 180 : 0), 0, jd, opts.positions, solarPlanePin(opts.ayanamsa, opts.customStar)) - opts.ayanamsaCorrection);
    return norm360(node - off + (g === "Ketu" ? 180 : 0));
  }
  return onSolarPlane(opts.ayanamsa, opts.customStar) ? norm360(jagannathaLongitude(g, jd, opts.positions, solarPlanePin(opts.ayanamsa, opts.customStar)) - opts.ayanamsaCorrection) : norm360(planetPosition(g, jd, opts.positions).lon - off);
}

/** Sidereal ascendant at any moment. */
export function lagnaLongitude(jd: number, place: Place, opts: CalcOptions): number {
  return norm360(angles(jd, place.lat, place.lon).asc - siderealOffset(opts.ayanamsa, jd, opts.ayanamsaCorrection, opts.positions, opts.customStar));
}

function nodeSpeed(jd: number, opts: CalcOptions): number {
  const f = opts.nodes === "true" ? trueNode : meanNode;
  return diff180(f(jd + 0.5), f(jd - 0.5));
}

const VARNADA_COUNT = (sign: number): number => (isOdd(sign) ? sign + 1 : 12 - sign);
/** Varnada of the house whose sign is `houseSign`, paired with the same house counted from the hora lagna. */
export function varnadaSign(houseSign: number, horaHouseSign: number): number {
  const a = VARNADA_COUNT(houseSign);
  const b = VARNADA_COUNT(horaHouseSign);
  let c = isOdd(houseSign) === isOdd(horaHouseSign) ? a + b : Math.abs(a - b);
  c = ((c - 1 + 12) % 12) + 1;
  return isOdd(houseSign) ? c - 1 : 12 - c;
}

const INDU_KALAS: Record<string, number> = { Sun: 30, Moon: 16, Mars: 6, Mercury: 8, Jupiter: 10, Venus: 12, Saturn: 1 };

/** Compute the chart of a moment. */
/** One reckoning of the day: its weekday, whether the moment is in its day half, and the times (in days) since its start and since its nightfall. */
export interface DayFrame {
  weekday: number;
  isDay: boolean;
  t: number;
  t2: number;
  day: number;
  night: number;
  full: number;
}
/** The day that starts at 6 a.m. local mean time (or 6 a.m. clock time) and has its nightfall twelve hours later. */
export function sixAmFrame(birth: BirthData, jd: number, standardTime: boolean): DayFrame {
  const clock = birth.hour + birth.minute / 60 + birth.second / 3600;
  const six = standardTime ? 6 : 6 + birth.tz - birth.lon / 15;
  const t = (clock - six) / 24 + (clock < six ? 1 : 0);
  const isDay = t < 0.5;
  const civil = weekdayOfJd(jd + birth.tz / 24);
  return { weekday: (civil + (clock < 12 && !isDay ? 6 : 0)) % 7, isDay, t, t2: t - 0.5, day: 0.5, night: 0.5, full: 1 };
}
/** Signs from which the twelve five-minute parts of a hora are counted, by the hora lord, for the day and for the night. */
const HORA_SIGN_DAY: Record<string, number> = { Sun: 4, Moon: 4, Mars: 7, Mercury: 5, Jupiter: 11, Venus: 6, Saturn: 10 };
const HORA_SIGN_NIGHT: Record<string, number> = { Sun: 3, Moon: 3, Mars: 0, Mercury: 2, Jupiter: 8, Venus: 1, Saturn: 9 };
function horaOf(f: DayFrame): { lord: Graha; sign: number } {
  const x = (f.t / f.full) * 24;
  const hora = Math.min(23, Math.floor(x));
  const lord = HORA_ORDER[(HORA_ORDER.indexOf(WEEKDAY_LORDS[f.weekday]) + hora) % 7];
  return { lord, sign: ((f.isDay ? HORA_SIGN_DAY : HORA_SIGN_NIGHT)[lord] + Math.floor((x - hora) * 12)) % 12 };
}
/** The eight kaala rulers in the order of the directions, and where the day and the night of each weekday begin in that order. */
const KAALA_ORDER: Graha[] = ["Sun", "Mars", "Jupiter", "Mercury", "Venus", "Saturn", "Moon", "Rahu"];
const KAALA_START_DAY = [0, 6, 1, 3, 2, 4, 5];
const KAALA_START_NIGHT = [4, 2, 5, 7, 6, 0, 1];
/** Ruler of kaala `index` (0..7 the day half, 8..15 the night half) on a weekday. */
export const kaalaLordOf = (weekday: number, index: number): Graha => KAALA_ORDER[(((index < 8 ? KAALA_START_DAY : KAALA_START_NIGHT)[weekday] + index) % 8 + 8) % 8];

export function computeChart(birth: BirthData, opts: CalcOptions = DEFAULT_OPTIONS): Chart {
  const jd = birthJd(birth);
  const place = placeOf(birth);
  const offset = siderealOffset(opts.ayanamsa, jd, opts.ayanamsaCorrection, opts.positions, opts.customStar);
  const bodies: Record<string, Body> = {};
  const add = (b: Body) => (bodies[b.id] = b);

  const lagna = lagnaLongitude(jd, place, opts);
  add(mkBody("Lagna", "Lagna", "lagna", lagna));
  for (const g of GRAHAS) {
    if (g === "Rahu" || g === "Ketu") add(mkBody(g, g, "graha", grahaLongitude(g, jd, opts), 0, nodeSpeed(jd, opts)));
    else {
      const p = planetPosition(g, jd, opts.positions);
      add(mkBody(g, g, "graha", onSolarPlane(opts.ayanamsa, opts.customStar) ? grahaLongitude(g, jd, opts) : p.lon - offset, p.lat, p.speed));
    }
  }
  for (const g of OUTER) {
    const p = planetPosition(g, jd, opts.positions);
    add(mkBody(g, g, "outer", onSolarPlane(opts.ayanamsa, opts.customStar) ? jagannathaLongitude(g, jd, opts.positions, solarPlanePin(opts.ayanamsa, opts.customStar)) - opts.ayanamsaCorrection : p.lon - offset, p.lat, p.speed));
  }
  const sun = bodies.Sun.lon;
  const moon = bodies.Moon.lon;

  // ------------------------------------------------------------ panchanga of the moment
  const day = vedicDay(jd, place, opts.sunrise, opts.positions);
  const elong = norm360(moon - sun);
  const isDay = day ? jd < day.sunset : true;
  let weekday = weekdayOfJd(jd + birth.tz / 24);
  let horaLord: Graha | null = null;
  let horaSign: number | null = null;
  let kaalaLord: Graha | null = null;
  let mahakalaHora: Graha | null = null;
  let mahakalaHoraSign: number | null = null;
  let mahakalaKaalaLord: Graha | null = null;
  let choghadiya: Graha | null = null;
  if (day) {
    // Three reckonings of the day: from sunrise (satya), from 6 a.m. local mean time and from 6 a.m. clock time (the two Mahakala forms).
    const satya: DayFrame = { weekday: weekdayOfJd(day.sunrise + birth.tz / 24), isDay, t: jd - day.sunrise, t2: jd - day.sunset, day: day.sunset - day.sunrise, night: day.nextSunrise - day.sunset, full: day.nextSunrise - day.sunrise };
    const lmt = sixAmFrame(birth, jd, false);
    const primary = opts.weekdayAt6amLmt ? lmt : satya;
    const mahakala = opts.mahakalaFromStandardTime ? sixAmFrame(birth, jd, true) : lmt;
    // Each reckoning has its own day and night. (The reference program decides the half by sunrise and sunset for all three.)
    const kaalaIndex = (f: DayFrame) => Math.min(15, opts.kaalaEqualParts ? Math.floor((f.t / f.full) * 16) : f.isDay ? Math.floor((f.t / f.day) * 8) : 8 + Math.floor((f.t2 / f.night) * 8));
    weekday = primary.weekday;
    ({ lord: horaLord, sign: horaSign } = horaOf(primary));
    kaalaLord = kaalaLordOf(primary.weekday, kaalaIndex(primary));
    ({ lord: mahakalaHora, sign: mahakalaHoraSign } = horaOf(mahakala));
    // (The reference program always shows the clock-time reckoning here, whatever the Mahakala setting.)
    mahakalaKaalaLord = kaalaLordOf(mahakala.weekday, kaalaIndex(mahakala));
    // Choghadiya: eight parts of the day in the hora order from the weekday lord; eight of the night from the fifth weekday lord, each the fifth from the last.
    // (The program measures the night parts from sunrise instead of sunset, which misplaces them unless day and night are equal; the parts are taken from sunset here.)
    const part = isDay ? Math.floor((satya.t / satya.day) * 8) : Math.floor((satya.t2 / satya.night) * 8);
    choghadiya = WEEKDAY_LORDS[(satya.weekday + (isDay ? 5 * part : 4 + 4 * part)) % 7];
  }
  const panchanga: Panchanga = { tithi: Math.floor(elong / 12), tithiElapsed: (elong % 12) / 12, nakshatra: nakshatraOf(moon), nakshatraElapsed: (moon % NAK_SPAN) / NAK_SPAN, yoga: Math.floor(norm360(sun + moon) / NAK_SPAN), karana: Math.floor(elong / 6), weekday, horaLord, horaSign, kaalaLord, mahakalaHora, mahakalaHoraSign, mahakalaKaalaLord, choghadiya, sunrise: day?.sunrise ?? null, sunset: day?.sunset ?? null, nextSunrise: day?.nextSunrise ?? null, isDay };

  // ------------------------------------------------------------ special lagnas
  if (day) {
    const sunAtRise = opts.continuousSpecialLagnas ? sun : grahaLongitude("Sun", day.sunrise, opts);
    const hours = (jd - day.sunrise) * 24;
    add(mkBody("BL", "Bhava Lagna", "specialLagna", sunAtRise + hours * 15));
    add(mkBody("HL", "Hora Lagna", "specialLagna", sunAtRise + hours * 30));
    add(mkBody("GL", "Ghati Lagna", "specialLagna", sunAtRise + hours * 75));
    add(mkBody("VL", "Vighati Lagna", "specialLagna", sunAtRise + hours * 300));
    const ppBase = sun + { movable: 0, fixed: 240, dual: 120 }[mobility(signOf(sun))];
    add(mkBody("PP", "Pranapada Lagna", "specialLagna", ppBase + hours * 300));
    add(mkBody("Varnada", "Varnada Lagna", "specialLagna", varnadaSign(signOf(lagna), bodies.HL.sign) * 30 + degInSign(lagna)));
    // Varnadas of the 2nd to the 12th houses, at the lagna's degree in their signs.
    for (let h = 2; h <= 12; h++) add(mkBody(`V${h}`, `Varnada of house ${h}`, "specialLagna", varnadaSign((signOf(lagna) + h - 1) % 12, (bodies.HL.sign + h - 1) % 12) * 30 + degInSign(lagna)));
  }
  add(mkBody("SL", "Sree Lagna", "specialLagna", lagna + panchanga.nakshatraElapsed * 360));
  const kalas = INDU_KALAS[signLord(signOf(lagna) + 8)] + INDU_KALAS[signLord(signOf(moon) + 8)];
  const rem = kalas % 12 === 0 ? 12 : kalas % 12;
  add(mkBody("IL", "Indu Lagna", "specialLagna", ((signOf(moon) + rem - 1) % 12) * 30 + degInSign(moon)));

  // ------------------------------------------------------------ upagrahas
  const dhuma = sun + 133 + 20 / 60;
  const vyatipata = opts.vyatipataFromDhuma ? dhuma + 53 + 20 / 60 : 360 - dhuma;
  const parivesha = vyatipata + 180;
  const indrachapa = sun + 313 + 20 / 60;
  add(mkBody("Dhuma", "Dhuma", "upagraha", dhuma));
  add(mkBody("Vyatipata", "Vyatipata", "upagraha", vyatipata));
  add(mkBody("Parivesha", "Parivesha", "upagraha", parivesha));
  add(mkBody("Indrachapa", "Indrachapa", "upagraha", indrachapa));
  add(mkBody("Upaketu", "Upaketu", "upagraha", indrachapa + 16 + 40 / 60));
  if (day) {
    const start = isDay ? day.sunrise : day.sunset;
    const length = isDay ? day.sunset - day.sunrise : day.nextSunrise - day.sunset;
    // Portion rulers cycle Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, (none); the day starts
    // with the weekday lord and the night with the fifth weekday lord from it.
    const first = isDay ? weekday : (weekday + 4) % 7;
    const portion = (ruler: number) => (ruler - first + 16) % 8;
    const rising = (ruler: number, at: number) => lagnaLongitude(start + ((portion(ruler) + at) * length) / 8, place, opts);
    const saturnOrEighth = opts.gulikaInSaturnPortion ? 6 : 7;
    add(mkBody("Kala", "Kala", "upagraha", rising(0, opts.kalaAt)));
    add(mkBody("Mrityu", "Mrityu", "upagraha", rising(2, opts.kalaAt)));
    add(mkBody("Ardhaprahara", "Ardhaprahara", "upagraha", rising(3, opts.kalaAt)));
    add(mkBody("Yamaghantaka", "Yamaghantaka", "upagraha", rising(4, opts.kalaAt)));
    add(mkBody("Gulika", "Gulika", "upagraha", rising(saturnOrEighth, opts.gulikaAt)));
    add(mkBody("Mandi", "Mandi", "upagraha", rising(saturnOrEighth, opts.mandiAt)));
  }

  // ------------------------------------------------------------ sensitive points
  const rahu = bodies.Rahu.lon;
  add(mkBody("BB", "Bhrigu Bindu", "sphuta", rahu + norm360(moon - rahu) / 2));
  add(mkBody("Kunda", "Kunda", "sphuta", lagna * 81));
  const yogaPoint = sun + moon + 93 + 20 / 60;
  add(mkBody("YogaSphuta", "Yoga Sphuta", "sphuta", yogaPoint));
  add(mkBody("TithiSphuta", "Tithi Sphuta (Moon less Sun)", "sphuta", moon - sun));
  add(mkBody("SunMoonSphuta", "Yoga Sphuta (Sun plus Moon)", "sphuta", sun + moon));
  add(mkBody("RahuTithiSphuta", "Rahu Tithi Sphuta (Rahu less Sun)", "sphuta", rahu - sun));
  add(mkBody("AvayogaSphuta", "Avayoga Sphuta", "sphuta", yogaPoint + 186 + 40 / 60));
  if (bodies.Gulika) {
    // The reference program builds the Prasna Marga sphutas on Gulika.
    const gulika = bodies.Gulika.lon;
    const prana = lagna * 5 + gulika;
    const deha = moon * 8 + gulika;
    const mrityu = gulika * 7 + sun;
    add(mkBody("PranaSphuta", "Prana Sphuta", "sphuta", prana));
    add(mkBody("DehaSphuta", "Deha Sphuta", "sphuta", deha));
    add(mkBody("MrityuSphuta", "Mrityu Sphuta", "sphuta", mrityu));
    add(mkBody("SookshmaTrisphuta", "Sookshma Trisphuta", "sphuta", prana + deha + mrityu));
    add(mkBody("Trisphuta", "Trisphuta", "sphuta", lagna + moon + gulika));
    add(mkBody("Chatusphuta", "Chatusphuta", "sphuta", lagna + moon + gulika + sun));
    add(mkBody("Panchasphuta", "Panchasphuta", "sphuta", lagna + moon + gulika + sun + rahu));
  }
  add(mkBody("BeejaSphuta", "Beeja Sphuta", "sphuta", sun + bodies.Venus.lon + bodies.Jupiter.lon));
  add(mkBody("KshetraSphuta", "Kshetra Sphuta", "sphuta", moon + bodies.Mars.lon + bodies.Jupiter.lon));

  // Nakshatra-pada houses are equal houses whose cusps sit at the centre of the navamsa holding the lagna.
  const padaCentre = Math.floor(lagna / (10 / 3)) * (10 / 3) + 5 / 3;
  const cusps = opts.houseSystem === "rasi" ? Array.from({ length: 12 }, (_, i) => ((signOf(lagna) + i) % 12) * 30) : opts.houseSystem === "nakshatraPada" ? Array.from({ length: 12 }, (_, i) => norm360(padaCentre + 30 * i)) : houseCusps(opts.houseSystem, jd, place.lat, place.lon).map((c) => norm360(c - offset));
  const ayanamsaMean = opts.ayanamsa === "tropical" || opts.ayanamsa === "suryaSiddhanta" ? offset : offset - nutation(jd).dpsi;
  return { birth, opts, jd, ayanamsa: norm360(offset), ayanamsaMean: norm360(ayanamsaMean), bodies, offset, panchanga, cusps };
}

/** Chart for an arbitrary moment at the birth place (transits, annual charts, period entry charts). */
export function chartAt(jd: number, base: BirthData, opts: CalcOptions, name = base.name): Chart {
  const d = fromJulianDay(jd + base.tz / 24, base.calendar !== "julian");
  const h = d.hour;
  const hour = Math.floor(h);
  const minute = Math.floor((h - hour) * 60);
  const second = Math.round(((h - hour) * 60 - minute) * 60 * 1000) / 1000;
  const chart = computeChart({ ...base, name, year: d.year, month: d.month, day: d.day, hour, minute, second }, opts);
  return chart;
}

// ---------------------------------------------------------------- reading a chart

/** Sign occupied by a body in the varga D-n. */
export const signIn = (chart: Chart, id: string, n = 1): number => (n === 1 ? chart.bodies[id].sign : varga(chart.bodies[id].lon, n, chart.opts.varga).sign);
/** Longitude of a body in the varga D-n (the divisional longitude for n > 1). */
export const lonIn = (chart: Chart, id: string, n = 1): number => (n === 1 ? chart.bodies[id].lon : varga(chart.bodies[id].lon, n, chart.opts.varga).lon);
/** House (1..12) of a body counted from the lagna sign in D-n. */
export const houseOf = (chart: Chart, id: string, n = 1): number => ((signIn(chart, id, n) - signIn(chart, "Lagna", n) + 12) % 12) + 1;
/** Bodies of the given ids occupying `sign` in D-n. */
export const occupants = (chart: Chart, sign: number, n = 1, ids: readonly string[] = GRAHAS): string[] => ids.filter((id) => chart.bodies[id] && signIn(chart, id, n) === sign);
/** Sign positions of the nine grahas and the lagna in D-n. */
export function signsOf(chart: Chart, n = 1): Record<string, number> {
  const out: Record<string, number> = { Lagna: signIn(chart, "Lagna", n) };
  for (const g of GRAHAS) out[g] = signIn(chart, g, n);
  return out;
}

/** House (1..12) by the chart's house system, from the cusps. */
export function bhavaOf(chart: Chart, lon: number): number {
  const c = chart.cusps;
  const x = norm360(lon);
  for (let i = 0; i < 12; i++) {
    let start = c[i];
    let end = c[(i + 1) % 12];
    if (chart.opts.houseSystem !== "rasi" && chart.opts.cuspIsMiddle) {
      start = norm360(c[i] - norm360(c[i] - c[(i + 11) % 12]) / 2);
      end = norm360(c[i] + norm360(c[(i + 1) % 12] - c[i]) / 2);
    }
    if (norm360(x - start) < norm360(end - start)) return i + 1;
  }
  return 1;
}

/** The Moon is benefic while waxing; Mercury is benefic unless it shares a sign with a natural malefic. */
export function isBenefic(chart: Chart, g: Graha, n = 1): boolean {
  if (g === "Jupiter" || g === "Venus") return true;
  if (g === "Moon") return chart.panchanga.tithi < 15;
  if (g === "Mercury") return !(["Sun", "Mars", "Saturn", "Rahu", "Ketu"] as Graha[]).some((m) => signIn(chart, m, n) === signIn(chart, "Mercury", n));
  return false;
}

/** Yogi, sahayogi and avayogi planets. */
export function yogiPlanets(chart: Chart): { yogi: Graha; sahayogi: Graha; avayogi: Graha } {
  const y = chart.bodies.YogaSphuta;
  return { yogi: nakshatraLord(y.nakshatra), sahayogi: signLord(y.sign), avayogi: nakshatraLord(chart.bodies.AvayogaSphuta.nakshatra) };
}
