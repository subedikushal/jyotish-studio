import * as z from "zod/v4";
import { type Atlas, type NepalAtlas, searchPlaces } from "../../places/search.js";
import { round } from "../format.js";

export const searchPlaceInput = z.object({
  query: z.string().trim().min(2, "query must be at least 2 characters").max(80).describe('Place name, or "place, district" for Nepal (e.g. "pokhara, kaski")'),
  nepal_only: z.boolean().optional().describe("Restrict search to Nepal's populated places (default false)"),
  limit: z.int().min(1).max(20).optional().describe("Maximum results to return, 1 to 20 (default 8)"),
});

export const searchPlaceResult = z.object({
  matches: z.array(
    z.object({
      name: z.string(),
      detail: z.string(),
      country: z.string(),
      latitude: z.number(),
      longitude: z.number(),
      altitude_m: z.number(),
      time_zone: z.string(),
    }),
  ),
  source: z.string(),
});

export type SearchPlaceInput = z.infer<typeof searchPlaceInput>;
export type SearchPlaceResult = z.infer<typeof searchPlaceResult>;

export function placeFacts(
  atlases: { world: Atlas; nepal: NepalAtlas },
  args: SearchPlaceInput,
): SearchPlaceResult {
  const limit = args.limit ?? 8;
  const rows = searchPlaces(atlases.world, atlases.nepal, args.query, args.nepal_only ?? false).slice(0, limit);
  return {
    matches: rows.map((s) => ({
      name: s.name,
      detail: s.detail.replace(/^,\s*/, "").trim(),
      country: s.country,
      latitude: round(s.lat, 5),
      longitude: round(s.lon, 5),
      altitude_m: s.alt,
      time_zone: s.zone,
    })),
    source: "GeoNames (CC BY 4.0)",
  };
}
