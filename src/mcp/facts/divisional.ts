import * as z from "zod/v4";
import { DIGNITY_LABEL, GRAHAS, type Graha, houseFrom } from "../../engine/base.js";
import { type Chart, signIn } from "../../engine/chart.js";
import { ARUDHA_LABELS, bhavaArudhas, dignity } from "../../engine/points.js";
import { VARGAS, vargaName } from "../../engine/vargas.js";
import { InputError, chartBlock, chartBlockSchema, signInfo } from "../format.js";

export const VALID_DIVISIONS = new Set(VARGAS.map((v) => v.n));

const POINT_GROUPS = ["arudhas", "special_lagnas", "upagrahas", "outer_planets"] as const;

export const divisionalInputFields = {
  divisions: z.array(z.int().min(1).max(144)).min(1).max(6).optional().describe("1 to 6 varga numbers (default [1, 9]; see list_options)"),
  reference: z.enum(["lagna", "moon"]).optional().describe("House 1 sign (default lagna)"),
  points: z.array(z.enum(POINT_GROUPS)).optional().describe("Extra points to include"),
};

export const divisionalResult = z.object({
  chart: chartBlockSchema,
  reference: z.enum(["lagna", "moon"]),
  charts: z.array(
    z.object({
      division: z.number(),
      name: z.string(),
      signifies: z.string(),
      houses: z.array(
        z.object({
          house: z.number(),
          sign: z.string(),
          sign_number: z.number(),
          occupants: z.array(z.string()),
        }),
      ),
      placements: z.array(
        z.object({
          id: z.string(),
          sign: z.string(),
          sign_number: z.number(),
          house: z.number(),
          dignity: z.string().nullable(),
        }),
      ),
    }),
  ),
});

export type DivisionalResult = z.infer<typeof divisionalResult>;

const SPECIAL_LAGNA_IDS = ["BL", "HL", "GL", "VL", "PP", "SL", "IL", "Varnada"] as const;
const UPAGRAHA_IDS = ["Dhuma", "Vyatipata", "Parivesha", "Indrachapa", "Upaketu", "Kala", "Mrityu", "Ardhaprahara", "Yamaghantaka", "Gulika", "Mandi"] as const;
const OUTER_IDS = ["Uranus", "Neptune", "Pluto"] as const;

export function assertValidDivision(n: number, field = "division"): void {
  if (!VALID_DIVISIONS.has(n)) {
    throw new InputError(`${field}: D-${n} is not a supported divisional chart. Call list_options with kind "divisional_charts" for valid division numbers.`);
  }
}

export function divisionalFacts(
  chart: Chart,
  args: {
    divisions?: number[];
    reference?: "lagna" | "moon";
    points?: (typeof POINT_GROUPS)[number][];
  },
  approximate = false,
): DivisionalResult {
  const divisions = args.divisions ?? [1, 9];
  for (const d of divisions) assertValidDivision(d, "divisions");

  const reference = args.reference ?? "lagna";
  const wanted = new Set(args.points ?? []);

  const charts = divisions.map((n) => {
    const info = VARGAS.find((v) => v.n === n)!;
    const refSign = reference === "moon" ? signIn(chart, "Moon", n) : signIn(chart, "Lagna", n);

    const placements: DivisionalResult["charts"][number]["placements"] = [];
    const bySign: string[][] = Array.from({ length: 12 }, () => []);

    const addBody = (id: string, signIdx: number, dig: string | null, includeInHouses: boolean) => {
      const s = signInfo(signIdx);
      placements.push({
        id,
        sign: s.sign,
        sign_number: s.sign_number,
        house: houseFrom(refSign, signIdx),
        dignity: dig,
      });
      if (includeInHouses) bySign[signIdx].push(id);
    };

    addBody("Lagna", signIn(chart, "Lagna", n), null, reference === "moon");
    for (const g of GRAHAS) {
      addBody(g, signIn(chart, g, n), DIGNITY_LABEL[dignity(chart, g as Graha, n)], true);
    }
    if (wanted.has("outer_planets")) {
      for (const id of OUTER_IDS) if (chart.bodies[id]) addBody(id, signIn(chart, id, n), null, true);
    }
    if (wanted.has("special_lagnas")) {
      for (const id of SPECIAL_LAGNA_IDS) if (chart.bodies[id]) addBody(id, signIn(chart, id, n), null, true);
    }
    if (wanted.has("upagrahas")) {
      for (const id of UPAGRAHA_IDS) if (chart.bodies[id]) addBody(id, signIn(chart, id, n), null, true);
    }
    if (wanted.has("arudhas")) {
      bhavaArudhas(chart, n).forEach((s, i) => {
        addBody(ARUDHA_LABELS[i], s, null, true);
      });
    }

    const houses = Array.from({ length: 12 }, (_, i) => {
      const signIdx = (refSign + i) % 12;
      const s = signInfo(signIdx);
      return {
        house: i + 1,
        sign: s.sign,
        sign_number: s.sign_number,
        occupants: bySign[signIdx],
      };
    });

    return {
      division: n,
      name: vargaName(n),
      signifies: info.theme,
      houses,
      placements,
    };
  });

  return {
    chart: chartBlock(chart, approximate),
    reference,
    charts,
  };
}
