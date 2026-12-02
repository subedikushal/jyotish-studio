import * as z from "zod/v4";
import type { Chart } from "../../engine/chart.js";
import { vargaName } from "../../engine/vargas.js";
import { YOGA_CATEGORIES, type YogaCategory, findYogas } from "../../engine/yogas.js";
import { chartBlock, chartBlockSchema } from "../format.js";
import { assertValidDivision } from "./divisional.js";

const categoryEnum = z.enum(YOGA_CATEGORIES as [YogaCategory, ...YogaCategory[]]);

export const yogaInputFields = {
  division: z.int().min(1).max(144).optional().describe("Varga number (default 1; see list_options)"),
  categories: z.array(categoryEnum).optional().describe("Filter by yoga categories"),
};

export const yogaResult = z.object({
  chart: chartBlockSchema,
  division: z.number(),
  division_name: z.string(),
  yogas: z.array(
    z.object({
      name: z.string(),
      category: z.string(),
      rule: z.string(),
      formed_by: z.string(),
    }),
  ),
});

export type YogaResult = z.infer<typeof yogaResult>;

export function yogaFacts(
  chart: Chart,
  args: { division?: number; categories?: YogaCategory[] },
  approximate = false,
): YogaResult {
  const division = args.division ?? 1;
  assertValidDivision(division, "division");

  const wanted = args.categories ? new Set(args.categories) : null;
  const found = findYogas(chart, division).filter((y) => !wanted || wanted.has(y.category));

  return {
    chart: chartBlock(chart, approximate),
    division,
    division_name: vargaName(division),
    yogas: found.map((y) => ({
      name: y.name,
      category: y.category,
      rule: y.definition,
      formed_by: y.formedBy,
    })),
  };
}
