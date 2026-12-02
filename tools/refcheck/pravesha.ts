import { readdirSync } from "node:fs";
import * as E from "../../src/engine";
import { Report, read } from "./lib";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const KIND: E.PraveshaKind[] = ["tithi", "nakshatra", "yoga"];

/** Tithi, Nakshatra and Yoga Pravesha charts: the moment of the return in the year asked for. */
export function pravesha(r: Report, dir: string, natal: E.Chart): void {
  for (const f of readdirSync(dir).filter((x) => /^tp[012]-\d+\.txt$/.test(x)).sort()) {
    const text = read(`${dir}/${f}`)!;
    const kind = KIND[Number(f[2])];
    const year = Number(f.slice(4, -4));
    const label = `${kind} pravesha ${year}`;
    const dm = /^Date:\s+(\w+) (\d+), (-?\d+)/m.exec(text);
    const tm = /^Time:\s+(\d+):(\d+):(\d+)/m.exec(text);
    if (!dm || !tm) {
      r.note(label, "no chart in the capture");
      continue;
    }
    const theirJd = E.julianDay(Number(dm[3]), MONTHS.indexOf(dm[1]) + 1, Number(dm[2]), Number(tm[1]) + Number(tm[2]) / 60 + Number(tm[3]) / 3600 - natal.birth.tz);
    const p = E.pravesha(natal, year - natal.birth.year, kind);
    const prob: string[] = [];
    if (!p) prob.push("the engine finds no return");
    else {
      const seconds = (p.jd - theirJd) * 86400;
      // A few arcseconds of the Moon are some tens of seconds of time.
      if (Math.abs(seconds) > 90) prob.push(`return: engine ${(seconds / 86400).toFixed(3)} days after the program's (${dm[0].replace(/\s+/g, " ")}, ${tm[0].replace(/\s+/g, " ")})`);
      r.add(label, prob, 1, `return ${seconds >= 0 ? "+" : ""}${Math.abs(seconds) < 1000 ? seconds.toFixed(0) + " s" : (seconds / 86400).toFixed(2) + " days"}`);
      continue;
    }
    r.add(label, prob, 1);
  }
}
