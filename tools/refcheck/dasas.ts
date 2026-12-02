import { readdirSync } from "node:fs";
import * as E from "../../src/engine";
import { ABBR, DASA_ABBR, NAK4, Report, SG, read } from "./lib";

const ID: Record<string, string> = { navamsa: "navamsaDasa" };
interface Row {
  lord: string;
  start: number;
  end: number;
}
interface Block {
  /** Lords of the enclosing periods (empty for the list of mahadasas). */
  path: string[];
  rows: Row[];
}
const STAR_ABBR = Object.fromEntries(E.NAKSHATRAS.map((n, i) => [n, NAK4[i]]));
/** One spelling for a period lord, whichever side it comes from. */
function canon(s: string): string {
  let x = s.trim().replace(/\s*\([^)]*\)\s*$/, (m) => (/^\s*\((Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu)\)/.test(m) ? m : ""));
  const inParens = /\((Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu)\)/.exec(x);
  if (inParens) return inParens[1];
  x = x.replace(/^(AK|AmK|BK|MK|PiK|PK|GK|DK|MK\/PK)\s+/, "");
  if (x.includes(":")) x = x.split(":")[0];
  if (x === "Asc") return "Lagna";
  return DASA_ABBR[x] ?? ABBR[x] ?? STAR_ABBR[x] ?? x;
}
function parse(text: string, tz: number): Block[] {
  const blocks: Block[] = [];
  let cur: Block | null = null;
  const date = (s: string): number => {
    const m = /(-?\d+)-(\d+)-(\d+) \((\d+):(\d+):(\d+)\)/.exec(s)!;
    return E.julianDay(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]) + Number(m[5]) / 60 + Number(m[6]) / 3600 - tz);
  };
  let path: string[] = [];
  for (const line of text.split("\n")) {
    if (/Maha Dasas:/.test(line)) {
      cur = { path: [], rows: [] };
      blocks.push(cur);
      path = [];
      continue;
    }
    const head = /^\s+(.+?) (MD|AD|PD): /.exec(line);
    if (head) {
      const level = head[2] === "MD" ? 0 : head[2] === "AD" ? 1 : 2;
      path = [...path.slice(0, level), canon(head[1])];
      continue;
    }
    if (/dasas in this/.test(line)) {
      cur = { path: [...path], rows: [] };
      blocks.push(cur);
      continue;
    }
    const m = /^\s+(.+?): (-?\d+-\d+-\d+ \(\d+:\d+:\d+\)) - (-?\d+-\d+-\d+ \(\d+:\d+:\d+\))/.exec(line);
    if (m && cur) cur.rows.push({ lord: canon(m[1]), start: date(m[2]), end: date(m[3]) });
  }
  return blocks;
}

