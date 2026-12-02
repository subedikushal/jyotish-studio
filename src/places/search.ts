/** Place search over the world cities atlas and the Nepal populated-places atlas. */

export interface Atlas {
  zones: string[];
  countries: Record<string, string>;
  /** name, region, country code, latitude, longitude, zone index, elevation */
  cities: [string, string, string, number, number, number, number][];
}

/** Every populated place of Nepal, with its local level (municipality), district and province. */
export interface NepalAtlas {
  zone: string;
  provinces: string[];
  /** name, province number */
  districts: [string, number][];
  locals: string[];
  /** The list starts with `principal` towns (largest first), goes on with places named on maps up to index `named`, and ends with localities. */
  principal: number;
  named: number;
  /** name, district index, local-level index or -1, latitude, longitude, elevation, other spellings (comma separated) */
  places: [string, number, number, number, number, number, string?][];
}

/** One line of the suggestion list, from either atlas. */
export interface Suggestion {
  name: string;
  detail: string;
  right: string;
  place: string;
  country: string;
  lat: number;
  lon: number;
  alt: number;
  zone: string;
  /** For sorting: whether the name equals the query or begins with it; cities (3), Nepal's other towns (2), places named on maps (1), localities (0); and the place's rank in its list. */
  exact: boolean;
  prefix: boolean;
  tier: number;
  order: number;
}

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Places matching a query. "pokhara" matches names (and other spellings) that begin with it, then names
 * that contain it; "pokhara, kaski" keeps only Nepal places whose district or local level begins with
 * the part after the comma. Cities come first by size, then Nepal's smaller places.
 */
export function searchPlaces(world: Atlas | null, nepal: NepalAtlas | null, query: string, nepalOnly: boolean): Suggestion[] {
  const [first, ...rest] = query.split(",");
  const q = fold(first.trim());
  const within = fold(rest.join(",").trim());
  if (q.length < 2) return [];
  const out: Suggestion[] = [];
  if (nepal) {
    // Nepal's cities also stand in the world list, which is ordered by population: their place there ranks them among the world's cities.
    const worldRank = new Map<string, number>();
    world?.cities.forEach((c, i) => { if (c[2] === "NP" && !worldRank.has(fold(c[0]))) worldRank.set(fold(c[0]), i); });
    let count = 0;
    const taken = new Set<number>();
    for (let pass = 0; pass < 2 && count < 60; pass++) {
      for (let i = 0; i < nepal.places.length && count < 60; i++) {
        if (taken.has(i)) continue;
        const p = nepal.places[i];
        const name = fold(p[0]);
        const test = (x: string) => (pass === 0 ? x.startsWith(q) : q.length >= 3 && x.includes(q));
        const other = test(name) || !p[6] ? undefined : p[6].split(",").find((x) => test(fold(x)));
        if (!test(name) && !other) continue;
        const [district, province] = nepal.districts[p[1]];
        const local = p[2] >= 0 ? nepal.locals[p[2]] : "";
        if (within && !fold(district).startsWith(within) && !fold(local).startsWith(within)) continue;
        taken.add(i);
        count++;
        const shown = other ?? p[0];
        const where = [local && fold(local) !== fold(shown) ? local : "", `${district} district`, `${nepal.provinces[province]} Province`].filter(Boolean).join(", ");
        const rank = i < nepal.principal ? worldRank.get(name) : undefined;
        out.push({ name: shown, detail: `${shown !== p[0] ? ` (${p[0]})` : ""}, ${where}, Nepal`, right: `${p[3].toFixed(3)}, ${p[4].toFixed(3)} · ${p[5]} m`, place: fold(district) === fold(shown) ? shown : `${shown}, ${district}`, country: "Nepal", lat: p[3], lon: p[4], alt: p[5], zone: nepal.zone, exact: fold(shown) === q, prefix: pass === 0, tier: rank !== undefined ? 3 : i < nepal.principal ? 2 : i < nepal.named ? 1 : 0, order: rank ?? i });
      }
    }
  }
  if (world && !nepalOnly && !within) {
    let count = 0;
    for (let pass = 0; pass < 2 && count < 30; pass++) {
      for (let i = 0; i < world.cities.length && count < (pass === 0 ? 30 : 12); i++) {
        const c = world.cities[i];
        // With the Nepal atlas loaded its own rows stand for the Nepal cities of the world list.
        if (nepal && c[2] === "NP") continue;
        const name = fold(c[0]);
        if (pass === 0 ? !name.startsWith(q) : name.startsWith(q) || !name.includes(q)) continue;
        count++;
        const country = world.countries[c[2]] ?? c[2];
        out.push({ name: c[0], detail: `${c[1] ? `, ${c[1]}` : ""}, ${country}`, right: `${c[3].toFixed(2)}, ${c[4].toFixed(2)} · ${world.zones[c[5]]}`, place: c[0], country, lat: c[3], lon: c[4], alt: c[6], zone: world.zones[c[5]], exact: name === q, prefix: pass === 0, tier: 3, order: i });
      }
    }
  }
  return out.sort((a, b) => Number(b.exact) - Number(a.exact) || Number(b.prefix) - Number(a.prefix) || b.tier - a.tier || a.order - b.order).slice(0, 50);
}
