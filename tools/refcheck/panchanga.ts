import * as E from "../../src/engine";
import { Report, read } from "./lib";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "19:35" or "0:52*" (the star marks the next civil day) to minutes from local midnight. */
const minutes = (s: string): number => {
  const m = /(\d+):(\d+)(\*)?/.exec(s)!;
  return Number(m[1]) * 60 + Number(m[2]) + (m[3] ? 1440 : 0);
};

/** Monthly panchanga (file pan.txt): for each day the weekday, the ends of tithi, nakshatra, yoga and karanas, Rahu kala, Gulika kala, Yamaganda, sunrise, sunset, moonrise and moonset. */
export function panchanga(r: Report, dir: string, natal: E.Chart): void {
  const t = read(`${dir}/pan.txt`);
  if (!t) return;
  const tz = natal.birth.tz;
  const place = E.placeOf(natal.birth);
  const prob: string[] = [];
  let n = 0;
  const worst: Record<string, number> = {};
  for (const block of t.split(/\n\s*\n/)) {
    const head = /^\s*(\w+) (\d+), (-?\d+):/m.exec(block);
    if (!head) continue;
    const [y, mo, d] = [Number(head[3]), MONTHS.indexOf(head[1]) + 1, Number(head[2])];
    const p = E.dayPanchanga(y, mo, d, place, tz, natal.opts);
    const midnight = E.julianDay(y, mo, d, 0) - tz / 24;
    const at = (jd: number | null) => (jd === null ? NaN : (jd - midnight) * 1440);
    const day = `${head[1]} ${d}`;
    const check = (what: string, mine: number, theirs: number, tol: number) => {
      n++;
      const diff = Math.abs(mine - theirs);
      worst[what] = Math.max(worst[what] ?? 0, Number.isNaN(diff) ? 9999 : diff);
      if (!(diff <= tol)) prob.push(`${day} ${what}: engine ${Number.isNaN(mine) ? "none" : `${Math.floor(mine / 60)}:${String(Math.floor(mine % 60)).padStart(2, "0")}`}, program ${Math.floor(theirs / 60)}:${String(theirs % 60).padStart(2, "0")}`);
    };
    const weekday = /^\s*(\w+day),/m.exec(block.split("\n").slice(1).join("\n"))?.[1];
    if (weekday) {
      n++;
      if (weekday !== E.WEEKDAYS[p.weekday]) prob.push(`${day} weekday: engine ${E.WEEKDAYS[p.weekday]}, program ${weekday}`);
    }
    // Ends of the running elements, in the order they are printed.
    const ends = (re: RegExp) => [...block.matchAll(re)].map((m) => minutes(m[1]));
    const lines = block.split("\n");
    const tithiEnds = ends(new RegExp(`${weekday}, (?:[^,]*?till (\\d+:\\d+\\*?))`, "g"));
    const until = at(p.nextSunrise);
    const mineEnds = (list: E.Running[]) => list.map((x) => at(x.end)).filter((x) => !Number.isNaN(x) && x < until + 0.5);
    const pair = (what: string, theirs: number[], mine: number[]) => theirs.forEach((x, i) => check(`${what} ends`, mine[i] ?? NaN, x, 2.1));
    pair("tithi", [...(lines[1] ?? "").matchAll(/till (\d+:\d+\*?)/g)].map((m) => minutes(m[1])), mineEnds(p.tithis));
    const l2 = lines[2] ?? "";
    pair("nakshatra", [...l2.split(/,\s*(?=\w+ yoga)/)[0].matchAll(/till (\d+:\d+\*?)/g)].map((m) => minutes(m[1])), mineEnds(p.nakshatras));
    pair("yoga", [...l2.matchAll(/yoga till (\d+:\d+\*?)/g)].map((m) => minutes(m[1])), mineEnds(p.yogas));
    pair("karana", [...block.matchAll(/karana till (\d+:\d+\*?)/g)].map((m) => minutes(m[1])), mineEnds(p.karanas));
    for (const [label, span] of [["RahuK", p.rahuKala], ["GulikaK", p.gulikaKala], ["YamaG", p.yamaganda]] as const) {
      const m = new RegExp(`${label}: (\\d+:\\d+\\*?) - (\\d+:\\d+\\*?)`).exec(block);
      if (!m || !span) continue;
      check(`${label} starts`, at(span[0]), minutes(m[1]), 1.6);
      check(`${label} ends`, at(span[1]), minutes(m[2]), 1.6);
    }
    for (const [label, jd, tol] of [["Sunrise", p.sunrise, 1.1], ["Sunset", p.sunset, 1.1], ["Moonrise", p.moonrise, 4], ["Moonset", p.moonset, 4]] as const) {
      const m = new RegExp(`${label} at (\\d+:\\d+\\*?)`).exec(block);
      if (!m) continue;
      let mine = at(jd);
      // The engine reports the Moon's events of the civil day; the program those of the Vedic day (a star marks the next morning).
      if (label.startsWith("Moon") && m[1].endsWith("*") && mine < 720) mine += NaN;
      if (Number.isNaN(mine)) continue;
      check(label.toLowerCase(), mine, minutes(m[1]), tol);
    }
    void tithiEnds;
  }
  r.add("monthly panchanga", prob, n, Object.entries(worst).map(([k, v]) => `${k} ${v.toFixed(1)} min`).join(", "), [[/moonrise|moonset/, "the engine's moonrise and moonset equal Swiss Ephemeris'; the program's are 4 to 19 minutes off, by the Moon's latitude"]]);
}

