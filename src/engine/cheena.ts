/**
 * What a cheena (चिना), the janma patrika as it is written in Nepal, records about a birth besides the
 * charts: the year in the Vikram, Shaka and Nepal eras, the half-year, season, lunar month and the five
 * limbs of the panchanga with the time each ends, the day's length and the time from sunrise to the
 * birth in ghatis and palas, the graha positions, and the balance of the Vimsottari dasha at birth.
 * The list of what is recorded follows the forms for writing a janma patrika in Manasagari (chapter 2)
 * and Jyotish Sarva Sangraha; the reckoning of season, half-year and month follows the Nepali patro.
 */
import { fromJulianDay, julianDay, norm360, searchAngle, sunEvent } from "./astro.js";
import { GRAHAS, Graha, NAK_SPAN, nakshatraLord, signOf } from "./base.js";
import { BsDate, bsFromCivil } from "./bs.js";
import { Chart, grahaLongitude, placeOf, signIn } from "./chart.js";
import { DEFAULT_DASA_OPTIONS, DasaOptions, Period, VIMSOTTARI_YEARS, dasaSystem } from "./dasas.js";
import { nextLunation } from "./almanac.js";
import { combustion } from "./points.js";

/** A span of time in ghatis and palas: sixty ghatis make a day and night, sixty palas a ghati (a ghati is 24 minutes). */
export interface GhatiPala {
  ghati: number;
  pala: number;
}
export function ghatiPala(days: number): GhatiPala {
  const palas = Math.round(days * 3600);
  return { ghati: Math.floor(palas / 60), pala: palas % 60 };
}
/** Years as whole years, months of a twelfth of a year and days of a thirtieth of a month, the way a dasha balance is written. */
export function yearsMonthsDays(years: number): { years: number; months: number; days: number } {
  const days = Math.floor(years * 360 + 1e-6);
  return { years: Math.floor(days / 360), months: Math.floor((days % 360) / 30), days: days % 30 };
}

export interface CheenaGraha {
  id: Graha | "Lagna";
  sign: number;
  /** Degrees within the sign. */
  deg: number;
  nakshatra: number;
  pada: number;
  retrograde: boolean;
  combust: boolean;
  navamsa: number;
}
export interface Cheena {
  /** Vikram year: of the B.S. date where the table covers it, otherwise counted from the Sun's entry into Mesha. */
  vikram: number;
  bs: BsDate | null;
  /** Shaka year, which changes with the Vikram year at Mesha sankranti. */
  shaka: number;
  /** Nepal Sambat year, which begins on Kartik Shukla Pratipada. */
  nepalSambat: number;
  /** 0 Uttarayana (Sun in Makara to Mithuna), 1 Dakshinayana. */
  ayana: 0 | 1;
  /** 0..5 from Vasanta, two solar months each beginning with Chaitra (Sun in Meena). */
  ritu: number;
  /** Lunar month 0..11 from Chaitra, named as in Nepal: the month ends at the full moon, so the dark half belongs to the month that follows. */
  lunarMonth: number;
  adhika: boolean;
  /** 0 Shukla, 1 Krishna. */
  paksha: 0 | 1;
  tithi: number;
  nakshatra: number;
  pada: number;
  yoga: number;
  karana: number;
  /** Weekday of the day that runs from sunrise to sunrise, 0 Sunday. */
  weekday: number;
  /** Moments (Julian day, UT) at which the running tithi, star, yoga and karana end. */
  ends: { tithi: number | null; nakshatra: number | null; yoga: number | null; karana: number | null };
  sunrise: number | null;
  sunset: number | null;
  /** Sunrise to the birth. */
  ishta: GhatiPala | null;
  /** Sunrise to sunset. */
  dinamana: GhatiPala | null;
  /** Sunset to the next sunrise. */
  ratrimana: GhatiPala | null;
  /** The Moon's entry into the birth star to the birth, and the whole stay of the Moon in the star. */
  bhayat: GhatiPala | null;
  bhabhoga: GhatiPala | null;
  grahas: CheenaGraha[];
  dasha: {
    /** Lord of the mahadasha running at birth, by the Moon's star. */
    lord: Graha;
    /** What had passed and what remained of it at birth. */
    elapsed: { years: number; months: number; days: number };
    balance: { years: number; months: number; days: number };
    /** Mahadashas from birth, the first one beginning at birth. */
    mahadashas: Period[];
    antardashas: Period[][];
  };
}

/** Nepal Sambat year at `jd`: the year begins at the first sunrise after the new moon that opens the bright half of Kartika. */
function nepalSambatAt(chart: Chart): number {
  const { jd, opts } = chart;
  const sun = (t: number) => signOf(grahaLongitude("Sun", t, opts));
  const year = fromJulianDay(jd + chart.birth.tz / 24).year;
  // The bright half of Kartika opens with the new moon that falls while the Sun is in Tula; of two such new moons the first opens an added month.
  let moon = nextLunation(0, julianDay(year, 10, 1), 1, opts);
  for (let i = 0; i < 3 && moon !== null; i++) {
    const next = nextLunation(0, moon + 1, 1, opts);
    if (sun(moon) === 6 && (next === null || sun(next) !== 6)) break;
    moon = next;
  }
  if (moon === null) return year - 880;
  const begins = sunEvent(1, moon, placeOf(chart.birth), opts.sunrise, 2, opts.positions) ?? moon;
  return jd >= begins ? year - 879 : year - 880;
}

