import * as z from "zod/v4";
import { DIGNITY_LABEL, GRAHAS, SEVEN, houseFrom, relationDignity } from "../../engine/base.js";
import { type Chart, houseOf } from "../../engine/chart.js";
import {
  argalas,
  aspectTable,
  avasthas,
  charaKarakas,
  combustion,
  grahaDrishtiSigns,
  grahaYuddha,
  maranaKarakaSthana,
  mrityuBhaga,
  pushkara,
  rasiDrishti,
  relationships,
} from "../../engine/points.js";
import {
  chartBlock,
  chartBlockSchema,
  longitudePositionOf,
  longitudePositionSchema,
  round,
  signInfo,
} from "../format.js";

const SECTIONS = [
  "positions",
  "relationships",
  "aspects",
  "karakas",
  "avasthas",
  "conditions",
  "argala",
] as const;

export type GrahaSection = (typeof SECTIONS)[number];

export const grahaDetailsInputFields = {
  sections: z
    .array(z.enum(SECTIONS))
    .min(1)
    .optional()
    .describe('Sections to include (default ["positions", "karakas", "conditions"])'),
};

const signHouseSchema = z.object({
  sign: z.string(),
  sign_number: z.number(),
  house: z.number(),
});

export const grahaDetailsResult = z.object({
  chart: chartBlockSchema,
  positions: z
    .array(
      longitudePositionSchema.extend({
        id: z.string(),
        latitude: z.number(),
        speed_deg_per_day: z.number(),
        retrograde: z.boolean(),
        house: z.number(),
      }),
    )
    .optional(),
  relationships: z
    .array(
      z.object({
        graha: z.string(),
        toward: z.array(
          z.object({
            graha: z.string(),
            natural: z.enum(["friend", "neutral", "enemy"]),
            temporary: z.enum(["friend", "enemy"]),
            compound: z.number(),
            relation: z.string(),
          }),
        ),
      }),
    )
    .optional(),
  aspects: z
    .object({
      graha_drishti: z.array(
        z.object({
          graha: z.string(),
          aspects_signs: z.array(signHouseSchema),
        }),
      ),
      rasi_drishti: z.array(
        z.object({
          graha: z.string(),
          aspects_signs: z.array(signHouseSchema),
        }),
      ),
      sphuta_drishti_virupas: z.array(
        z.object({
          from: z.string(),
          values: z.record(z.string(), z.number()),
        }),
      ),
    })
    .optional(),
  karakas: z
    .array(
      z.object({
        karaka: z.string(),
        abbr: z.string(),
        graha: z.string(),
        advancement_deg: z.number(),
      }),
    )
    .optional(),
  avasthas: z
    .array(
      z.object({
        graha: z.string(),
        age: z.string(),
        alertness: z.string(),
        moods: z.array(z.string()),
        activity: z.string(),
        activity_strength_by_sound_group: z.array(z.string()),
      }),
    )
    .optional(),
  conditions: z
    .object({
      combustion: z.array(
        z.object({
          graha: z.string(),
          distance_deg: z.number(),
          orb_deg: z.number(),
          combust: z.boolean(),
        }),
      ),
      planetary_war: z.array(
        z.object({
          a: z.string(),
          b: z.string(),
          winner: z.string(),
          separation_deg: z.number(),
        }),
      ),
      mrityu_bhaga: z.array(
        z.object({
          id: z.string(),
          target_degree: z.number(),
          distance_deg: z.number(),
          within: z.boolean(),
        }),
      ),
      pushkara: z.array(
        z.object({
          id: z.string(),
          navamsa: z.boolean(),
          bhaga: z.boolean(),
          distance_deg: z.number(),
        }),
      ),
      marana_karaka_sthana: z.array(
        z.object({
          graha: z.string(),
          house: z.number(),
          owns_houses: z.array(z.number()),
        }),
      ),
    })
    .optional(),
  argala: z
    .array(
      z.object({
        house: z.number(),
        sign: z.string(),
        sign_number: z.number(),
        interventions: z.array(
          z.object({
            from_house: z.number(),
            planets: z.array(z.string()),
            obstructing: z.array(z.string()),
            effective: z.boolean(),
          }),
        ),
      }),
    )
    .optional(),
});