const SIGN_NAMES = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const star4 = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "").replace(/aa/g, "a").replace(/oo/g, "u").replace(/th/g, "t").replace(/sh/g, "s").slice(0, 4);
/** Monthly ephemeris (eph.txt: longitudes at 5:30 a.m. each day, sunrise and sunset) and planetary movements (mov.txt: entries into signs and nakshatras). */
export function monthTables(r: Report, dir: string, natal: E.Chart): void {
  const tz = natal.birth.tz;
  const o = natal.opts;
  const place = E.placeOf(natal.birth);
  let t = read(`${dir}/eph.txt`);
  const head = t ? /for (\w+), (-?\d+)/.exec(t) : null;
  if (t && head) {
    const [y, mo] = [Number(head[2]), MONTHS.indexOf(head[1]) + 1];
    const prob: string[] = [];
    let n = 0;
    let worst = 0;
    const G: E.Graha[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu"];
    for (const line of t.split("\n")) {
      const c = line.split("\t").map((x) => x.trim());
      if (!/^\d+$/.test(c[0] ?? "")) continue;
      const jd = E.julianDay(y, mo, Number(c[0]), 5.5 - tz);
      G.forEach((g, i) => {
        const m = /^(\d+):(\d+):(\d+)$/.exec(c[5 + i] ?? "");
        if (!m) return;
        n++;
        const theirs = Number(m[1]) + Number(m[2]) / 60 + Number(m[3]) / 3600;
        const d = Math.abs((((E.grahaLongitude(g, jd, o) - theirs + 540) % 360) - 180) * 3600);
        worst = Math.max(worst, d);
        if (d > 12) prob.push(`day ${c[0]} ${g}: engine ${E.formatLon(E.grahaLongitude(g, jd, o))}, program ${c[5 + i]} (${d.toFixed(0)}")`);
      });
      // At 5:30 a.m. the Vedic day of the day before is still running; the row shows its sunrise and sunset.
      const before = E.fromJulianDay(E.julianDay(y, mo, Number(c[0]), 12) - 1);
      const p = E.dayPanchanga(before.year, before.month, before.day, place, tz, o);
      const clock = (x: number | null) => (x === null ? NaN : ((((x + 0.5 + tz / 24) % 1) + 1) % 1) * 86400);
      const secs = (s: string) => s.split(":").reduce((a, b) => a * 60 + Number(b), 0);
      for (const [label, mine, theirs] of [["sunrise", clock(p.sunrise), secs(c[2])], ["sunset", clock(p.sunset), secs(c[3])]] as const) {
        n++;
        if (!(Math.abs(mine - theirs) <= 1.6)) prob.push(`day ${c[0]} ${label}: engine ${(mine / 3600).toFixed(4)} h, program ${label === "sunrise" ? c[2] : c[3]}`);
      }
    }
    r.add("monthly ephemeris", prob, n, `largest longitude difference ${worst.toFixed(1)}"`);
  }
  t = read(`${dir}/mov.txt`);
  const head2 = t ? /for (\w+), (-?\d+)/.exec(t) : null;
  if (t && head2) {
    const [y, mo] = [Number(head2[2]), MONTHS.indexOf(head2[1]) + 1];
    const mine = E.monthMovements(y, mo, tz, o, place);
    const prob: string[] = [];
    let n = 0;
    let section = "";
    const seen = { sign: 0, nakshatra: 0 };
    for (const line of t.split("\n")) {
      if (line.startsWith("Entry of planets into signs")) section = "sign";
      else if (line.startsWith("Entry of planets in nakshatras")) section = "nakshatra";
      else if (/^[A-Z][A-Za-z ]+[a-z]$/.test(line.trim())) section = "";
      const c = line.split("\t").map((x) => x.trim());
      if ((section !== "sign" && section !== "nakshatra") || c[1] !== "enters" || !E.GRAHAS.includes(c[0] as E.Graha)) continue;
      n++;
      seen[section]++;
      const [h, mi, s] = c[4].split(":").map(Number);
      const jd = E.julianDay(y, mo, Number(c[3]), h + mi / 60 + s / 3600 - tz);
      const g = c[0] as E.Graha;
      // The engine's own entry of the same kind nearest to the program's moment, and how far the planet is from the boundary then.
      const kind = section === "sign" ? SIGN_NAMES.indexOf(c[2]) * 30 : E.NAKSHATRAS.findIndex((x) => star4(x) === star4(c[2]) || (star4(c[2]) === "asre" && star4(x) === "asle")) * E.NAK_SPAN;
      const off = Math.abs((((E.grahaLongitude(g, jd, o) - kind + 540) % 360) - 180) * 3600);
      const match = mine.filter((x) => x.graha === g && x.what.startsWith("enters") && (section === "sign") === SIGN_NAMES.some((sn) => x.what.endsWith(sn))).sort((a, b) => Math.abs(a.jd - jd) - Math.abs(b.jd - jd))[0];
      if (kind < 0) prob.push(`${line.trim()}: name not recognised`);
      else if (off > 12) prob.push(`${g} enters ${c[2]} on the ${c[3]} at ${c[4]}: the engine has it ${off.toFixed(0)}" from the boundary then`);
      else if (!match || Math.abs(match.jd - jd) > 0.5) prob.push(`${g} enters ${c[2]} on the ${c[3]}: not in the engine's list of the month`);
    }
    // The program's lists leave out the Moon and give the nodes one line.
    const counted = mine.filter((x) => x.graha !== "Moon" && x.graha !== "Ketu");
    const mineCount = { sign: counted.filter((x) => SIGN_NAMES.some((sn) => x.what.endsWith(sn))).length, nakshatra: counted.filter((x) => !SIGN_NAMES.some((sn) => x.what.endsWith(sn))).length };
    if (mineCount.sign !== seen.sign || mineCount.nakshatra !== seen.nakshatra) prob.push(`entries in the month: engine ${mineCount.sign} into signs and ${mineCount.nakshatra} into nakshatras (Moon and Ketu left out), program ${seen.sign} and ${seen.nakshatra}`);
    r.add("monthly movements (ingresses)", prob, n);
  }
}
