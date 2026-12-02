import * as z from "zod/v4";
import { houseFrom, signOf } from "../../engine/base.js";
import { type Chart, houseOf, yogiPlanets } from "../../engine/chart.js";
import {
  ARUDHA_LABELS,
  bhavaArudhas,
  brahmaRudraMaheswara,
  fatalDivisions,
  grahaArudhas,
  maliciousDivisions,
  sahamas,
  specialTaras,
  varnadas,
} from "../../engine/points.js";
import {
  chartBlock,
  chartBlockSchema,
  positionFromLon,
  positionOf,
  positionSchema,
  signInfo,
} from "../format.js";

const SECTIONS = [
  "special_lagnas",
  "upagrahas",
  "sphutas",
  "arudhas",
  "sahamas",
  "taras",
  "others",
] as const;

export type SpecialPointSection = (typeof SECTIONS)[number];

export const specialPointsInputFields = {
  sections: z
    .array(z.enum(SECTIONS))
    .min(1)
    .optional()
    .describe('Sections to include (default ["special_lagnas", "arudhas"])'),
};

const signObjSchema = z.object({
  sign: z.string(),
  sign_number: z.number(),
});

const bodyPointSchema = positionSchema.extend({
  id: z.string(),
  name: z.string(),
  house: z.number(),
});

const bhavaArudhaRowSchema = signObjSchema.extend({
  label: z.string(),
  house: z.number(),
  house_from_reference: z.number(),
});

const taraRowSchema = z.object({
  name: z.string(),
  meaning: z.string(),
  star: z.string(),
  lord: z.string(),
  occupants: z.array(z.string()),
});

export const specialPointsResult = z.object({
  chart: chartBlockSchema,
  special_lagnas: z
    .object({
      lagnas: z.array(bodyPointSchema),
      varnadas: z.array(signObjSchema.extend({ house: z.number() })),
    })
    .optional(),
  upagrahas: z.array(bodyPointSchema).optional(),
  sphutas: z.array(bodyPointSchema).optional(),
  arudhas: z
    .object({
      bhava_from_lagna: z.array(bhavaArudhaRowSchema),
      bhava_from_moon: z.array(bhavaArudhaRowSchema),
      bhava_from_sun: z.array(bhavaArudhaRowSchema),
      graha_arudhas: z.array(
        z.object({
          graha: z.string(),
          own_sign: signObjSchema,
          pada_sign: signObjSchema,
          house_from_lagna: z.number(),
          principal: z.boolean(),
        }),
      ),
    })
    .optional(),
  sahamas: z
    .array(
      positionSchema.extend({
        name: z.string(),
        meaning: z.string(),
        house: z.number(),
      }),
    )
    .optional(),
  taras: z
    .object({
      from_moon: z.array(taraRowSchema),
      from_lagna: z.array(taraRowSchema),
    })
    .optional(),
  others: z
    .object({
      brahma_rudra_maheswara: z.object({
        brahma: z.string(),
        rudra: z.string(),
        maheswara: z.string(),
      }),
      yogi: z.object({
        yogi: z.string(),
        sahayogi: z.string(),
        avayogi: z.string(),
      }),
      fatal_divisions: z.object({
        drekkana_22: signObjSchema.extend({ lord: z.string() }),
        navamsa_64: signObjSchema.extend({ lord: z.string() }),
      }),
      malicious_divisions: z.array(
        signObjSchema.extend({
          from: z.enum(["Lagna", "Moon"]),
          division: z.string(),
          lords: z.array(z.string()),
        }),
      ),
    })
    .optional(),
});

export type SpecialPointsResult = z.infer<typeof specialPointsResult>;

export function specialPointsFacts(
  chart: Chart,
  args: { sections?: SpecialPointSection[] },
  approximate = false,
): SpecialPointsResult {
  const wanted = new Set<SpecialPointSection>(args.sections ?? ["special_lagnas", "arudhas"]);
  const lagna = chart.bodies.Lagna.sign;
  const out: SpecialPointsResult = { chart: chartBlock(chart, approximate) };

  const formatKind = (kind: string, skip?: (id: string) => boolean) =>
    Object.values(chart.bodies)
      .filter((b) => b.kind === kind && (!skip || !skip(b.id)))
      .map((b) => ({
        id: b.id,
        name: b.name,
        ...positionOf(b),
        house: houseOf(chart, b.id),
      }));

  if (wanted.has("special_lagnas")) {
    out.special_lagnas = {
      lagnas: formatKind("specialLagna", (id) => /^V\d+$/.test(id)),
      varnadas: varnadas(chart).map((s, i) => ({ house: i + 1, ...signInfo(s) })),
    };
  }

  if (wanted.has("upagrahas")) {
    out.upagrahas = formatKind("upagraha");
  }

  if (wanted.has("sphutas")) {
    out.sphutas = formatKind("sphuta");
  }

  if (wanted.has("arudhas")) {
    const arudhaRows = (refSign: number) =>
      bhavaArudhas(chart, 1, refSign).map((s, i) => ({
        label: ARUDHA_LABELS[i],
        house: i + 1,
        ...signInfo(s),
        house_from_reference: houseFrom(refSign, s),
      }));
    out.arudhas = {
      bhava_from_lagna: arudhaRows(lagna),
      bhava_from_moon: arudhaRows(chart.bodies.Moon.sign),
      bhava_from_sun: arudhaRows(chart.bodies.Sun.sign),
      graha_arudhas: grahaArudhas(chart).map((g) => ({
        graha: g.graha,
        own_sign: signInfo(g.own),
        pada_sign: signInfo(g.pada),
        house_from_lagna: houseFrom(lagna, g.pada),
        principal: g.principal,
      })),
    };
  }

  if (wanted.has("sahamas")) {
    out.sahamas = sahamas(chart).map((s) => ({
      name: s.name,
      meaning: s.meaning,
      ...positionFromLon(s.lon),
      house: houseFrom(lagna, signOf(s.lon)),
    }));
  }

  if (wanted.has("taras")) {
    const mapTaras = (ref: "Moon" | "Lagna") =>
      specialTaras(chart, ref).map((t) => ({
        name: t.name,
        meaning: t.meaning,
        star: t.starName,
        lord: t.lord,
        occupants: t.occupants,
      }));
    out.taras = {
      from_moon: mapTaras("Moon"),
      from_lagna: mapTaras("Lagna"),
    };
  }

  if (wanted.has("others")) {
    const fd = fatalDivisions(chart);
    out.others = {
      brahma_rudra_maheswara: brahmaRudraMaheswara(chart),
      yogi: yogiPlanets(chart),
      fatal_divisions: {
        drekkana_22: { ...signInfo(fd.drekkana22.sign), lord: fd.drekkana22.lord },
        navamsa_64: { ...signInfo(fd.navamsa64.sign), lord: fd.navamsa64.lord },
      },
      malicious_divisions: maliciousDivisions(chart).map((m) => ({
        from: m.from,
        division: m.division,
        ...signInfo(m.sign),
        lords: m.lords,
      })),
    };
  }

  return out;
}
