/** Application state: saved charts, calculation options, display preferences; persisted in localStorage. */
import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { BirthData, CalcOptions, Chart, DEFAULT_DASA_OPTIONS, DEFAULT_OPTIONS, DEFAULT_VARGA_OPTIONS, DasaOptions, bsFromCivil, computeChart, fromJulianDay } from "../engine";
import { zoneOffsetHours } from "../places/zone";

import { Language, setLanguage } from "./i18n/lang";

export type ChartStyle = "south" | "north" | "east";
export interface Display {
  style: ChartStyle;
  theme: "light" | "dark";
  sanskritNames: boolean;
  /** Extra bodies drawn in charts besides the nine grahas and the lagna. */
  showOuter: boolean;
  showArudha: boolean;
  showSpecialLagnas: boolean;
  showUpagrahas: boolean;
  /** Calendar in which dates are shown and entered: Gregorian (A.D.) or Bikram Sambat (B.S.). */
  calendar: CalendarMode;
  /** Letters used inside the charts: Latin abbreviations (Su, Mo) or Devanagari ones (सू, चं) with Devanagari numerals. */
  lettering: "latin" | "devanagari";
  /** Language of the interface: English, or Nepali in Devanagari. */
  language: Language;
}
export type CalendarMode = "ad" | "bs";
/** Bikram Sambat for a browser set to Nepal's time zone or to Nepali, Gregorian otherwise. */
function defaultCalendar(): CalendarMode {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone === "Asia/Kathmandu" || zone === "Asia/Katmandu" || (typeof navigator !== "undefined" && /^ne\b/i.test(navigator.language ?? "")) ? "bs" : "ad";
  } catch {
    return "ad";
  }
}
/** The calendar in force, kept here so that the formatters below need no extra argument; the provider sets it on every render. */
let calendarMode: CalendarMode = "ad";
export const currentCalendar = (): CalendarMode => calendarMode;
/** The kundali as it is drawn in Nepal and North India (the diamond chart with the lagna on top), lettered in Devanagari for a browser in Nepal. */
const DEFAULT_DISPLAY: Display = { style: "north", theme: "light", sanskritNames: false, showOuter: false, showArudha: false, showSpecialLagnas: false, showUpagrahas: false, calendar: defaultCalendar(), lettering: defaultCalendar() === "bs" ? "devanagari" : "latin", language: typeof navigator !== "undefined" && /^ne\b/i.test(navigator.language ?? "") ? "ne" : "en" };
/** Preferences saved before the kundali design became the default are moved to it once. */
function loadDisplay(): Display {
  const d = load("js.display", DEFAULT_DISPLAY);
  try {
    if (localStorage.getItem("js.displayVersion") === "2") return d;
    localStorage.setItem("js.displayVersion", "2");
  } catch {
    return d;
  }
  return { ...d, style: DEFAULT_DISPLAY.style, showArudha: DEFAULT_DISPLAY.showArudha, lettering: DEFAULT_DISPLAY.lettering, calendar: DEFAULT_DISPLAY.calendar };
}

export interface SavedChart extends BirthData {
  id: string;
}

const pad = (n: number, w = 2) => String(Math.trunc(n)).padStart(w, "0");

/** Requests from a view to the application shell: open the birth dialog, or show another view. */
export type ShellRequest = { type: "new" } | { type: "edit" } | { type: "go"; view: string };
let shellHandler: (r: ShellRequest) => void = () => undefined;
export const setShellHandler = (h: (r: ShellRequest) => void): void => { shellHandler = h; };
export const shell = (r: ShellRequest): void => shellHandler(r);
export const SAMPLE_ID = "sample-nepal-2082";