export type GrahaDetailsResult = z.infer<typeof grahaDetailsResult>;

export function grahaDetailsFacts(
  chart: Chart,
  args: { sections?: GrahaSection[] },
  approximate = false,
): GrahaDetailsResult {
  const wanted = new Set<GrahaSection>(args.sections ?? ["positions", "karakas", "conditions"]);
  const lagna = chart.bodies.Lagna.sign;
  const out: GrahaDetailsResult = { chart: chartBlock(chart, approximate) };

  if (wanted.has("positions")) {
    out.positions = (["Lagna", ...GRAHAS] as const).map((id) => {
      const b = chart.bodies[id];
      return {
        id,
        ...longitudePositionOf(b),
        latitude: round(b.lat, 4),
        speed_deg_per_day: round(b.speed, 4),
        retrograde: id !== "Lagna" && b.retrograde,
        house: id === "Lagna" ? 1 : houseOf(chart, id),
      };
    });
  }

  if (wanted.has("relationships")) {
    out.relationships = SEVEN.map((g) => ({
      graha: g,
      toward: relationships(chart, g).map((r) => ({
        graha: r.graha,
        natural: r.natural > 0 ? "friend" : r.natural < 0 ? "enemy" : "neutral",
        temporary: r.temporary > 0 ? "friend" : "enemy",
        compound: r.compound,
        relation: DIGNITY_LABEL[relationDignity(r.compound)],
      })),
    }));
  }

  if (wanted.has("aspects")) {
    const signList = (signs: number[]) =>
      signs.map((s) => ({ ...signInfo(s), house: houseFrom(lagna, s) }));
    out.aspects = {
      graha_drishti: GRAHAS.map((g) => ({
        graha: g,
        aspects_signs: signList(grahaDrishtiSigns(chart, g)),
      })),
      rasi_drishti: GRAHAS.map((g) => ({
        graha: g,
        aspects_signs: signList(rasiDrishti(chart.bodies[g].sign)),
      })),
      sphuta_drishti_virupas: aspectTable(chart).map((row) => ({
        from: row.from,
        values: Object.fromEntries(Object.entries(row.values).map(([k, v]) => [k, round(v, 2)])),
      })),
    };
  }

  if (wanted.has("karakas")) {
    out.karakas = charaKarakas(chart).map((k) => ({
      karaka: k.karaka,
      abbr: k.abbr,
      graha: k.graha,
      advancement_deg: round(k.advancement, 4),
    }));
  }

  if (wanted.has("avasthas")) {
    out.avasthas = avasthas(chart).map((a) => ({
      graha: a.graha,
      age: a.age,
      alertness: a.alertness,
      moods: a.moods,
      activity: a.activity,
      activity_strength_by_sound_group: a.intensities,
    }));
  }

  if (wanted.has("conditions")) {
    out.conditions = {
      combustion: combustion(chart).map((c) => ({
        graha: c.graha,
        distance_deg: round(c.distance, 4),
        orb_deg: c.orb,
        combust: c.combust,
      })),
      planetary_war: grahaYuddha(chart).map((w) => ({
        a: w.a,
        b: w.b,
        winner: w.winner,
        separation_deg: round(w.separation, 4),
      })),
      mrityu_bhaga: mrityuBhaga(chart).map((m) => ({
        id: m.id,
        target_degree: m.degree,
        distance_deg: round(m.distance, 4),
        within: m.within,
      })),
      pushkara: pushkara(chart).map((p) => ({
        id: p.id,
        navamsa: p.navamsa,
        bhaga: p.bhaga,
        distance_deg: round(p.distance, 4),
      })),
      marana_karaka_sthana: maranaKarakaSthana(chart).map((m) => ({
        graha: m.graha,
        house: m.house,
        owns_houses: m.owns,
      })),
    };
  }

  if (wanted.has("argala")) {
    out.argala = Array.from({ length: 12 }, (_, i) => {
      const signIdx = (lagna + i) % 12;
      const s = signInfo(signIdx);
      return {
        house: i + 1,
        sign: s.sign,
        sign_number: s.sign_number,
        interventions: argalas(chart, signIdx).map((a) => ({
          from_house: a.house,
          planets: a.planets,
          obstructing: a.obstructing,
          effective: a.effective,
        })),
      };
    });
  }

  return out;
}
