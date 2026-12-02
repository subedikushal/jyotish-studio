/** Helpers for reading the reference program's text tables and for building the engine's chart from a .jhd file. */
import { existsSync, readFileSync } from "node:fs";
import { BirthData, Chart, DEFAULT_OPTIONS, CalcOptions, computeChart, nakshatraOf, norm360, padaOf, signOf, degInSign } from "../../src/engine";

/** Directory that holds the captures (`out/<chart>/...`); set JH_REF to use another one. The captures are not part of the repository. */
export const REF = process.env.JH_REF ?? "tools/refcheck/captures";
export const SG = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"];
export const NAK4 = ["Aswi", "Bhar", "Krit", "Rohi", "Mrig", "Ardr", "Puna", "Push", "Asre", "Magh", "PPha", "UPha", "Hast", "Chit", "Swat", "Visa", "Anu", "Jye", "Mool", "PSha", "USha", "Srav", "Dhan", "Sata", "PBha", "UBha", "Reva"];
export const ABBR: Record<string, string> = { As: "Lagna", Su: "Sun", Mo: "Moon", Ma: "Mars", Me: "Mercury", Ju: "Jupiter", Ve: "Venus", Sa: "Saturn", Ra: "Rahu", Ke: "Ketu", Ur: "Uranus", Ne: "Neptune", Pl: "Pluto" };
export const DASA_ABBR: Record<string, string> = { Sun: "Sun", Moon: "Moon", Mars: "Mars", Merc: "Mercury", Jup: "Jupiter", Ven: "Venus", Sat: "Saturn", Rah: "Rahu", Ket: "Ketu" };
/** Names of bodies in the reference program's tables against the engine's body ids. */
export const BODY: Record<string, string> = { Maandi: "Mandi", Dhooma: "Dhuma", "Indra Chapa": "Indrachapa", "Artha Prahara": "Ardhaprahara", "Yama Ghantaka": "Yamaghantaka", "Sookshma TriSphuta": "SookshmaTrisphuta", "Yoga Sphuta": "YogaSphuta", "Avayoga Sphuta": "AvayogaSphuta", "Bhava Lagna": "BL", "Hora Lagna": "HL", "Ghati Lagna": "GL", "Vighati Lagna": "VL", "Varnada Lagna": "Varnada", "Sree Lagna": "SL", "Pranapada Lagna": "PP", "Indu Lagna": "IL", "Bhrigu Bindu": "BB", Kaala: "Kala", "Prana Sphuta": "PranaSphuta", "Deha Sphuta": "DehaSphuta", "Mrityu Sphuta": "MrityuSphuta", TriSphuta: "Trisphuta", ChatusSphuta: "Chatusphuta", PanchaSphuta: "Panchasphuta", "Tithi Sphuta": "TithiSphuta", "Kshetra Sphuta": "KshetraSphuta", "Beeja Sphuta": "BeejaSphuta", "Yoga Sphuta (Sun-Moon)": "SunMoonSphuta", "Rahu Tithi Sphuta": "RahuTithiSphuta" };
export const bodyId = (name: string): string => BODY[name] ?? name;

