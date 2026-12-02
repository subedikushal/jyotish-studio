import * as z from "zod/v4";
import { julianDay } from "../../engine/astro.js";
import {
  type PraveshaKind,
  muddaDasa,
  patyayiniDasa,
  pravesha,
  solarReturn,
  tajaka,
} from "../../engine/annual.js";
import { DIGNITY_LABEL, GRAHAS, type Graha, houseFrom, signLord } from "../../engine/base.js";
import { type Chart, houseOf, occupants } from "../../engine/chart.js";
import { dignity, isCombust } from "../../engine/points.js";
import { tajakaStrengths } from "../../engine/strength.js";
import {
  InputError,
  chartBlock,
  chartBlockSchema,
  jdToLocalIso,
  positionOf,
  positionSchema,
  round,
  signInfo,
} from "../format.js";
import { parseCivilDate, unixMsToJd } from "../input.js";

const KINDS = ["tajaka", "tithi_pravesha", "nakshatra_pravesha", "yoga_pravesha"] as const;
export type AnnualKind = (typeof KINDS)[number];

export const annualInputFields = {
  kind: z.enum(KINDS).optional().describe('Default "tajaka"'),
  age: z.int().min(0).max(120).optional().describe("Completed age 0-120 (or on_date)"),
  on_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "on_date must be YYYY-MM-DD").optional().describe("Date YYYY-MM-DD (default today)"),
};

const annualPlacementSchema = positionSchema.extend({
  id: z.string(),
  house: z.number(),
  retrograde: z.boolean(),
  combust: z.boolean(),
  dignity: z.string().nullable(),
});

const annualHouseSchema = z.object({
  house: z.number(),
  sign: z.string(),
  sign_number: z.number(),
  lord: z.string(),
  occupants: z.array(z.string()),
});

const dashaSpanSchema = z.object({
  lord: z.string(),
  start: z.string(),
  end: z.string(),
});

export const annualResult = z.object({
  chart: chartBlockSchema,
  kind: z.enum(KINDS),
  age: z.number(),
  begins: z.string().nullable(),
  ends: z.string().nullable(),
  placements: z.array(annualPlacementSchema).nullable(),
  houses: z.array(annualHouseSchema).nullable(),
  muntha: z
    .object({
      sign: z.string(),
      sign_number: z.number(),
      house: z.number(),
      lord: z.string(),
    })
    .optional(),
  tajaka_strengths: z
    .array(
      z.object({
        graha: z.string(),
        kshetra: z.number(),
        uchcha: z.number(),
        hadda: z.number(),
        hadda_lord: z.string(),
        drekkana: z.number(),
        navamsa: z.number(),
        pancha_vargeeya: z.number(),
        dwadasa_vargeeya: z.number(),
        harsha: z.number(),
        harsha_parts: z.object({
          place: z.boolean(),
          dignity: z.boolean(),
          gender: z.boolean(),
          time_of_day: z.boolean(),
        }),
      }),
    )
    .optional(),
  patyayini_dasha: z.array(dashaSpanSchema).optional(),
  mudda_dasha: z.array(dashaSpanSchema).optional(),
});

export type AnnualResult = z.infer<typeof annualResult>;

function extractPlacementsAndHouses(returnChart: Chart) {
  const placements = (["Lagna", ...GRAHAS] as const).map((id) => {
    const b = returnChart.bodies[id];
    const isLagna = id === "Lagna";
    const g = id as Graha;
    return {
      id,
      ...positionOf(b),
      house: isLagna ? 1 : houseOf(returnChart, id),
      retrograde: !isLagna && b.retrograde,
      combust: !isLagna && isCombust(returnChart, g),
      dignity: isLagna ? null : DIGNITY_LABEL[dignity(returnChart, g)],
    };
  });

  const lagna = returnChart.bodies.Lagna.sign;
  const houses = Array.from({ length: 12 }, (_, i) => {
    const s = (lagna + i) % 12;
    return {
      house: i + 1,
      ...signInfo(s),
      lord: signLord(s),
      occupants: occupants(returnChart, s),
    };
  });

  return { placements, houses };
}

