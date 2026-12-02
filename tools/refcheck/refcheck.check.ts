/**
 * Compares the engine with tables copied as text from the reference program (one directory per chart
 * under $JH_REF/out; see README.md in this directory). Writes a report to $JH_REF/out/report.txt; a
 * line reads "same" when every compared value agrees.
 */
import { it } from "vitest";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import * as E from "../../src/engine";
import { ABBR, REF, Report, SG, arcsec, bodyId, chartOf, lon, pinned, read, rows } from "./lib";
import { basics } from "./basics";
import { strengths } from "./strengths";
import { dasas } from "./dasas";
import { keyinfo } from "./keyinfo";
import { tajaka } from "./tajaka";
import { pravesha } from "./pravesha";
import { transits } from "./transits";
import { matching } from "./matching";
import { monthTables, panchanga } from "./panchanga";

const only = process.env.JH_ONLY?.split(",");
it("compare with the reference program", () => {
  if (!existsSync(`${REF}/out`)) throw new Error(`No captures under ${REF}/out: set JH_REF to the directory that holds them (see tools/refcheck/README.md).`);
  const out: string[] = [];
  let ok = 0;
  let bad = 0;
  for (const slug of readdirSync(`${REF}/out`).sort()) {
    const jhd = read(`${REF}/out/${slug}/jhd.txt`)?.trim();
    if (!jhd || (only && !only.includes(slug))) continue;
    const r = new Report(slug);
    const dir = `${REF}/out/${slug}`;
    // Option variants: the directory name is "chart@variant" and ini.txt holds the same options for the engine.
    const set = JSON.parse(read(`${dir}/ini.txt`) ?? "{}") as { opts?: Partial<E.CalcOptions> & { nadyamsaUniform?: boolean }; dasa?: Partial<E.DasaOptions> };
    const { nadyamsaUniform, ...calc } = set.opts ?? {};
    const opts: E.CalcOptions = { ...E.DEFAULT_OPTIONS, ...calc, varga: { ...E.DEFAULT_VARGA_OPTIONS, ...(calc.varga ?? {}) } };
    const dasaOpts: E.DasaOptions = { ...E.DEFAULT_DASA_OPTIONS, ...(set.dasa ?? {}) };
    const chart = chartOf(`${REF}/app/data/${jhd}`, slug, opts);
    // Longitudes as the reference program shows them.
    const lons: Record<string, number> = {};
    const t = read(`${dir}/b-32822.txt`);
    if (t) {
      const prob: string[] = [];
      const missing: string[] = [];
      let n = 0;
      const worst: Record<string, [number, string]> = {};
      for (const row of rows(t, "Body")) {
        const name = row.slice(0, 23).trim().replace(/ - [\w/]+$/, "").replace(/ \(R\)$/, "");
        const retro = /\(R\)/.test(row.slice(0, 23));
        const l = lon(row.slice(23));
        const id = bodyId(name);
        lons[id] = l;
        const b = chart.bodies[id];
        if (!b) {
          missing.push(name);
          continue;
        }
        n++;
        const d = Math.abs(arcsec(b.lon, l));
        if (b.kind === "graha" && id !== "Rahu" && id !== "Ketu" && b.retrograde !== retro) prob.push(`${name}: engine ${b.retrograde ? "retrograde" : "direct"}, program ${retro ? "retrograde" : "direct"} (speed ${b.speed.toFixed(4)})`);
        const group = b.kind === "graha" ? "grahas" : b.kind === "lagna" ? "lagna" : b.kind === "specialLagna" ? "special lagnas" : b.kind === "upagraha" ? "upagrahas" : "sphutas";
        if (!worst[group] || d > worst[group][0]) worst[group] = [d, name];
        // Planets: the engine's ephemeris against the program's Swiss Ephemeris. Lagna: the program's carries the nutation in longitude (up to 18"). Points built on the lagna or on sunrise carry multiples of those differences.
        const limit = b.kind === "graha" ? 12 : b.kind === "lagna" ? 19 : 160;
        if (d > limit && !["Kunda", "SookshmaTrisphuta", "PranaSphuta"].includes(id)) prob.push(`${name}: engine ${E.formatLon(b.lon)} program ${E.formatLon(l)} (${d.toFixed(0)}")`);
      }
      if (missing.length) prob.push(`not in the engine: ${missing.join(", ")}`);
      r.add("longitudes", prob, n, Object.entries(worst).map(([g, [d, name]]) => `${g} ${d.toFixed(1)}" (${name})`).join(", "));
    }
    const pin = pinned(chart, lons);
    keyinfo(r, dir, chart);
    vargas(r, dir, pin, lons);
    basics(r, dir, chart, pin, lons, nadyamsaUniform ?? false);
    strengths(r, dir, chart, pin, lons);
    dasas(r, dir, chart, pin, dasaOpts);
    tajaka(r, dir, chart);
    pravesha(r, dir, chart);
    transits(r, dir, chart);
    matching(r, dir, pin);
    panchanga(r, dir, chart);
    monthTables(r, dir, chart);
    out.push(...r.lines, "");
    ok += r.ok;
    bad += r.bad;
  }
  out.push(`tables the same: ${ok}, tables differing: ${bad}`);
  writeFileSync(`${REF}/out/report.txt`, out.join("\n") + "\n");
});