const hm = (value: number) => {
  const a = Math.abs(value);
  const h = Math.floor(a + 1e-9);
  return Math.sign(value) * (h + ((a - h) * 100) / 60);
};
export function readJhd(file: string, name: string): BirthData {
  const l = readFileSync(file, "latin1").split(/\r?\n/).map((x) => x.trim());
  const time = hm(Number(l[3]));
  const hour = Math.floor(time + 1e-9);
  const minutes = (time - hour) * 60;
  const minute = Math.floor(minutes + 1e-7);
  return { name, month: Number(l[0]), day: Number(l[1]), year: Number(l[2]), hour, minute, second: Math.round((minutes - minute) * 60 * 1000) / 1000, tz: -hm(Number(l[4])), lon: -hm(Number(l[5])), lat: hm(Number(l[6])), alt: 0, gender: l[14] === "1" ? "male" : l[14] === "2" ? "female" : "unknown", calendar: "gregorian", ...(Number(l[15]) > 0 ? { pressure: Number(l[15]) } : {}), ...(l[16] !== undefined && l[16] !== "" && !Number.isNaN(Number(l[16])) ? { temperature: Number(l[16]) } : {}) };
}
export const read = (path: string): string | null => (existsSync(path) ? readFileSync(path, "utf8") : null);
/** "7 Ta 47' 06.60\"" to degrees of the zodiac. */
export function lon(text: string): number {
  const m = /(\d+)\s*([A-Z][a-z])\s*(\d+)'\s*([\d.]+)"/.exec(text);
  if (!m) return NaN;
  return SG.indexOf(m[2]) * 30 + Number(m[1]) + Number(m[3]) / 60 + Number(m[4]) / 3600;
}
export const arcsec = (a: number, b: number): number => (((a - b + 540) % 360) - 180) * 3600;
/** Rows of a table: the lines after the header and its blank line, until the next blank line. */
export function rows(text: string, header: RegExp | string): string[] {
  const l = text.split("\n");
  const i = l.findIndex((x) => (typeof header === "string" ? x.startsWith(header) : header.test(x)));
  if (i < 0) return [];
  const out: string[] = [];
  for (let k = i + 2; k < l.length && l[k].trim() !== ""; k++) out.push(l[k]);
  return out;
}
/** Column start offsets of a padded table, found from the positions that begin a field in every row. */
export function cells(row: string): string[] {
  return row.trim().split(/\s{2,}/);
}
/** Engine chart with the longitudes of the listed bodies replaced by the reference program's, so that rules can be compared without the few arcseconds between the two ephemerides. */
export function pinned(chart: Chart, lons: Record<string, number>): Chart {
  const bodies = { ...chart.bodies };
  for (const [id, l] of Object.entries(lons)) {
    const b = bodies[id];
    if (!b) continue;
    const v = norm360(l);
    bodies[id] = { ...b, lon: v, sign: signOf(v), deg: degInSign(v), nakshatra: nakshatraOf(v), pada: padaOf(v) };
  }
  // House cusps move with the lagna (they are equal houses from it unless another system was chosen).
  const shift = lons.Lagna !== undefined && chart.opts.houseSystem !== "rasi" && chart.opts.houseSystem !== "nakshatraPada" ? lons.Lagna - chart.bodies.Lagna.lon : 0;
  // The panchanga values that follow from the Sun and the Moon.
  const sun = bodies.Sun.lon;
  const moon = bodies.Moon.lon;
  const elong = norm360(moon - sun);
  const panchanga = lons.Sun !== undefined && lons.Moon !== undefined ? { ...chart.panchanga, tithi: Math.floor(elong / 12), tithiElapsed: (elong % 12) / 12, nakshatra: nakshatraOf(moon), nakshatraElapsed: (moon % (360 / 27)) / (360 / 27), yoga: Math.floor(norm360(sun + moon) / (360 / 27)), karana: Math.floor(elong / 6) } : chart.panchanga;
  return { ...chart, bodies, panchanga, cusps: chart.cusps.map((c) => norm360(c + shift)) };
}
export function chartOf(file: string, name: string, opts: CalcOptions = DEFAULT_OPTIONS): Chart {
  return computeChart(readJhd(file, name), opts);
}
export class Report {
  lines: string[] = [];
  ok = 0;
  bad = 0;
  constructor(public chart: string) {}
  /** Differences that are meant: places where the engine follows the classical rule instead of a slip in the program. `purpose` gives a pattern and the reason. */
  add(table: string, problems: string[], compared: number | string, note = "", purpose: [RegExp, string][] = []): void {
    const meant: string[] = [];
    const real: string[] = [];
    let last: "meant" | "real" = "real";
    for (const p of problems) {
      // Continuation lines (indented) follow the line before them.
      if (/^\s{4,}/.test(p)) {
        (last === "meant" ? meant : real).push(p);
        continue;
      }
      const why = purpose.find(([re]) => re.test(p));
      if (why) {
        meant.push(`${p}   [on purpose: ${why[1]}]`);
        last = "meant";
      } else {
        real.push(p);
        last = "real";
      }
    }
    if (real.length === 0) this.ok++;
    else this.bad++;
    this.lines.push(`${this.chart.padEnd(12)} ${table.padEnd(34)} ${real.length === 0 ? (meant.length ? "same but for what is meant" : "same") : "DIFF"}  ${String(compared).padStart(5)} compared${note ? "  " + note : ""}`);
    for (const p of real.slice(0, 14)) this.lines.push(`    ${p}`);
    if (real.length > 14) this.lines.push(`    ... ${real.length - 14} more`);
    for (const p of meant.slice(0, 4)) this.lines.push(`    ${p}`);
    if (meant.length > 4) this.lines.push(`    ... ${meant.length - 4} more of the same kind`);
  }
  note(table: string, text: string): void {
    this.lines.push(`${this.chart.padEnd(12)} ${table.padEnd(34)} ${text}`);
  }
}
