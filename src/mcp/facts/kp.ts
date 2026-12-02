import * as z from "zod/v4";
import { kpLords } from "../../engine/almanac.js";
import { HOUSE_SYSTEM_NAMES, type HouseSystem, houseCusps, norm360 } from "../../engine/astro.js";
import { GRAHAS, signLord, signOf } from "../../engine/base.js";
import type { Chart } from "../../engine/chart.js";
import {
  InputError,
  chartBlock,
  chartBlockSchema,
  longitudePositionFromLon,
  longitudePositionSchema,
} from "../format.js";

const HOUSE_SYSTEMS = [
  "placidus",
  "koch",
  "porphyry",
  "regiomontanus",
  "campanus",
  "alcabitius",
  "topocentric",
  "axial",
  "equal",
] as const;

export const kpInputFields = {
  house_system: z
    .enum(HOUSE_SYSTEMS)
    .optional()
    .describe('House cusp system (default "placidus")'),
};

const kpRowSchema = longitudePositionSchema.extend({
  sign_lord: z.string(),
  star_lord: z.string(),
  sub_lord: z.string(),
  sub_sub_lord: z.string(),
});

export const kpResult = z.object({
  chart: chartBlockSchema,
  house_system: z.string(),
  house_system_name: z.string(),
  cusps: z.array(
    kpRowSchema.extend({
      house: z.number(),
    }),
  ),
  grahas: z.array(
    kpRowSchema.extend({
      graha: z.string(),
      cuspal_house: z.number(),
      retrograde: z.boolean(),
    }),
  ),
});

export type KpResult = z.infer<typeof kpResult>;

function cuspalHouseOf(lon: number, cusps: number[]): number {
  const x = norm360(lon);
  for (let i = 0; i < 12; i++) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    if (norm360(x - start) < norm360(end - start)) return i + 1;
  }
  return 1;
}

export function kpFacts(
  chart: Chart,
  args: { house_system?: HouseSystem },
  approximate = false,
): KpResult {
  const system: HouseSystem = args.house_system ?? "placidus";
  const siderealCusps = houseCusps(system, chart.jd, chart.birth.lat, chart.birth.lon).map((c) =>
    norm360(c - chart.offset),
  );
  const arcs = siderealCusps.map((c, i) => norm360(siderealCusps[(i + 1) % 12] - c));
  const arcSum = arcs.reduce((s, a) => s + a, 0);
  if (arcs.some((a) => !Number.isFinite(a) || a < 1e-6) || Math.abs(arcSum - 360) > 1e-4) {
    throw new InputError(
      `house_system: "${system}" house cusps are undefined at latitude ${chart.birth.lat}°; use "equal" or "porphyry" instead.`,
    );
  }

  const kpFields = (lon: number) => {
    const [star_lord, sub_lord, sub_sub_lord] = kpLords(lon, 3);
    return {
      ...longitudePositionFromLon(lon),
      sign_lord: signLord(signOf(lon)),
      star_lord,
      sub_lord,
      sub_sub_lord,
    };
  };

  return {
    chart: chartBlock(chart, approximate),
    house_system: system,
    house_system_name: HOUSE_SYSTEM_NAMES[system],
    cusps: siderealCusps.map((lon, i) => ({
      house: i + 1,
      ...kpFields(lon),
    })),
    grahas: GRAHAS.map((g) => {
      const b = chart.bodies[g];
      return {
        graha: g,
        ...kpFields(b.lon),
        cuspal_house: cuspalHouseOf(b.lon, siderealCusps),
        retrograde: b.retrograde,
      };
    }),
  };
}
