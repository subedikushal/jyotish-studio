import * as z from "zod/v4";
import { NAKSHATRAS } from "../../engine/base.js";
import type { Chart } from "../../engine/chart.js";
import { ashtakoota, gunaScore, kootaTraits } from "../../engine/matching.js";
import { mangalDosha } from "../../engine/reading.js";
import { chartBlock, chartBlockSchema, signInfo } from "../format.js";

const personMatchSchema = z.object({
  chart: chartBlockSchema,
  rashi: z.object({
    sign: z.string(),
    sign_number: z.number(),
  }),
  nakshatra: z.string(),
  pada: z.number(),
  traits: z.object({
    varna: z.string(),
    vashya: z.string(),
    yoni: z.string(),
    gana: z.string(),
    nadi: z.string(),
  }),
  mangal_dosha: z.array(
    z.object({
      from: z.enum(["Lagna", "Moon", "Venus"]),
      house: z.number(),
      present: z.boolean(),
    }),
  ),
});

export const matchResult = z.object({
  bride: personMatchSchema,
  groom: personMatchSchema,
  guna_table_score: z.number(),
  koota_sum: z.number(),
  max_score: z.number(),
  kootas: z.array(
    z.object({
      name: z.string(),
      score: z.number(),
      max: z.number(),
      basis: z.string(),
    }),
  ),
});

export type MatchResult = z.infer<typeof matchResult>;

function personSummary(chart: Chart, approximate: boolean) {
  const moon = chart.bodies.Moon;
  return {
    chart: chartBlock(chart, approximate),
    rashi: signInfo(moon.sign),
    nakshatra: NAKSHATRAS[moon.nakshatra],
    pada: moon.pada,
    traits: kootaTraits(moon.lon),
    mangal_dosha: mangalDosha(chart),
  };
}

export function matchFacts(
  brideChart: Chart,
  groomChart: Chart,
  brideApprox = false,
  groomApprox = false,
): MatchResult {
  const bMoon = brideChart.bodies.Moon.lon;
  const gMoon = groomChart.bodies.Moon.lon;
  const { score } = gunaScore(bMoon, gMoon);
  const { kootas, total } = ashtakoota(bMoon, gMoon);

  return {
    bride: personSummary(brideChart, brideApprox),
    groom: personSummary(groomChart, groomApprox),
    guna_table_score: score,
    koota_sum: total,
    max_score: 36,
    kootas: kootas.map((k) => ({
      name: k.name,
      score: k.score,
      max: k.max,
      basis: k.note,
    })),
  };
}
