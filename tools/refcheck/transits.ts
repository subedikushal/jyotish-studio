import { readdirSync } from "node:fs";
import * as E from "../../src/engine";
import { ABBR, Report, read, rows } from "./lib";

const norm = (s: string) => s.toLowerCase().replace(/aa/g, "a");
/** Transit tables for a moment (file name tr-Y-M-D-H-MI-kind, clock time in a zone 5:30 east): tara, murthi, house from the Moon and whether it is good, vedha, ashtakavarga points, houses. */
export function transits(r: Report, dir: string, natal: E.Chart): void {
  const stamps = [...new Set(readdirSync(dir).map((f) => /^tr-(\d+-\d+-\d+-\d+-\d+)-std\.txt$/.exec(f)?.[1]).filter((x): x is string => !!x))].sort();
  for (const w of stamps) {
    const [y, mo, d, h, mi] = w.split("-").map(Number);
    const jd = E.julianDay(y, mo, d, h + mi / 60 - 5.5);
    const table = E.transitTable(natal, jd, E.placeOf(natal.birth));
    const row = (g: string) => table.find((x) => x.graha === g)!;
    const prob: string[] = [];
    let n = 0;
    let t = read(`${dir}/tr-${w}-std.txt`);
    if (t) {
      for (const line of rows(t, "Planet")) {
        const c = line.trim().split(/\s{2,}|(?<=\))\s|(?<=-)\s(?=\S)|(?<=[a-z])\s(?=\d)/).filter((x) => x !== "");
        const g = line.split(/\s+/)[0];
        if (!E.GRAHAS.includes(g as E.Graha)) continue;
        const m = row(g);
        n++;
        const tara = /^\S+\s+((?:Parama )?\w+) \(/.exec(line)?.[1] ?? "";
        if (norm(tara) !== norm(E.TARA_NAMES[m.tara])) prob.push(`${g} tara: engine ${E.TARA_NAMES[m.tara]}, program ${tara}`);
        const house = /(\d+)(?:st|nd|rd|th)( \(Good\))?/.exec(line);
        if (house) {
          if (Number(house[1]) !== m.houseFromMoon) prob.push(`${g} house from the Moon: engine ${m.houseFromMoon}, program ${house[1]}`);
          else if (!!house[2] !== m.favourable) prob.push(`${g} in the ${house[1]}: engine ${m.favourable ? "good" : "not good"}, program ${house[2] ? "good" : "not good"}`);
        }
        const murthi = /\) +(\w+) - \w+|\) +(-) /.exec(line);
        const theirs = murthi?.[1] ?? "-";
        if (g !== "Moon" && norm(theirs) !== norm(m.murthi.split(" ")[0])) prob.push(`${g} murthi: engine ${m.murthi}, program ${theirs}`);
        // Two columns, each "-" or a list of planets; a full-width list is followed by a single space.
        const tail = /^((?:\w+, )*\w+|-)\s+((?:\w+, )*\w+|-)$/.exec(line.slice(line.search(/\d+(?:st|nd|rd|th)/)).replace(/^\S+( \(Good\))?/, "").trim());
        const under = tail?.[1] ?? "-";
        const mine = m.vedhaBy.join(", ") || "-";
        if (mine !== under) prob.push(`${g} under vedha from: engine ${mine}, program ${under}`);
        void c;
      }
    }
    t = read(`${dir}/tr-${w}-av.txt`);
    if (t) {
      for (const line of rows(t, "Planet")) {
        const c = line.trim().split(/\s+/);
        const m = table.find((x) => x.graha === c[0]);
        if (!m || m.bindus === null) continue;
        n++;
        if (Number(c[1]) !== m.bindus) prob.push(`${c[0]} own ashtakavarga points in the transit sign: engine ${m.bindus}, program ${c[1]}`);
        if (Number(c[2]) !== m.sav) prob.push(`${c[0]} sarvashtakavarga points: engine ${m.sav}, program ${c[2]}`);
      }
    }
    t = read(`${dir}/tr-${w}-houses.txt`);
    if (t) {
      for (const line of rows(t, "Planet")) {
        const c = line.trim().split(/\s+/);
        const m = table.find((x) => x.graha === c[0]);
        if (!m) continue;
        n++;
        if (parseInt(c[1], 10) !== m.houseFromMoon || parseInt(c[2], 10) !== m.houseFromLagna) prob.push(`${c[0]} houses from Moon and lagna: engine ${m.houseFromMoon}, ${m.houseFromLagna}; program ${c[1]}, ${c[2]}`);
      }
    }
    r.add(`transits ${w}`, prob, n);
  }
  void ABBR;
}
