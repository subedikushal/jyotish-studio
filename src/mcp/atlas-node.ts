import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Atlas, NepalAtlas } from "../places/search.js";

export interface Atlases {
  world: Atlas;
  nepal: NepalAtlas;
}

let cached: Atlases | null = null;

function readJson<T>(relativePath: string): T {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), relativePath), "utf8")) as T;
  } catch {
    throw new Error(`place atlas could not be loaded: ${relativePath}`);
  }
}

export function loadAtlases(): Atlases {
  if (!cached) {
    const loaded: Atlases = {
      world: readJson<Atlas>("public/atlas.json"),
      nepal: readJson<NepalAtlas>("public/atlas-np.json"),
    };
    cached = loaded;
  }
  return cached;
}
