import * as E from "../../src/engine";
import { ABBR, Report, SG, read } from "./lib";

const key = (s: string) => {
  const k = s.replace(/\(.*$/, "").toLowerCase().replace(/[^a-z]/g, "").replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/th/g, "t").replace(/sh/g, "s").slice(0, 4);
  return { asre: "asle", gari: "gara" }[k] ?? k;
};
const abbrOf = (g: string | null) => Object.keys(ABBR).find((k) => ABBR[k] === g) ?? "?";
const seconds = (s: string): number => {
  const m = /(\d+):(\d+):(\d+)/.exec(s);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : NaN;
};

/** The panchanga panel: tithi, weekday, nakshatra, yoga and karana with the part left, hora and kaala lords, sunrise, sunset, ghatis, ayanamsa and sidereal time, all from the engine's own chart. */
export function keyinfo(r: Report, dir: string, chart: E.Chart): void {
  const t = read(`${dir}/keyinfo.txt`);
  if (!t) return;
  const get = (label: string) => {
    const m = new RegExp(`^${label}:\\s+(.*)$`, "m").exec(t);
    return m ? m[1].trim() : null;
  };
  const p = chart.panchanga;
  const prob: string[] = [];
  let n = 0;
  const left = (s: string | null) => (s ? parseFloat(/\(([\d.]+)% left\)/.exec(s)?.[1] ?? "NaN") : NaN);
  const check = (label: string, name: string, lord: string | null, elapsed: number, tol = 0.03) => {
    const s = get(label);
    if (!s) return;
    n++;
    const theirs = left(s);
    const mine = (1 - elapsed) * 100;
    // Near a boundary the two can fall on either side of it.
    const d = Math.min(Math.abs(mine - theirs), 100 - Math.abs(mine - theirs));
    if (d > tol) prob.push(`${label}: engine ${name} ${mine.toFixed(2)}% left, program ${s}`);
    else if (Math.abs(mine - theirs) < 50 && key(label === "Tithi" ? s.replace(/^(Sukla|Krishna)\s+/, "") : s) !== key(label === "Tithi" ? name.replace(/^(Sukla|Krishna)\s+/, "") : name)) prob.push(`${label}: engine ${name}, program ${s}`);
    else if (lord && Math.abs(mine - theirs) < 50 && !s.includes(`(${lord})`)) prob.push(`${label} lord: engine ${lord}, program ${s}`);
  };
  check("Tithi", E.tithiName(p.tithi), null, p.tithiElapsed);
  check("Nakshatra", E.NAKSHATRAS[p.nakshatra], abbrOf(E.nakshatraLord(p.nakshatra)), p.nakshatraElapsed);
  const yogaElapsed = (E.norm360(chart.bodies.Sun.lon + chart.bodies.Moon.lon) % E.NAK_SPAN) / E.NAK_SPAN;
  check("Yoga", E.YOGAS[p.yoga], null, yogaElapsed);
  const elong = E.norm360(chart.bodies.Moon.lon - chart.bodies.Sun.lon);
  check("Karana", E.karanaName(p.karana), null, (elong % 6) / 6, 0.06);
  let s = get("Vedic Weekday");
  if (s) {
    n++;
    if (!s.startsWith(E.WEEKDAYS[p.weekday])) prob.push(`weekday: engine ${E.WEEKDAYS[p.weekday]}, program ${s}`);
  }
  s = get("Hora Lord");
  if (s) {
    n++;
    const mine = `${p.horaLord} (5 min sign: ${p.horaSign === null ? "?" : SG[p.horaSign]})`;
    if (mine !== s) prob.push(`hora lord: engine ${mine}, program ${s}`);
  }
  s = get("Mahakala Hora");
  if (s) {
    n++;
    const mine = `${p.mahakalaHora} (5 min sign: ${p.mahakalaHoraSign === null ? "?" : SG[p.mahakalaHoraSign]})`;
    if (mine !== s) prob.push(`Mahakala hora: engine ${mine}, program ${s}`);
  }
  s = get("Kaala Lord");
  if (s) {
    n += 2;
    const m = /^(\w+) \(Mahakala: (\w+)\)/.exec(s);
    if (m && m[1] !== p.kaalaLord) prob.push(`kaala lord: engine ${p.kaalaLord}, program ${m[1]}`);
    if (m && m[2] !== p.mahakalaKaalaLord) prob.push(`Mahakala kaala lord: engine ${p.mahakalaKaalaLord}, program ${m[2]}`);
  }
  const clock = (jd: number | null) => (jd === null ? NaN : ((((jd + 0.5 + chart.birth.tz / 24) % 1) + 1) % 1) * 86400);
  for (const [label, jd] of [["Sunrise", p.sunrise], ["Sunset", p.sunset]] as const) {
    s = get(label);
    if (!s) continue;
    n++;
    const d = Math.abs(clock(jd) - seconds(s));
    if (Math.min(d, 86400 - d) > 1.6) prob.push(`${label.toLowerCase()}: engine ${E.timeOf ? (clock(jd) / 3600).toFixed(4) : ""} h, program ${s}`);
  }
  s = get("Janma Ghatis");
  if (s && p.sunrise !== null) {
    n++;
    const mine = (chart.jd - p.sunrise) * 60;
    if (Math.abs(mine - parseFloat(s)) > 0.0012) prob.push(`ghatis from sunrise: engine ${mine.toFixed(4)}, program ${s}`);
  }
  s = get("Ayanamsa");
  if (s) {
    n++;
    const m = /(\d+)-(\d+)-([\d.]+)/.exec(s)!;
    const theirs = Number(m[1]) + Number(m[2]) / 60 + Number(m[3]) / 3600;
    // Ayanamsas defined by an epoch far in the past go through the precession model, where the two libraries differ by a few tenths of an arcsecond.
    const tol = ["aldebaran15Tau", "galacticCentre", "hipparchos", "sassanian", "rohiniPaksha"].includes(chart.opts.ayanamsa) ? 0.5 : 0.06;
    if (Math.abs(chart.ayanamsaMean - theirs) * 3600 > tol) prob.push(`ayanamsa: engine ${E.formatDeg ? chart.ayanamsaMean.toFixed(6) : ""}, program ${s} (${((chart.ayanamsaMean - theirs) * 3600).toFixed(2)}")`);
  }
  s = get("Sidereal Time");
  if (s) {
    n++;
    const mine = (E.armc(chart.jd, chart.birth.lon) / 15) * 3600;
    const d = Math.abs(mine - seconds(s));
    if (Math.min(d, 86400 - d) > 1.5) prob.push(`sidereal time: engine ${(mine / 3600).toFixed(4)} h, program ${s}`);
  }
  s = get("Lunar Yr-Mo");
  if (s) {
    n++;
    const local = E.fromJulianDay(chart.jd + chart.birth.tz / 24);
    const dp = E.dayPanchanga(local.year, local.month, local.day, E.placeOf(chart.birth), chart.birth.tz, chart.opts);
    const theirs = s.split(" - ")[1] ?? "";
    const mine = `${dp.adhika ? "Adhika " : ""}${dp.lunarMonth}`;
    if (key(theirs.replace(/^(Adhika|Nija)\s+/, "")) !== key(dp.lunarMonth) || theirs.startsWith("Adhika") !== dp.adhika) prob.push(`lunar month: engine ${mine}, program ${theirs}`);
  }
  r.add("panchanga panel", prob, n, "", [
    [/Mahakala kaala lord/, "the Mahakala frame has its own day and night; the program decides the half by sunrise and sunset"],
    ...(chart.opts.ayanamsa === "chandraHari" ? ([[/^ayanamsa:/, "the engine quotes the mean value for every ayanamsa; for Chandra Hari, which the program works out itself, it shows the value with nutation"]] as [RegExp, string][]) : []),
  ]);
}
