// Builds public/atlas-np.json: every populated place of Nepal in GeoNames (CC BY 4.0, https://www.geonames.org/),
// with its local level (municipality), district and province.
// Download https://download.geonames.org/export/dump/NP.zip (unpack to tools/data/np/NP.txt) and admin2Codes.txt,
// admin1CodesASCII.txt into tools/data first.
import { readFileSync, writeFileSync } from "node:fs";
const dir = new URL("./data/", import.meta.url);
const lines = (name) => readFileSync(new URL(name, dir), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t"));
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const short = (s) => plain(s).replace(/ (Province|Pradesh)$/, "");
const provinces = [""];
for (const c of lines("admin1CodesASCII.txt")) if (c[0].startsWith("NP.")) provinces[Number(c[0].slice(3))] = short(c[1]);
const districtIndex = new Map();
const districts = [];
for (const c of lines("admin2Codes.txt")) if (c[0].startsWith("NP.")) { districtIndex.set(c[0].split(".")[2], districts.length); districts.push([plain(c[1]), Number(c[0].split(".")[1])]); }
const rows = lines("np/NP.txt");
// Local levels (municipalities and rural municipalities): the ADM3 rows, keyed by their GeoNames id.
const localIndex = new Map();
const locals = [];
for (const c of rows) if (c[6] === "A" && c[7] === "ADM3") { localIndex.set(c[0], locals.length); locals.push(plain(c[1])); }
const RANK = { PPLC: 0, PPLA: 1, PPLA2: 2, PPLA3: 3, PPLA4: 4, PPL: 5, PPLX: 6 };
const seen = new Set();
const places = [];
for (const c of rows) {
  if (c[6] !== "P") continue;
  const d = districtIndex.get(c[11]);
  if (d === undefined) continue;
  const name = plain(c[1]);
  const lat = Math.round(Number(c[4]) * 10000) / 10000;
  const lon = Math.round(Number(c[5]) * 10000) / 10000;
  // The same name twice within about a kilometre is one place entered twice.
  const key = `${name.toLowerCase()}|${d}|${Math.round(lat * 100)}|${Math.round(lon * 100)}`;
  if (seen.has(key)) continue;
  seen.add(key);
  // Other spellings worth searching: Devanagari names, and Latin ones that differ from the name. Left out: airport codes
  // (all capitals) and the lower-case romanisations of names in other scripts that GeoNames carries.
  const alt = [...new Set(c[3].split(",").map((x) => x.trim()).filter((x) => x && (/[\u0900-\u097f]/.test(x) || (/^[A-Z][\x20-\x7e]*[a-z][\x20-\x7e]*$/.test(x) && x.toLowerCase() !== name.toLowerCase()))))].sort((x, y) => Number(/[\u0900-\u097f]/.test(y)) - Number(/[\u0900-\u097f]/.test(x))).slice(0, 6).join(",");
  places.push({ rank: RANK[c[7]] ?? 7, pop: Number(c[14]) || 0, row: [name, d, localIndex.get(c[12]) ?? -1, lat, lon, Math.max(0, Number(c[15]) || Number(c[16]) || 0), ...(alt ? [alt] : [])] });
}
// Three groups: the capital, the seats of provinces and districts and every place with a recorded population (largest first);
// then the other places named on maps; then the localities. The counts of the first two groups are written out.
const group = (p) => (p.rank < 5 || p.pop > 0 ? 0 : p.rank <= 6 ? 1 : 2);
places.sort((a, b) => group(a) - group(b) || (group(a) === 0 ? b.pop - a.pop || a.rank - b.rank : 0) || (a.row[0] < b.row[0] ? -1 : a.row[0] > b.row[0] ? 1 : 0));
const principal = places.filter((p) => group(p) === 0).length;
const named = principal + places.filter((p) => group(p) === 1).length;
writeFileSync(new URL("../public/atlas-np.json", import.meta.url), JSON.stringify({ source: "GeoNames NP, CC BY 4.0", zone: "Asia/Kathmandu", provinces, districts, locals, principal, named, places: places.map((p) => p.row) }));
console.log(places.length, "places (", principal, "principal,", named - principal, "named on maps,", places.length - named, "localities ),", districts.length, "districts,", locals.length, "local levels,", provinces.length - 1, "provinces");
