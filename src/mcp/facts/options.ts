import * as z from "zod/v4";
import { AYANAMSA_NAMES } from "../../engine/astro.js";
import { DASA_SYSTEMS } from "../../engine/dasas.js";
import { VARGAS } from "../../engine/vargas.js";
import { VALID_AYANAMSAS } from "../input.js";

export const listOptionsInput = z.object({
  kind: z.enum(["dasha_systems", "divisional_charts", "ayanamsas"]).describe("Which reference list to return"),
});

export const listOptionsResult = z.object({
  kind: z.enum(["dasha_systems", "divisional_charts", "ayanamsas"]),
  dasha_systems: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        group: z.string(),
        note: z.string(),
      }),
    )
    .optional(),
  divisional_charts: z
    .array(
      z.object({
        division: z.number(),
        name: z.string(),
        signifies: z.string(),
      }),
    )
    .optional(),
  ayanamsas: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
      }),
    )
    .optional(),
});

export type ListOptionsInput = z.infer<typeof listOptionsInput>;
export type ListOptionsResult = z.infer<typeof listOptionsResult>;

export function optionsFacts(args: ListOptionsInput): ListOptionsResult {
  if (args.kind === "dasha_systems") {
    return {
      kind: "dasha_systems",
      dasha_systems: DASA_SYSTEMS.map((d) => ({
        id: d.id,
        name: d.name,
        group: d.group,
        note: d.note,
      })),
    };
  }
  if (args.kind === "divisional_charts") {
    return {
      kind: "divisional_charts",
      divisional_charts: VARGAS.map((v) => ({
        division: v.n,
        name: v.name,
        signifies: v.theme,
      })),
    };
  }
  return {
    kind: "ayanamsas",
    ayanamsas: VALID_AYANAMSAS.map((id) => ({
      id,
      name: AYANAMSA_NAMES[id],
    })),
  };
}
