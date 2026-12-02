import * as z from "zod/v4";
import type { Chart } from "../../engine/chart.js";
import { bhavaBala, shadbala, vargaStrengths } from "../../engine/strength.js";
import { chartBlock, chartBlockSchema, round, signInfo } from "../format.js";

const SECTIONS = ["shadbala", "bhava_bala", "vimsopaka"] as const;
export type StrengthSection = (typeof SECTIONS)[number];

export const strengthsInputFields = {
  sections: z
    .array(z.enum(SECTIONS))
    .min(1)
    .optional()
    .describe('Sections to include (default ["shadbala", "bhava_bala", "vimsopaka"])'),
};

export const strengthsResult = z.object({
  chart: chartBlockSchema,
  shadbala: z
    .array(
      z.object({
        graha: z.string(),
        uchcha: z.number(),
        saptavargaja: z.number(),
        ojayugma: z.number(),
        kendradi: z.number(),
        drekkana: z.number(),
        sthana: z.number(),
        dig: z.number(),
        natonnata: z.number(),
        paksha: z.number(),
        tribhaga: z.number(),
        abda: z.number(),
        masa: z.number(),
        vara: z.number(),
        hora: z.number(),
        ayana: z.number(),
        kala: z.number(),
        cheshta: z.number(),
        naisargika: z.number(),
        drik: z.number(),
        total_virupas: z.number(),
        rupas: z.number(),
        required_rupas: z.number(),
        ratio: z.number(),
        ishta: z.number(),
        kashta: z.number(),
      }),
    )
    .optional(),
  bhava_bala: z
    .array(
      z.object({
        house: z.number(),
        sign: z.string(),
        sign_number: z.number(),
        lord: z.string(),
        lord_bala: z.number(),
        dig_bala: z.number(),
        drishti_bala: z.number(),
        total_virupas: z.number(),
        rupas: z.number(),
      }),
    )
    .optional(),
  vimsopaka: z
    .array(
      z.object({
        graha: z.string(),
        vimsopaka: z.record(z.string(), z.number()),
        vaiseshikamsa: z.record(
          z.string(),
          z.object({
            count: z.number(),
            name: z.string(),
          }),
        ),
      }),
    )
    .optional(),
});

export type StrengthsResult = z.infer<typeof strengthsResult>;

export function strengthsFacts(
  chart: Chart,
  args: { sections?: StrengthSection[] },
  approximate = false,
): StrengthsResult {
  const wanted = new Set<StrengthSection>(args.sections ?? ["shadbala", "bhava_bala", "vimsopaka"]);
  const out: StrengthsResult = { chart: chartBlock(chart, approximate) };

  const sb = wanted.has("shadbala") || wanted.has("bhava_bala") ? shadbala(chart) : null;

  if (wanted.has("shadbala") && sb) {
    out.shadbala = sb.map((r) => ({
      graha: r.graha,
      uchcha: round(r.uchcha, 2),
      saptavargaja: round(r.saptavargaja, 2),
      ojayugma: round(r.ojayugma, 2),
      kendradi: round(r.kendradi, 2),
      drekkana: round(r.drekkana, 2),
      sthana: round(r.sthana, 2),
      dig: round(r.dig, 2),
      natonnata: round(r.natonnata, 2),
      paksha: round(r.paksha, 2),
      tribhaga: round(r.tribhaga, 2),
      abda: round(r.abda, 2),
      masa: round(r.masa, 2),
      vara: round(r.vara, 2),
      hora: round(r.hora, 2),
      ayana: round(r.ayana, 2),
      kala: round(r.kala, 2),
      cheshta: round(r.cheshta, 2),
      naisargika: round(r.naisargika, 2),
      drik: round(r.drik, 2),
      total_virupas: round(r.total, 2),
      rupas: round(r.rupas, 2),
      required_rupas: round(r.required, 2),
      ratio: round(r.ratio, 3),
      ishta: round(r.ishta, 2),
      kashta: round(r.kashta, 2),
    }));
  }

  if (wanted.has("bhava_bala") && sb) {
    out.bhava_bala = bhavaBala(chart, sb).map((b) => ({
      house: b.house,
      ...signInfo(b.sign),
      lord: b.lord,
      lord_bala: round(b.lordBala, 2),
      dig_bala: round(b.dig, 2),
      drishti_bala: round(b.drishti, 2),
      total_virupas: round(b.total, 2),
      rupas: round(b.total / 60, 2),
    }));
  }

  if (wanted.has("vimsopaka")) {
    out.vimsopaka = vargaStrengths(chart).map((v) => ({
      graha: v.graha,
      vimsopaka: Object.fromEntries(Object.entries(v.vimsopaka).map(([k, val]) => [k, round(val, 2)])),
      vaiseshikamsa: v.vaiseshikamsa,
    }));
  }

  return out;
}