export function cheena(chart: Chart, options: DasaOptions = DEFAULT_DASA_OPTIONS): Cheena {
  const { jd, opts, birth, panchanga: p } = chart;
  const sunLon = (t: number) => grahaLongitude("Sun", t, opts);
  const moonLon = (t: number) => grahaLongitude("Moon", t, opts);
  const elong = (t: number) => norm360(moonLon(t) - sunLon(t));
  const sunSign = chart.bodies.Sun.sign;
  const moon = chart.bodies.Moon;
  const bs = birth.calendar === "julian" ? null : bsFromCivil(birth.year, birth.month, birth.day);
  // Outside the B.S. table the year is counted from the Sun: it has entered Mesha in April or later.
  const afterMesha = birth.month > 4 || (birth.month === 4 && sunSign === 0);
  const vikram = bs ? bs.year : birth.year + (afterMesha ? 57 : 56);
  // The lunar month by the new moons on either side: it is named after the sign the Sun is in at the new moon that opens it, and is an added month when the Sun is in the same sign at both.
  const before = nextLunation(0, jd, -1, opts);
  const after = nextLunation(0, jd, 1, opts);
  const amanta = ((before === null ? sunSign : signOf(sunLon(before))) + 1) % 12;
  const adhika = before !== null && after !== null && signOf(sunLon(before)) === signOf(sunLon(after));
  const paksha: 0 | 1 = p.tithi < 15 ? 0 : 1;
  const starStart = searchAngle(moonLon, p.nakshatra * NAK_SPAN, jd, -1, 0.25, 3);
  const ends = {
    tithi: searchAngle(elong, ((p.tithi + 1) % 30) * 12, jd, 1, 0.25, 3),
    nakshatra: searchAngle(moonLon, ((p.nakshatra + 1) % 27) * NAK_SPAN, jd, 1, 0.25, 3),
    yoga: searchAngle((t) => norm360(sunLon(t) + moonLon(t)), ((p.yoga + 1) % 27) * NAK_SPAN, jd, 1, 0.25, 3),
    karana: searchAngle(elong, ((p.karana + 1) % 60) * 6, jd, 1, 0.1, 2),
  };
  const combust = new Set(combustion(chart).filter((c) => c.combust).map((c) => c.graha));
  const lord = nakshatraLord(moon.nakshatra);
  const system = dasaSystem("vimsottari");
  const mahadashas = system.periods(chart, options).filter((x) => x.end > jd);
  return {
    vikram,
    bs,
    shaka: vikram - 135,
    nepalSambat: nepalSambatAt(chart),
    ayana: [9, 10, 11, 0, 1, 2].includes(sunSign) ? 0 : 1,
    ritu: Math.floor(((sunSign + 1) % 12) / 2),
    lunarMonth: adhika || paksha === 0 ? amanta : (amanta + 1) % 12,
    adhika,
    paksha,
    tithi: p.tithi,
    nakshatra: p.nakshatra,
    pada: moon.pada,
    yoga: p.yoga,
    karana: p.karana,
    weekday: p.weekday,
    ends,
    sunrise: p.sunrise,
    sunset: p.sunset,
    ishta: p.sunrise === null ? null : ghatiPala(jd - p.sunrise),
    dinamana: p.sunrise === null || p.sunset === null ? null : ghatiPala(p.sunset - p.sunrise),
    ratrimana: p.sunset === null || p.nextSunrise === null ? null : ghatiPala(p.nextSunrise - p.sunset),
    bhayat: starStart === null ? null : ghatiPala(jd - starStart),
    bhabhoga: starStart === null || ends.nakshatra === null ? null : ghatiPala(ends.nakshatra - starStart),
    grahas: (["Lagna", ...GRAHAS] as (Graha | "Lagna")[]).map((id) => {
      const b = chart.bodies[id];
      return { id, sign: b.sign, deg: b.deg, nakshatra: b.nakshatra, pada: b.pada, retrograde: id !== "Lagna" && b.retrograde, combust: id !== "Lagna" && combust.has(id), navamsa: signIn(chart, id, 9) };
    }),
    dasha: {
      lord,
      elapsed: yearsMonthsDays(VIMSOTTARI_YEARS[lord] * p.nakshatraElapsed),
      balance: yearsMonthsDays(VIMSOTTARI_YEARS[lord] * (1 - p.nakshatraElapsed)),
      mahadashas: mahadashas.map((x, i) => (i === 0 ? { ...x, start: jd } : x)),
      antardashas: mahadashas.map((x) => system.sub(chart, x, options).filter((s) => s.end > jd)),
    },
  };
}