function findAgeForDate(
  natal: Chart,
  targetJd: number,
  startOf: (age: number) => number | null,
  explicitDate: boolean,
): number {
  if (targetJd < natal.jd) {
    if (explicitDate) {
      throw new InputError("on_date: date is before birth; provide a date on or after birth or pass age.");
    }
    return 0;
  }
  let age = Math.max(0, Math.floor((targetJd - natal.jd) / 365.256364));
  for (let step = 0; step < 3; step++) {
    const cur = startOf(age);
    const next = startOf(age + 1);
    if (cur !== null && targetJd < cur && age > 0) {
      age -= 1;
    } else if (next !== null && targetJd >= next) {
      age += 1;
    } else {
      break;
    }
  }
  return age;
}

export function annualFacts(
  chart: Chart,
  args: { kind?: AnnualKind; age?: number; on_date?: string },
  nowMs: number,
  approximate = false,
): AnnualResult {
  if (args.age !== undefined && args.on_date !== undefined) {
    throw new InputError("Provide either age or on_date, not both.");
  }

  const kind: AnnualKind = args.kind ?? "tajaka";
  const tz = chart.birth.tz;

  let targetJd: number;
  if (args.on_date !== undefined) {
    const d = parseCivilDate(args.on_date, "gregorian", "on_date");
    targetJd = julianDay(d.year, d.month, d.day, 12 - tz, true);
  } else {
    targetJd = unixMsToJd(nowMs);
  }

  if (kind === "tajaka") {
    const age =
      args.age !== undefined
        ? args.age
        : findAgeForDate(chart, targetJd, (a) => solarReturn(chart, a), args.on_date !== undefined);
    const t = tajaka(chart, age);
    const { placements, houses } = extractPlacementsAndHouses(t.chart);
    return {
      chart: chartBlock(chart, approximate),
      kind,
      age,
      begins: jdToLocalIso(t.jd, tz),
      ends: jdToLocalIso(t.end, tz),
      placements,
      houses,
      muntha: {
        ...signInfo(t.muntha),
        house: houseFrom(t.chart.bodies.Lagna.sign, t.muntha),
        lord: t.munthaLord,
      },
      tajaka_strengths: tajakaStrengths(t.chart).map((s) => ({
        graha: s.graha,
        kshetra: round(s.kshetra, 2),
        uchcha: round(s.uchcha, 2),
        hadda: round(s.hadda, 2),
        hadda_lord: s.haddaLord,
        drekkana: round(s.drekkana, 2),
        navamsa: round(s.navamsa, 2),
        pancha_vargeeya: round(s.pancha, 2),
        dwadasa_vargeeya: s.dwadasa,
        harsha: s.harsha,
        harsha_parts: {
          place: s.harshaParts[0],
          dignity: s.harshaParts[1],
          gender: s.harshaParts[2],
          time_of_day: s.harshaParts[3],
        },
      })),
      patyayini_dasha: patyayiniDasa(t).map((p) => ({
        lord: p.lord,
        start: jdToLocalIso(p.start, tz)!,
        end: jdToLocalIso(p.end, tz)!,
      })),
      mudda_dasha: muddaDasa(t).map((p) => ({
        lord: p.lord,
        start: jdToLocalIso(p.start, tz)!,
        end: jdToLocalIso(p.end, tz)!,
      })),
    };
  }

  const pKind: PraveshaKind =
    kind === "tithi_pravesha" ? "tithi" : kind === "nakshatra_pravesha" ? "nakshatra" : "yoga";
  const age =
    args.age !== undefined
      ? args.age
      : findAgeForDate(chart, targetJd, (a) => pravesha(chart, a, pKind)?.jd ?? null, args.on_date !== undefined);

  const cur = pravesha(chart, age, pKind);
  if (!cur) {
    return {
      chart: chartBlock(chart, approximate),
      kind,
      age,
      begins: null,
      ends: null,
      placements: null,
      houses: null,
    };
  }
  const nxt = pravesha(chart, age + 1, pKind);
  const { placements, houses } = extractPlacementsAndHouses(cur.chart);
  return {
    chart: chartBlock(chart, approximate),
    kind,
    age,
    begins: jdToLocalIso(cur.jd, tz),
    ends: nxt ? jdToLocalIso(nxt.jd, tz) : null,
    placements,
    houses,
  };
}
