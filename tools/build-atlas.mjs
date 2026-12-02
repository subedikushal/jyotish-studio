// Builds public/atlas.json from GeoNames cities15000 (CC BY 4.0, https://www.geonames.org/).
// Download cities15000.zip, admin1CodesASCII.txt and countryInfo.txt into tools/data first.
import { readFileSync, writeFileSync } from "node:fs";
const dir = new URL("./data/", import.meta.url);
const admin = new Map(readFileSync(new URL("admin1CodesASCII.txt", dir), "utf8").split("\n").filter(Boolean).map((l) => { const c = l.split("\t"); return [c[0], c[2]]; }));
const countries = Object.fromEntries(readFileSync(new URL("countryInfo.txt", dir), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => { const c = l.split("\t"); return [c[0], c[4]]; }));
const zones = [];
const zoneIndex = new Map();
const rows = readFileSync(new URL("cities15000.txt", dir), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")).sort((a, b) => Number(b[14]) - Number(a[14]));
const cities = rows.map((c) => {
  if (!zoneIndex.has(c[17])) { zoneIndex.set(c[17], zones.length); zones.push(c[17]); }
  const region = admin.get(`${c[8]}.${c[10]}`) ?? "";
  return [c[2], region === c[2] ? "" : region, c[8], Math.round(Number(c[4]) * 10000) / 10000, Math.round(Number(c[5]) * 10000) / 10000, zoneIndex.get(c[17]), Math.max(0, Number(c[16]) || 0)];
});
writeFileSync(new URL("../public/atlas.json", import.meta.url), JSON.stringify({ source: "GeoNames cities15000, CC BY 4.0", zones, countries, cities }));
console.log(cities.length, "cities,", zones.length, "zones");
