import { readdirSync } from "node:fs";
import * as E from "../../src/engine";
import { DASA_ABBR, Report, SG, arcsec, bodyId, lon, pinned, read, rows } from "./lib";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const canon = (s: string) => (s === "Asc" ? "Lagna" : (DASA_ABBR[s] ?? s));
/** Dasa blocks of the complete-calculations text: mahadasa lord, then its sub-periods as "lord date" pairs. */
function dasaBlock(text: string, title: RegExp, tz: number): { lord: string; subs: { lord: string; start: number }[] }[] {
  const l = text.split("\n");
  const i = l.findIndex((x) => title.test(x));
  const out: { lord: string; subs: { lord: string; start: number }[] }[] = [];
  if (i < 0) return out;
  for (let k = i + 2; k < l.length && l[k].trim() !== ""; k++) {
    const line = l[k];
    let rest = line;
    if (!/^\s/.test(line)) {
      const m = /^(\S+)\s+/.exec(line)!;
      out.push({ lord: canon(m[1]), subs: [] });
      rest = line.slice(m[0].length);
    }
    for (const m of rest.matchAll(/(\S+) (-?\d+)-(\d+)-(\d+)/g)) out[out.length - 1].subs.push({ lord: canon(m[1]), start: E.julianDay(Number(m[2]), Number(m[3]), Number(m[4]), 12 - tz) });
  }
  return out;
}

/** Tajaka annual charts: the moment of the solar return, the muntha, the three Tajaka strengths, Patyayini and Mudda dasas. */
export function tajaka(r: Report, dir: string, natal: E.Chart): void {
  for (const f of readdirSync(dir).filter((x) => /^taj-\d+\.txt$/.test(x)).sort()) {
    const text = read(`${dir}/${f}`)!;
    const year = Number(f.slice(4, -4));
    const age = year - natal.birth.year;
    const label = `Tajaka ${year}`;
    const dm = /^Date:\s+(\w+) (\d+), (-?\d+)/m.exec(text);
    const tm = /^Time:\s+(\d+):(\d+):(\d+)/m.exec(text);
    if (!dm || !tm) {
      r.note(label, "no annual chart in the capture");
      continue;
    }
    const tz = natal.birth.tz;
    const theirJd = E.julianDay(Number(dm[3]), MONTHS.indexOf(dm[1]) + 1, Number(dm[2]), Number(tm[1]) + Number(tm[2]) / 60 + Number(tm[3]) / 3600 - tz);
    const t = E.tajaka(natal, age);
    const prob: string[] = [];
    let n = 1;
    const seconds = (t.jd - theirJd) * 86400;
    if (Math.abs(seconds) > 150) prob.push(`moment of the return: engine ${seconds.toFixed(0)} s after the program's (${dm[0].replace(/\s+/g, " ")}, ${tm[0].replace(/\s+/g, " ")})`);
    // Longitudes of the annual chart as the program has them.
    const lons: Record<string, number> = {};
    for (const row of rows(text, "Body")) lons[bodyId(row.slice(0, 23).trim().replace(/ - [\w/]+$/, "").replace(/ \(R\)$/, ""))] = lon(row.slice(23));
    const pin = pinned(E.chartAt(theirJd, natal.birth, natal.opts), lons);
    if (lons.Muntha !== undefined) {
      n++;
      const mine = t.muntha * 30 + natal.bodies.Lagna.deg;
      if (E.signOf(lons.Muntha) !== t.muntha) prob.push(`muntha: engine ${SG[t.muntha]}, program ${E.formatLon(lons.Muntha)}`);
      else if (Math.abs(arcsec(mine, lons.Muntha)) > 20) prob.push(`muntha degree: natal lagna degree ${E.formatLon(mine)}, program ${E.formatLon(lons.Muntha)}`);
    }
    n++;
    if (Math.abs(arcsec(lons.Sun, natal.bodies.Sun.lon)) > 6) prob.push(`Sun of the annual chart ${E.formatLon(lons.Sun)} against the natal Sun ${E.formatLon(natal.bodies.Sun.lon)}`);
    // Strengths on the program's longitudes.
    const tj = E.tajakaStrengths(pin);
    for (const [header, what] of [["Planet  Pancha", "pancha"], ["Planet  Dwadasa", "dwadasa"], ["Planet  Harsha", "harsha"]] as const) {
      for (const row of rows(text, header)) {
        const g = row.split(/\s+/)[0];
        const m = tj.find((x) => x.graha === g);
        if (!m) continue;
        n++;
        const v = Number((row.match(/-?\d+\.\d+|-?\d+/) ?? ["NaN"])[0]);
        if (Math.abs(m[what] - v) > (what === "pancha" ? 0.0051 : 0.001)) prob.push(`${what} bala of ${g}: engine ${m[what].toFixed(2)}, program ${v}`);
      }
    }
    // Dasas of the year.
    const pinT: E.Tajaka = { ...t, chart: pin, jd: theirJd, end: theirJd + (t.end - t.jd) };
    for (const [title, name, mine] of [[/^Patyayini Dasa/, "Patyayini", E.patyayiniDasa(pinT)], [/^Mudda\/Vimsottari Dasa/, "Mudda", E.muddaDasa(pinT)]] as const) {
      const theirs = dasaBlock(text, title, tz);
      if (theirs.length === 0) continue;
      // The program's list may close with the first lord again (the start of the next cycle); periods of no length are left out on both sides.
      const kept = mine.filter((p) => p.end - p.start > 1e-6);
      const all = theirs.filter((x) => x.subs.length > 0).slice(0, kept.length);
      const inYear = all.slice(1);
      const m = kept.slice(1);
      const ml = kept.map((p) => canon(p.lord)).join(" ");
      const tl = all.map((x) => x.lord).join(" ");
      n++;
      if (ml !== tl) {
        prob.push(`${name} dasa lords: engine ${ml}; program ${tl}`);
        continue;
      }
      inYear.forEach((x, i) => {
        n++;
        // The program prints dates only.
        const d = m[i].start + tz / 24 + 0.5 - Math.floor(x.subs[0].start + tz / 24 + 0.5);
        if (d < -0.02 || d > 1.02) prob.push(`${name} dasa of ${x.lord}: starts ${E.formatDeg ? (m[i].start - x.subs[0].start).toFixed(2) : ""} days from the program's date`);
      });
      // Sub-periods: lords in order from the period's own lord.
      const sub = (p: E.Period) => E.tajakaSubPeriods(pinT, p, name === "Mudda" ? "mudda" : "patyayini");
      all.forEach((x, i) => {
        const p = kept[i];
        const s = sub(p);
        n++;
        const sl = s.map((q) => canon(q.lord)).join(" ");
        const xl = x.subs.map((q) => q.lord).join(" ");
        if (sl !== xl) prob.push(`${name} sub-periods of ${x.lord}: engine ${sl}; program ${xl}`);
        else
          x.subs.forEach((q, j) => {
            if (i === 0 && j === 0) return;
            const d = s[j].start + tz / 24 + 0.5 - Math.floor(q.start + tz / 24 + 0.5);
            if (d < -0.03 || d > 1.03) prob.push(`${name} ${x.lord}/${q.lord}: ${(s[j].start - q.start).toFixed(2)} days from the program's date`);
          });
      });
    }
    r.add(label, prob, n, `return ${seconds >= 0 ? "+" : ""}${seconds.toFixed(0)} s`);
  }
}