/** The reference program's column titles for divisional charts, e.g. "D-10 (Trd)" or "D-10 x D-9". */
function vargaColumns(header: string): { n: number; m?: number }[] {
  const cols: { n: number; m?: number }[] = [];
  const re = /D-(\d+)( x D-(\d+))?( \([A-Za-z]+\))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(header.slice(23)))) cols.push(m[3] ? { n: Number(m[1]), m: Number(m[3]) } : { n: Number(m[1]) });
  return cols;
}
const ARUDHA_ROW = /^(AL|A\d+|UL)$/;
function vargas(r: Report, dir: string, pin: E.Chart, lons: Record<string, number>): void {
  const o = pin.opts.varga;
  // Signs occupied in every divisional chart, and the arudhas of every divisional chart.
  let t = read(`${dir}/b-32823.txt`);
  if (t) {
    const cols = vargaColumns(t.split("\n")[0]);
    const prob: string[] = [];
    const probA: string[] = [];
    const probG: string[] = [];
    let n = 0;
    let na = 0;
    let ng = 0;
    for (const row of rows(t, "Body")) {
      const name = row.slice(0, 23).trim();
      const v = row.slice(23).trim().split(/\s+/);
      if (ARUDHA_ROW.test(name)) {
        const k = name === "AL" ? 0 : name === "UL" ? 11 : Number(name.slice(1)) - 1;
        v.forEach((s, i) => {
          if (i >= cols.length || cols[i].m) return;
          na++;
          const mine = SG[E.bhavaArudhas(pin, cols[i].n)[k]];
          if (mine !== s) probA.push(`${name} in D-${cols[i].n}: engine ${mine} program ${s}`);
        });
        continue;
      }
      const ga = /^(\w+)'s (?:(\w\w) )?Arudha$/.exec(name);
      if (ga) {
        v.forEach((s, i) => {
          if (i >= cols.length || cols[i].m) return;
          ng++;
          const list = E.grahaArudhas(pin, cols[i].n).filter((x) => x.graha === ga[1]);
          const pick = ga[2] ? list.find((x) => x.own === SG.indexOf(ga[2])) : (list.find((x) => x.principal) ?? list[0]);
          const mine = pick ? SG[pick.pada] : "?";
          if (mine !== s) probG.push(`${name} in D-${cols[i].n}: engine ${mine} program ${s}`);
        });
        continue;
      }
      const l = lons[bodyId(name)];
      if (l === undefined) continue;
      const vh = name === "Varnada Lagna" ? 1 : /^V\d+$/.test(name) ? Number(name.slice(1)) : 0;
      v.forEach((s, i) => {
        if (i >= cols.length || cols[i].m) return;
        n++;
        // Varnadas are worked out afresh in each varga from the lagna and hora lagna of that varga.
        const mine = SG[vh ? E.varnadaSign((E.varga(lons.Lagna, cols[i].n, o).sign + vh - 1) % 12, (E.varga(lons.HL, cols[i].n, o).sign + vh - 1) % 12) : E.varga(l, cols[i].n, o).sign];
        if (mine !== s) prob.push(`${name} ${E.formatLon(l)} in D-${cols[i].n}: engine ${mine} program ${s}`);
      });
    }
    r.add("signs in all vargas", prob, n);
    r.add("bhava arudhas in all vargas", probA, na);
    r.add("graha arudhas in all vargas", probG, ng);
  }
  // Divisional longitudes, shown to the minute.
  t = read(`${dir}/b-33265.txt`);
  if (t) {
    const cols = vargaColumns(t.split("\n")[0]);
    const prob: string[] = [];
    let n = 0;
    let mirrorOnly = 0;
    for (const row of rows(t, "Body")) {
      const name = row.slice(0, 23).trim();
      const l = lons[bodyId(name)];
      if (l === undefined || name === "Varnada Lagna" || /^V\d+$/.test(name)) continue;
      const v = row.slice(23).trim().split(/\s+/);
      v.forEach((s, i) => {
        const c = cols[i];
        const m = /^(\d+)([A-Z][a-z])(\d+)$/.exec(s);
        if (!c || !m || c.n === 0) return;
        n++;
        const theirs = SG.indexOf(m[2]) * 30 + Number(m[1]) + Number(m[3]) / 60;
        const mine = c.m ? E.subVarga(l, c.n, c.m, o).lon : E.varga(l, c.n, o).lon;
        // D-m x D-n: where the second chart reckons even signs backward the engine mirrors the longitude inside the sign at both steps, the program at the first only.
        const mirrored = Math.floor(mine / 30) * 30 + 30 - (mine % 30);
        if (c.m && Math.abs(arcsec(mine, theirs)) > 31 + 0.02 * c.n * c.m && Math.abs(arcsec(mirrored, theirs)) <= 31 + 0.02 * c.n * c.m) {
          mirrorOnly++;
          return;
        }
        // The program prints whole minutes; a second of arc in D-1 is n seconds in D-n.
        if (Math.abs(arcsec(mine, theirs)) > 31 + 0.02 * c.n * (c.m ?? 1)) prob.push(`${name} in D-${c.n}${c.m ? "xD-" + c.m : ""}: engine ${E.formatLon(mine)} program ${s}`);
      });
    }
    r.add("divisional longitudes", prob, n, mirrorOnly ? `${mirrorOnly} longitudes of D-m x D-n mirrored inside their sign (the engine mirrors at both steps, the program at the first)` : "");
  }
}
export { ABBR };
