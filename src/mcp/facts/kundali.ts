import * as z from "zod/v4";
import { DIGNITY_LABEL, GRAHAS, type Graha, NAKSHATRAS, nakshatraLord, signLord } from "../../engine/base.js";
import { type Chart, houseOf, signIn } from "../../engine/chart.js";
import { yearsMonthsDays } from "../../engine/cheena.js";
import { DEFAULT_DASA_OPTIONS, LEVEL_NAMES, VIMSOTTARI_YEARS, dasaSystem, runningPeriods } from "../../engine/dasas.js";
import { dignity, isCombust } from "../../engine/points.js";
import { houseTable, janmaDetails, kaalSarpa, mangalDosha, saturnFromMoon } from "../../engine/reading.js";
import { chartBlock, chartBlockSchema, jdToLocalIso, positionOf, positionSchema, signInfo } from "../format.js";

const signObjSchema = z.object({
  sign: z.string(),
  sign_number: z.number(),
});

export const kundaliResult = z.object({
  chart: chartBlockSchema,
  janma: z.object({
    lagna: signObjSchema.extend({ lord: z.string() }),
    rashi: signObjSchema.extend({ lord: z.string() }),
    sun_sign: signObjSchema,
    nakshatra: z.string(),
    pada: z.number(),
    nakshatra_lord: z.string(),
    name_syllable: z.string(),
    name_syllable_devanagari: z.string(),
    tithi: z.string(),
    paksha: z.enum(["Shukla", "Krishna"]),
    weekday: z.string(),
    yoga: z.string(),
    karana: z.string(),
    varna: z.string(),
    vashya: z.string(),
    yoni: z.string(),
    gana: z.string(),
    nadi: z.string(),
    gandamoola: z.boolean(),
    day_birth: z.boolean(),
    sunrise: z.string().nullable(),
    sunset: z.string().nullable(),
  }),
  placements: z.array(
    positionSchema.extend({
      id: z.string(),
      house: z.number(),
      retrograde: z.boolean(),
      combust: z.boolean(),
      dignity: z.string().nullable(),
      navamsa: signObjSchema,
      rules_houses: z.array(z.number()),
    }),
  ),
  houses: z.array(
    z.object({
      house: z.number(),
      name: z.string(),
      sign: z.string(),
      sign_number: z.number(),
      lord: z.string(),
      lord_house: z.number(),
      lord_sign: z.string(),
      lord_sign_number: z.number(),
      lord_dignity: z.string(),
      occupants: z.array(z.string()),
      aspected_by: z.array(z.string()),
      ashtakavarga_points: z.number(),
    }),
  ),
  vimsottari: z.object({
    balance_at_birth: z.object({
      lord: z.string(),
      years: z.number(),
      months: z.number(),
      days: z.number(),
    }),
    mahadashas: z.array(
      z.object({
        lord: z.string(),
        start: z.string(),
        end: z.string(),
      }),
    ),
    as_of: z.string(),
    running: z.array(
      z.object({
        level: z.number(),
        level_name: z.string(),
        lord: z.string(),
        start: z.string(),
        end: z.string(),
      }),
    ),
  }),
  doshas: z.object({
    mangal_dosha: z.array(
      z.object({
        from: z.enum(["Lagna", "Moon", "Venus"]),
        house: z.number(),
        present: z.boolean(),
      }),
    ),
    kaal_sarpa: z.object({
      present: z.boolean(),
      side: z.string().nullable(),
    }),
    saturn_from_moon: z.object({
      as_of: z.string(),
      sign: z.string(),
      sign_number: z.number(),
      house: z.number(),
      phase: z.string().nullable(),
      part: z.string().nullable(),
    }),
  }),
});

export type KundaliResult = z.infer<typeof kundaliResult>;

