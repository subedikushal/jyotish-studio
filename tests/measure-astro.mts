// Prints the largest disagreement between the engine and the Swiss Ephemeris oracle per quantity.
import { readFileSync } from "node:fs";
import * as E from "../src/engine/astro.ts";
const o = JSON.parse(readFileSync(new URL("./oracle/astro.json", import.meta.url), "utf8"));
const max: Record<string, number> = {};
const upd = (k: string, v: number) => { if (!(k in max) || Math.abs(v) > max[k]) max[k] = Math.abs(v); };
for (const e of o.epochs) {
  const era = e.jd_ut < 2378496.5 || e.jd_ut > 2488069.5 ? " (outside 1800-2100)" : e.jd_ut > 2462502.5 ? " (2030-2100)" : " (1800-2030)";
  for (const [name, v] of Object.entries(e.bodies) as [E.Planet, number[]][]) {
    const p = E.planetPosition(name, e.jd_ut, "apparent");
    upd(`lon ${name} arcsec${era}`, E.diff180(p.lon, v[0]) * 3600);
    upd(`lat arcsec (all)${era}`, (p.lat - v[1]) * 3600);
    upd(`speed ${name} arcsec/day${era}`, (p.speed - v[3]) * 3600);
  }
  upd(`meanNode arcsec${era}`, E.diff180(E.meanNode(e.jd_ut), e.meanNode) * 3600);
  upd(`trueNode arcsec${era}`, E.diff180(E.trueNode(e.jd_ut), e.trueNode) * 3600);
  upd(`nutation dpsi arcsec`, (E.nutation(e.jd_ut).dpsi - e.nutLon) * 3600);
  upd(`true obliquity arcsec`, (E.trueObliquity(e.jd_ut) - e.obliquityTrue) * 3600);
  upd(`GAST seconds of time`, E.diff180(E.armc(e.jd_ut, 0), e.gast_hours * 15) * 240);
  upd(`deltaT seconds${era}`, (E.deltaT(e.jd_ut) - e.deltat_days) * 86400);
  upd(`Spica arcsec`, E.diff180(E.starLongitude(E.STARS.Spica, e.jd_ut, "apparent"), e.spica) * 3600);
  for (const id of ["lahiri", "raman", "kp", "fagan", "yukteshwar", "ushashashi", "bhasin", "deluce", "djwhalkhul"] as E.AyanamsaId[])
    upd(`ayanamsa ${id} arcsec`, E.diff180(E.ayanamsa(id, e.jd_ut), e.ayanamsa[id]) * 3600);
  upd(`ayanamsa trueChitra vs Spica-180 arcsec`, E.diff180(E.ayanamsa("trueChitra", e.jd_ut, "apparent"), e.ayanamsa.trueChitraSpica) * 3600);
}
const SYS: Record<string, E.HouseSystem> = { P: "placidus", K: "koch", O: "porphyry", R: "regiomontanus", C: "campanus", B: "alcabitius", T: "topocentric", X: "axial", E: "equal" };
for (const h of o.houses) {
  const a = E.angles(h.jd_ut, h.lat, h.lon);
  upd("ascendant arcsec", E.diff180(a.asc, h.asc) * 3600);
  upd("midheaven arcsec", E.diff180(a.mc, h.mc) * 3600);
  for (const [k, cusps] of Object.entries(h.systems) as [string, number[]][]) {
    const mine = E.houseCusps(SYS[k], h.jd_ut, h.lat, h.lon);
    cusps.slice(0, 12).forEach((c, i) => upd(`cusps ${SYS[k]} arcsec`, E.diff180(mine[i], c) * 3600));
  }
}
for (const r of o.riseset) {
  const place = { lat: r.lat, lon: r.lon, alt: r.alt };
  const polar = Math.abs(r.lat) > 60 ? " (lat>60)" : "";
  for (const def of ["centerTrue", "limbTrue", "limbApparent", "centerApparent"] as E.RiseDefinition[]) {
    for (const [label, dir] of [["rise", 1], ["set", -1]] as const) {
      const ref = r.sun[`${label}_${def}`];
      const mine = E.sunEvent(dir, r.jd_ut_start, place, def);
      if (ref == null || mine == null) { upd(`sun ${def} missing${polar}`, ref == null && mine == null ? 0 : 1); continue; }
      upd(`sun ${label} ${def} seconds${polar}`, (mine - ref) * 86400);
    }
  }
  for (const [label, dir] of [["rise", 1], ["set", -1]] as const) {
    const ref = r.moon[label];
    const mine = E.moonEvent(dir, r.jd_ut_start, place);
    if (ref != null && mine != null) upd(`moon ${label} seconds${polar}`, (mine - ref) * 86400);
  }
}
for (const k of Object.keys(max).sort()) console.log(k.padEnd(52), max[k].toFixed(3));