export const browserZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** Chart of the present moment for a place. */
export function nowChart(lat: number, lon: number, zone: string, place: string, country = ""): SavedChart {
  const n = new Date();
  const f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(n);
  const get = (t: string) => Number(f.find((p) => p.type === t)?.value ?? 0);
  const tz = zoneOffsetHours(zone, get("year"), get("month"), get("day"), get("hour"), get("minute"));
  return { id: "now", name: "Chart of the moment", year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second"), tz, lat, lon, alt: 0, place, country, zone, gender: "unknown", calendar: "gregorian" };
}

/**
 * The kundali a first visit shows: the swearing-in of Nepal's latest government, Prime Minister Balendra Shah's, at Sheetal Niwas
 * (the President's Office) in Kathmandu on 27 March 2026 at 12:34 p.m., the time reported by the press; the coordinates are those
 * of Maharajgunj, where Sheetal Niwas stands. When a new government is sworn in, put its moment here under a new id.
 */
export const SAMPLE: SavedChart = { id: "sample-nepal-2082", name: "Nepal (new government sworn in)", year: 2026, month: 3, day: 27, hour: 12, minute: 34, second: 0, tz: 5.75, lat: 27.7365, lon: 85.3364, alt: 1343, place: "Sheetal Niwas, Kathmandu", country: "Nepal", zone: "Asia/Kathmandu", gender: "unknown", calendar: "gregorian" };
/** An earlier sample still in a visitor's saved list, untouched (an edited one is the visitor's own and is kept). */
const isOldSample = (c: SavedChart): boolean => c.id === "sample-india" && c.name === "India (independence)" && c.year === 1947 && c.month === 8 && c.day === 15 && c.hour === 0 && c.minute === 0;

// ---------------------------------------------------------------- formatting

export function fmtTz(tz: number): string {
  const s = tz < 0 ? "−" : "+";
  const a = Math.abs(tz);
  const h = Math.floor(a + 1e-9);
  const m = Math.round((a - h) * 60);
  return `UTC${s}${h}:${pad(m)}`;
}
/**
 * A civil date in the calendar in force: "2026-11-22", or "2083-08-06 BS" in Bikram Sambat ("BS*" where
 * the B.S. year is projected and the day can be one off). Dates outside the B.S. table stay in A.D. and say so.
 */
export function fmtCivil(year: number, month: number, day: number, gregorian = true, mark = true): string {
  const ad = `${year}-${pad(month)}-${pad(day)}`;
  if (calendarMode !== "bs") return ad;
  const bs = bsFromCivil(year, month, day, gregorian);
  if (!bs) return mark ? `${ad} AD` : ad;
  return `${bs.year}-${pad(bs.month)}-${pad(bs.day)}${mark ? (bs.approximate ? " BS*" : " BS") : ""}`;
}
const partsOf = (jd: number, tz: number, withSeconds: boolean) => {
  const d = fromJulianDay(jd + tz / 24 + (withSeconds ? 0.5 : 30) / 86400);
  const h = Math.floor(d.hour);
  const m = Math.floor((d.hour - h) * 60);
  const s = Math.floor(((d.hour - h) * 60 - m) * 60);
  return { d, clock: `${pad(h)}:${pad(m)}${withSeconds ? `:${pad(s)}` : ""}` };
};
const calendarMark = (year: number, month: number, day: number, gregorian = true): string => {
  if (calendarMode !== "bs") return "";
  const bs = bsFromCivil(year, month, day, gregorian);
  return bs ? (bs.approximate ? " BS*" : " BS") : " AD";
};
/** Local date and time of a Julian day in a fixed offset, in the calendar in force. */
export function fmtDateTime(jd: number | null | undefined, tz: number, withSeconds = true): string {
  if (jd == null) return "—";
  const { d, clock } = partsOf(jd, tz, withSeconds);
  return `${fmtCivil(d.year, d.month, d.day, true, false)} ${clock}${calendarMark(d.year, d.month, d.day)}`;
}
export function fmtDate(jd: number | null | undefined, tz: number): string {
  if (jd == null) return "—";
  const { d } = partsOf(jd, tz, false);
  return fmtCivil(d.year, d.month, d.day);
}
export const fmtTime = (jd: number | null | undefined, tz: number): string => (jd == null ? "—" : partsOf(jd, tz, false).clock);
export function fmtBirth(b: BirthData): string {
  const gregorian = b.calendar !== "julian";
  return `${fmtCivil(b.year, b.month, b.day, gregorian, false)} ${pad(b.hour)}:${pad(b.minute)}:${pad(b.second)}${calendarMark(b.year, b.month, b.day, gregorian)}`;
}
export function fmtGeo(value: number, pos: string, neg: string): string {
  const a = Math.abs(value);
  const d = Math.floor(a);
  const m = Math.round((a - d) * 60);
  return `${d}°${pad(m)}′ ${value >= 0 ? pos : neg}`;
}

// ---------------------------------------------------------------- .jhd interchange

const hm = (value: number) => {
  const a = Math.abs(value);
  const h = Math.floor(a + 1e-9);
  return Math.sign(value) * (h + ((a - h) * 100) / 60);
};
const toHm = (value: number) => {
  const a = Math.abs(value);
  const h = Math.floor(a + 1e-9);
  return Math.sign(value) * (h + ((a - h) * 60) / 100);
};
/** Read a .jhd chart file (one value per line; west-positive zone and longitude in degree.minute form). */
export function parseJhd(text: string, name: string): SavedChart | null {
  const l = text.split(/\r?\n/).map((x) => x.trim());
  if (l.length < 7 || l.slice(0, 7).some((x) => x === "" || Number.isNaN(Number(x)))) return null;
  const time = hm(Number(l[3]));
  const hour = Math.floor(time + 1e-9);
  const minutes = (time - hour) * 60;
  const minute = Math.floor(minutes + 1e-7);
  return { id: `jhd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, month: Number(l[0]), day: Number(l[1]), year: Number(l[2]), hour, minute, second: Math.round((minutes - minute) * 60), tz: -hm(Number(l[4])), lon: -hm(Number(l[5])), lat: hm(Number(l[6])), alt: Number(l[7]) || 0, place: l[12] && l[12] !== "Unknown" ? l[12] : "", country: l[13] && l[13] !== "Unknown" ? l[13] : "", gender: l[14] === "1" ? "male" : l[14] === "2" ? "female" : "unknown", calendar: "gregorian", ...(Number(l[15]) > 0 ? { pressure: Number(l[15]) } : {}), ...(l[16] !== undefined && l[16] !== "" && !Number.isNaN(Number(l[16])) ? { temperature: Number(l[16]) } : {}) };
}
/**
 * A saved kundali read from JSON (an imported file or this browser's storage): only the known fields are kept, each of
 * the right type and within its range, so that a malformed or hostile file cannot put arbitrary values into the state.
 */
export function chartFromJson(value: unknown): SavedChart | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const num = (key: string, min: number, max: number, integer = false): number | undefined => {
    const x = v[key];
    return typeof x === "number" && Number.isFinite(x) && x >= min && x <= max && (!integer || Number.isInteger(x)) ? x : undefined;
  };
  const text = (key: string, max = 200): string | undefined => (typeof v[key] === "string" ? (v[key] as string).slice(0, max) : undefined);
  const year = num("year", -3000, 3000, true);
  const month = num("month", 1, 12, true);
  const day = num("day", 1, 31, true);
  const hour = num("hour", 0, 23, true);
  const minute = num("minute", 0, 59, true);
  const second = num("second", 0, 60) ?? 0;
  const tz = num("tz", -14, 14);
  const lat = num("lat", -90, 90);
  const lon = num("lon", -180, 180);
  if (year === undefined || month === undefined || day === undefined || hour === undefined || minute === undefined || tz === undefined || lat === undefined || lon === undefined) return null;
  const gender = v.gender === "male" || v.gender === "female" ? v.gender : "unknown";
  const calendar = v.calendar === "julian" ? "julian" : "gregorian";
  const out: SavedChart = { id: text("id", 80) || `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: text("name") ?? "", year, month, day, hour, minute, second, tz, lat, lon, gender, calendar };
  const alt = num("alt", -500, 9000);
  const pressure = num("pressure", 100, 1100);
  const temperature = num("temperature", -90, 60);
  if (alt !== undefined) out.alt = alt;
  if (pressure !== undefined) out.pressure = pressure;
  if (temperature !== undefined) out.temperature = temperature;
  for (const key of ["place", "country", "zone", "notes"] as const) {
    const s = text(key, key === "notes" ? 5000 : 200);
    if (s !== undefined) out[key] = s;
  }
  return out;
}
/** Write a chart in the .jhd layout. */
export function toJhd(b: BirthData): string {
  const time = toHm(b.hour + b.minute / 60 + b.second / 3600);
  const gender = b.gender === "male" ? 1 : b.gender === "female" ? 2 : 0;
  return [b.month, b.day, b.year, time.toFixed(6), toHm(-b.tz).toFixed(6), toHm(-b.lon).toFixed(6), toHm(b.lat).toFixed(6), (b.alt ?? 0).toFixed(6), (-b.tz).toFixed(6), (-b.tz).toFixed(6), 0, 0, b.place || "Unknown", b.country || "Unknown", gender, (b.pressure ?? 1013.25).toFixed(6), (b.temperature ?? 20).toFixed(6), 0].join("\r\n") + "\r\n";
}

export function download(filename: string, text: string, type = "text/plain"): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------- context

interface State {
  charts: SavedChart[];
  current: SavedChart;
  chart: Chart;
  opts: CalcOptions;
  display: Display;
  dasa: DasaOptions;
  setCurrent(c: SavedChart): void;
  saveChart(c: SavedChart): void;
  deleteChart(id: string): void;
  setOpts(patch: Partial<CalcOptions>): void;
  setDisplay(patch: Partial<Display>): void;
  setDasa(patch: Partial<DasaOptions>): void;
  resetOptions(): void;
}
const Ctx = createContext<State | null>(null);
export const useApp = (): State => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside provider");
  return v;
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
function loadList(): SavedChart[] {
  try {
    const raw = localStorage.getItem("js.charts");
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed) ? parsed.map(chartFromJson).filter((c): c is SavedChart => c !== null) : [];
    return list.length ? list.map((c) => (isOldSample(c) ? SAMPLE : c)) : [SAMPLE];
  } catch {
    return [SAMPLE];
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [charts, setCharts] = useState<SavedChart[]>(loadList);
  const [current, setCurrentState] = useState<SavedChart>(() => {
    const id = localStorage.getItem("js.current");
    const list = loadList();
    return list.find((c) => c.id === id) ?? list[0];
  });
  const [opts, setOptsState] = useState<CalcOptions>(() => {
    const o = load("js.opts", DEFAULT_OPTIONS);
    return { ...o, varga: { ...DEFAULT_VARGA_OPTIONS, ...o.varga } };
  });
  const [display, setDisplayState] = useState<Display>(loadDisplay);
  const [dasa, setDasaState] = useState<DasaOptions>(() => load("js.dasa", DEFAULT_DASA_OPTIONS));

  useEffect(() => localStorage.setItem("js.charts", JSON.stringify(charts)), [charts]);
  useEffect(() => localStorage.setItem("js.current", current.id), [current]);
  useEffect(() => localStorage.setItem("js.opts", JSON.stringify(opts)), [opts]);
  useEffect(() => localStorage.setItem("js.dasa", JSON.stringify(dasa)), [dasa]);
  useEffect(() => {
    localStorage.setItem("js.display", JSON.stringify(display));
    document.documentElement.dataset.theme = display.theme;
    document.documentElement.lang = display.language === "ne" ? "ne" : "en";
  }, [display]);

  calendarMode = display.calendar === "bs" ? "bs" : "ad";
  setLanguage(display.language === "ne" ? "ne" : "en");
  const chart = useMemo(() => computeChart(current, opts), [current, opts]);
  const saveChart = useCallback((c: SavedChart) => {
    setCharts((list) => (list.some((x) => x.id === c.id) ? list.map((x) => (x.id === c.id ? c : x)) : [...list, c]));
    setCurrentState(c);
  }, []);
  const deleteChart = useCallback((id: string) => setCharts((list) => (list.length > 1 ? list.filter((x) => x.id !== id) : list)), []);
  const value: State = { charts, current, chart, opts, display, dasa, setCurrent: setCurrentState, saveChart, deleteChart, setOpts: (p) => setOptsState((o) => ({ ...o, ...p })), setDisplay: (p) => setDisplayState((d) => ({ ...d, ...p })), setDasa: (p) => setDasaState((d) => ({ ...d, ...p })), resetOptions: () => setOptsState(DEFAULT_OPTIONS) };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