export function dasas(r: Report, dir: string, chart: E.Chart, pin: E.Chart, o: E.DasaOptions = E.DEFAULT_DASA_OPTIONS): void {
  if (!(o.year in E.YEAR_TYPE_NAMES)) {
    r.note("dasas", `year definition "${o.year}" is not in the engine (and not in the program's menu)`);
    return;
  }
  const files = readdirSync(dir).filter((f) => /^d-.*\.txt$/.test(f)).sort();
  let worstAll = 0;
  for (const f of files) {
    const name = f.slice(2, -4);
    const sys = E.DASA_SYSTEMS.find((d) => d.id === (ID[name] ?? name));
    const text = read(`${dir}/${f}`)!;
    if (!sys) {
      r.note(`dasa ${name}`, "not in the engine");
      continue;
    }
    const blocks = parse(text, chart.birth.tz);
    if (blocks.length === 0 || blocks[0].rows.length === 0) {
      r.note(`dasa ${name}`, "nothing captured");
      continue;
    }
    const prob: string[] = [];
    let n = 0;
    let worst = 0;
    const fmtD = (jd: number) => {
      const c = E.fromJulianDay(jd + chart.birth.tz / 24);
      return `${c.year}-${String(c.month).padStart(2, "0")}-${String(c.day).padStart(2, "0")}`;
    };
    // The program lists periods of no length; the engine leaves them out.
    const real = (rows: Row[]) => rows.filter((x) => x.end - x.start > 1e-4);
    const cmp = (label: string, mine: E.Period[], theirs: Row[]) => {
      const t = real(theirs);
      const m = mine.filter((x) => x.end - x.start > 1e-4);
      const k = Math.min(t.length, m.length);
      const ml = m.slice(0, k).map((x) => canon(x.lord)).join(" ");
      const tl = t.slice(0, k).map((x) => x.lord).join(" ");
      if (k === 0 && t.length > 0) prob.push(`${label}: engine has no periods, program ${t.length}`);
      if (ml !== tl) {
        prob.push(`${label}: lords differ`, `      engine  ${ml}`, `      program ${tl}`);
        return false;
      }
      for (let i = 0; i < k; i++) {
        n++;
        const d = Math.abs(m[i].start - t[i].start);
        worst = Math.max(worst, d);
        if (d > 2.5) prob.push(`${label} ${t[i].lord}: starts ${fmtD(m[i].start)} in the engine, ${fmtD(t[i].start)} in the program (${d.toFixed(1)} days)`);
      }
      return true;
    };
    const md = sys.periods(pin, o);
    const top = blocks[0];
    if (cmp("mahadasas", md, top.rows)) {
      const mdReal = md.filter((x) => x.end - x.start > 1e-4);
      const topReal = real(top.rows);
      for (const b of blocks.slice(1)) {
        if (b.path.length === 1) {
          // Antardasas: find the mahadasa by its place in the program's list (lords repeat).
          const first = b.rows[0];
          const idx = topReal.findIndex((x) => x.lord === b.path[0] && first && Math.abs(x.start - first.start) < 0.01);
          if (idx < 0 || !mdReal[idx]) continue;
          cmp(`antardasas of ${b.path[0]} (${fmtD(topReal[idx].start)})`, sys.sub(pin, mdReal[idx], o), b.rows);
        } else if (b.path.length === 2) {
          if (real(b.rows).length === 0) continue;
          const idx = topReal.findIndex((x) => x.lord === b.path[0]);
          if (idx < 0 || !mdReal[idx]) continue;
          const ads = sys.sub(pin, mdReal[idx], o).filter((x) => x.end - x.start > 1e-4);
          const first = b.rows[0];
          const ad = ads.find((x) => canon(x.lord) === b.path[1] && first && Math.abs(x.start - first.start) < 3);
          if (ad) cmp(`pratyantardasas of ${b.path.join("/")}`, sys.sub(pin, ad, o), b.rows);
          else prob.push(`pratyantardasas of ${b.path.join("/")}: antardasa not found in the engine`);
        }
      }
    }
    worstAll = Math.max(worstAll, worst);
    const purpose: [RegExp, string][] = [];
    if (name === "buddhiGati") purpose.push([/antardasas of .*lords differ/, "sub-periods start from the period's own place; the program starts a planet listed twice from its second place"]);
    if (name === "kalachakra" && (o.kalachakraMethod === "santhanam" || o.kalachakraMethod === "continuous") && !E.kalachakraSummary(pin, o).savya) purpose.push([/mahadasas: lords differ|starts .* in the engine|antardasa not found/, "the part of the quarter covered is applied to the quarter's own cycle of years (the paramayush the program itself prints); for apasavya stars the program sums the wrong rows of its table"]);
    if (name === "rasiBhuktaVimsottari") purpose.push([/pratyantardasas of .*engine has no periods/, "the engine stops at the antardasa; below it the program reuses planet tables with sign numbers"]);
    if (name === "tara" && pin.bodies.Moon.sign === pin.bodies.Lagna.sign) purpose.push([/starts .* in the engine|antardasa not found/, "the balance is taken from the Moon's star; the program takes the lagna's star when the Moon is in the lagna sign"]);
    if (name === "sudasa" && (real(top.rows)[4]?.lord === "Pi" || top.rows[0]?.lord === "Pi")) purpose.push([/mahadasas: lords differ/, "each later group starts from the strongest of its four signs; when the group before starts with Pisces the program compares a thirteenth sign instead of Aries"]);
    r.add(`dasa ${name}`, prob, n, `largest date difference ${worst.toFixed(2)} days`, purpose);
  }
  void SG;
  void worstAll;
}
