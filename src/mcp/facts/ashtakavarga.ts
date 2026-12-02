import * as z from "zod/v4";
import { SIGNS } from "../../engine/base.js";
import { type Chart, signIn } from "../../engine/chart.js";
import { ashtakavarga } from "../../engine/strength.js";
import { vargaName } from "../../engine/vargas.js";
import { chartBlock, chartBlockSchema, signInfo } from "../format.js";
import { assertValidDivision } from "./divisional.js";

export const ashtakavargaInputFields = {
  division: z.int().min(1).max(144).optional().describe("Varga number (default 1; see list_options)"),
  prastara: z.boolean().optional().describe("Include 8x8x12 prastara table (default false)"),
};

const bySignMap = z.record(z.string(), z.number());

export const ashtakavargaResult = z.object({
  chart: chartBlockSchema,
  division: z.number(),
  division_name: z.string(),
  bhinna: z.record(z.string(), bySignMap),
  sarva_by_sign: z.array(
    z.object({
      sign: z.string(),
      sign_number: z.number(),
      points: z.number(),
    }),
  ),
  sarva_by_house: z.array(
    z.object({
      house: z.number(),
      sign: z.string(),
      sign_number: z.number(),
      points: z.number(),
    }),
  ),
  sodhita: z.record(z.string(), bySignMap),
  pinda: z.record(
    z.string(),
    z.object({
      rasi: z.number(),
      graha: z.number(),
      sodhya: z.number(),
    }),
  ),
  prastara: z.record(z.string(), z.record(z.string(), bySignMap)).optional(),
});

export type AshtakavargaResult = z.infer<typeof ashtakavargaResult>;

function toSignMap(values: number[]): Record<string, number> {
  return Object.fromEntries(SIGNS.map((name, i) => [name, values[i]]));
}

export function ashtakavargaFacts(
  chart: Chart,
  args: { division?: number; prastara?: boolean },
  approximate = false,
): AshtakavargaResult {
  const division = args.division ?? 1;
  assertValidDivision(division, "division");

  const av = ashtakavarga(chart, division);
  const lagna = signIn(chart, "Lagna", division);

  const bhinna = Object.fromEntries(Object.entries(av.bav).map(([k, v]) => [k, toSignMap(v)]));
  const sodhita = Object.fromEntries(Object.entries(av.sodhita).map(([k, v]) => [k, toSignMap(v)]));

  const sarva_by_sign = av.sav.map((points, i) => ({ ...signInfo(i), points }));
  const sarva_by_house = Array.from({ length: 12 }, (_, i) => {
    const s = (lagna + i) % 12;
    return { house: i + 1, ...signInfo(s), points: av.sav[s] };
  });

  const out: AshtakavargaResult = {
    chart: chartBlock(chart, approximate),
    division,
    division_name: vargaName(division),
    bhinna,
    sarva_by_sign,
    sarva_by_house,
    sodhita,
    pinda: av.pinda,
  };

  if (args.prastara) {
    out.prastara = Object.fromEntries(
      Object.entries(av.pav).map(([owner, refs]) => [
        owner,
        Object.fromEntries(Object.entries(refs).map(([ref, row]) => [ref, toSignMap(row)])),
      ]),
    );
  }

  return out;
}
