import * as z from "zod/v4";
import { transitTable } from "../../engine/almanac.js";
import { type Chart, placeOf } from "../../engine/chart.js";
import { TARA_NAMES } from "../../engine/points.js";
import { saturnFromMoon, saturnPeriods } from "../../engine/reading.js";
import {
  chartBlock,
  chartBlockSchema,
  jdToLocalIso,
  positionFromLon,
  positionSchema,
  signInfo,
} from "../format.js";
import { type MomentInput, momentSchema, resolveMoment } from "../input.js";

export const transitsInputFields = {
  at: momentSchema.optional().describe("Moment to compute transits for (default now)"),
};

export const transitsResult = z.object({
  chart: chartBlockSchema,
  as_of: z.string(),
  transits: z.array(
    positionSchema.extend({
      graha: z.string(),
      retrograde: z.boolean(),
      house_from_lagna: z.number(),
      house_from_moon: z.number(),
      tara: z.string(),
      bindus: z.number().nullable(),
      sarvashtakavarga: z.number(),
      favourable_from_moon: z.boolean(),
      vedha_by: z.array(z.string()),
      murthi: z.string(),
    }),
  ),
  saturn_from_moon: z.object({
    sign: z.string(),
    sign_number: z.number(),
    house: z.number(),
    phase: z.string().nullable(),
    part: z.string().nullable(),
  }),
  saturn_periods: z.array(
    z.object({
      phase: z.string(),
      start: z.string(),
      end: z.string(),
    }),
  ),
});

export type TransitsResult = z.infer<typeof transitsResult>;

export function transitsFacts(
  chart: Chart,
  args: { at?: MomentInput },
  nowMs: number,
  approximate = false,
): TransitsResult {
  const tz = chart.birth.tz;
  const { jd: atJd } = resolveMoment(args.at, tz, nowMs);
  const place = placeOf(chart.birth);

  const rows = transitTable(chart, atJd, place).map((r) => ({
    graha: r.graha,
    ...positionFromLon(r.lon),
    retrograde: r.retrograde,
    house_from_lagna: r.houseFromLagna,
    house_from_moon: r.houseFromMoon,
    tara: TARA_NAMES[r.tara],
    bindus: r.bindus,
    sarvashtakavarga: r.sav,
    favourable_from_moon: r.favourable,
    vedha_by: r.vedhaBy,
    murthi: r.murthi,
  }));

  const sat = saturnFromMoon(chart, atJd);
  const satSign = signInfo(sat.sign);

  // saturnPeriods scans forward from birth; cover at least 30 years past atJd.
  const yearsAfterBirth = Math.max(0, (atJd - chart.jd) / 365.25);
  const scanYears = Math.min(320, Math.max(100, Math.ceil(yearsAfterBirth + 32)));
  const windowDays = 30 * 365.25;
  const periods = saturnPeriods(chart, scanYears)
    .filter((p) => p.start >= atJd - windowDays && p.start <= atJd + windowDays)
    .map((p) => ({
      phase: p.phase,
      start: jdToLocalIso(p.start, tz)!,
      end: jdToLocalIso(p.end, tz)!,
    }));

  return {
    chart: chartBlock(chart, approximate),
    as_of: jdToLocalIso(atJd, tz)!,
    transits: rows,
    saturn_from_moon: {
      sign: satSign.sign,
      sign_number: satSign.sign_number,
      house: sat.house,
      phase: sat.phase,
      part: sat.part,
    },
    saturn_periods: periods,
  };
}