export function kundaliFacts(chart: Chart, nowJd: number, approximate = false): KundaliResult {
  const tz = chart.birth.tz;
  const j = janmaDetails(chart);
  const lagnaSign = chart.bodies.Lagna.sign;

  const rulesOf = (id: string): number[] => {
    if (id === "Lagna" || id === "Rahu" || id === "Ketu") return [];
    return Array.from({ length: 12 }, (_, i) => i + 1).filter((h) => signLord((lagnaSign + h - 1) % 12) === id);
  };

  const placements = (["Lagna", ...GRAHAS] as const).map((id) => {
    const body = chart.bodies[id];
    const isLagna = id === "Lagna";
    const g = id as Graha;
    return {
      id,
      ...positionOf(body),
      house: isLagna ? 1 : houseOf(chart, id),
      retrograde: !isLagna && body.retrograde,
      combust: !isLagna && isCombust(chart, g),
      dignity: isLagna ? null : DIGNITY_LABEL[dignity(chart, g)],
      navamsa: signInfo(signIn(chart, id, 9)),
      rules_houses: rulesOf(id),
    };
  });

  const houses = houseTable(chart).map((row) => {
    const s = signInfo(row.sign);
    const ls = signInfo(row.lordSign);
    return {
      house: row.house,
      name: row.name,
      sign: s.sign,
      sign_number: s.sign_number,
      lord: row.lord,
      lord_house: row.lordHouse,
      lord_sign: ls.sign,
      lord_sign_number: ls.sign_number,
      lord_dignity: DIGNITY_LABEL[row.lordDignity],
      occupants: [...row.occupants],
      aspected_by: [...row.aspectedBy],
      ashtakavarga_points: row.points,
    };
  });

  const vimsottari = dasaSystem("vimsottari");
  const birthLord = nakshatraLord(chart.bodies.Moon.nakshatra);
  const balance = yearsMonthsDays(VIMSOTTARI_YEARS[birthLord] * (1 - chart.panchanga.nakshatraElapsed));
  const mahadashas = vimsottari
    .periods(chart, DEFAULT_DASA_OPTIONS)
    .filter((p) => p.end > chart.jd)
    .map((p) => ({
      lord: p.lord,
      start: jdToLocalIso(p.start, tz)!,
      end: jdToLocalIso(p.end, tz)!,
    }));

  const running = runningPeriods(chart, vimsottari, DEFAULT_DASA_OPTIONS, nowJd, 3).map((p) => ({
    level: p.level,
    level_name: LEVEL_NAMES[p.level - 1] ?? `Level ${p.level}`,
    lord: p.lord,
    start: jdToLocalIso(p.start, tz)!,
    end: jdToLocalIso(p.end, tz)!,
  }));

  const sat = saturnFromMoon(chart, nowJd);
  const satSign = signInfo(sat.sign);
  const asOf = jdToLocalIso(nowJd, tz)!;

  return {
    chart: chartBlock(chart, approximate),
    janma: {
      lagna: { ...signInfo(j.lagna), lord: j.lagnaLord },
      rashi: { ...signInfo(j.rashi), lord: j.rashiLord },
      sun_sign: signInfo(j.sunSign),
      nakshatra: NAKSHATRAS[j.nakshatra],
      pada: j.pada,
      nakshatra_lord: j.nakshatraLord,
      name_syllable: j.syllable,
      name_syllable_devanagari: j.syllableDevanagari,
      tithi: j.tithi,
      paksha: j.paksha,
      weekday: j.weekday,
      yoga: j.yoga,
      karana: j.karana,
      varna: j.varna,
      vashya: j.vashya,
      yoni: j.yoni,
      gana: j.gana,
      nadi: j.nadi,
      gandamoola: j.gandamoola,
      day_birth: j.dayBirth,
      sunrise: jdToLocalIso(chart.panchanga.sunrise, tz),
      sunset: jdToLocalIso(chart.panchanga.sunset, tz),
    },
    placements,
    houses,
    vimsottari: {
      balance_at_birth: { lord: birthLord, ...balance },
      mahadashas,
      as_of: asOf,
      running,
    },
    doshas: {
      mangal_dosha: mangalDosha(chart),
      kaal_sarpa: kaalSarpa(chart),
      saturn_from_moon: {
        as_of: asOf,
        sign: satSign.sign,
        sign_number: satSign.sign_number,
        house: sat.house,
        phase: sat.phase,
        part: sat.part,
      },
    },
  };
}
