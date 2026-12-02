import * as z from "zod/v4";
import { AYANAMSA_NAMES, type AyanamsaId, fromJulianDay, julianDay } from "../engine/astro.js";
import { BS_FIRST, BS_LAST, BS_MONTHS, bsDaysInMonth, bsToCivil } from "../engine/bs.js";
import { type BirthData, type CalcOptions, type Chart, DEFAULT_OPTIONS, computeChart } from "../engine/chart.js";
import { isTimeZone, zoneOffsetHours } from "../places/zone.js";
import { InputError } from "./format.js";

export const VALID_AYANAMSAS = (Object.keys(AYANAMSA_NAMES) as AyanamsaId[]).filter(
  (id): id is Exclude<AyanamsaId, "customStar"> => id !== "customStar",
);

export const calendarSchema = z.enum(["gregorian", "julian", "bikram_sambat"]);
export type InputCalendar = z.infer<typeof calendarSchema>;

export const birthSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").describe("YYYY-MM-DD (month 1 = Baishakh for bikram_sambat)"),
  calendar: calendarSchema.optional().describe("Default gregorian"),
  time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "time must be HH:MM or HH:MM:SS").describe("Local 24h time"),
  time_zone: z.string().min(1).max(80).optional().describe("IANA zone (or utc_offset)"),
  utc_offset: z.number().min(-12).max(14).optional().describe("Hours east of UTC (or time_zone)"),
  latitude: z.number().min(-90).max(90).describe("North +"),
  longitude: z.number().min(-180).max(180).describe("East +"),
  altitude_m: z.number().min(-500).max(9000).optional().describe("Metres"),
  gender: z.enum(["male", "female"]).optional(),
});

export type BirthInput = z.infer<typeof birthSchema>;

export const optionsSchema = z.object({
  ayanamsa: z.string().min(1).max(40).optional().describe("Default trueChitra (see list_options)"),
  nodes: z.enum(["mean", "true"]).optional().describe("Default mean"),
});

export type OptionsInput = z.infer<typeof optionsSchema>;

export const momentSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").describe("YYYY-MM-DD"),
  calendar: calendarSchema.optional().describe("Default gregorian"),
  time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "time must be HH:MM or HH:MM:SS").optional().describe("Local 24h time (default 12:00:00)"),
  time_zone: z.string().min(1).max(80).optional().describe("IANA zone"),
  utc_offset: z.number().min(-12).max(14).optional().describe("Hours east of UTC"),
});

export type MomentInput = z.infer<typeof momentSchema>;

export const MIN_YEAR = 1800;
export const MAX_YEAR = 2100;

export function unixMsToJd(ms: number): number {
  return 2440587.5 + ms / 86_400_000;
}

export interface ParsedDate {
  year: number;
  month: number;
  day: number;
  calendar: "gregorian" | "julian";
  approximate: boolean;
}

export function parseCivilDate(dateStr: string, calendar: InputCalendar = "gregorian", field = "date"): ParsedDate {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) throw new InputError(`${field}: expected YYYY-MM-DD, got "${dateStr}".`);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12) {
    throw new InputError(`${field}: month ${month} is out of range (1 to 12).`);
  }
  if (calendar === "bikram_sambat") {
    if (year < BS_FIRST || year > BS_LAST) {
      throw new InputError(`${field}: Bikram Sambat year ${year} is outside the supported table (${BS_FIRST} to ${BS_LAST}).`);
    }
    const maxDay = bsDaysInMonth(year, month);
    if (day < 1 || day > maxDay) {
      throw new InputError(`${field}: day ${day} does not exist in ${BS_MONTHS[month - 1]} ${year} B.S. (that month has ${maxDay} days).`);
    }
    const conv = bsToCivil(year, month, day)!;
    if (conv.year < MIN_YEAR || conv.year > MAX_YEAR) {
      throw new InputError(`${field}: converted year ${conv.year} is outside the supported range (${MIN_YEAR} to ${MAX_YEAR}).`);
    }
    return { year: conv.year, month: conv.month, day: conv.day, calendar: "gregorian", approximate: conv.approximate };
  }
  const isGreg = calendar === "gregorian";
  if (day < 1 || day > 31) {
    throw new InputError(`${field}: day ${day} is not a valid ${calendar} date.`);
  }
  const rt = fromJulianDay(julianDay(year, month, day, 12, isGreg), isGreg);
  if (rt.year !== year || rt.month !== month || rt.day !== day) {
    throw new InputError(`${field}: "${dateStr}" is not a valid ${calendar} calendar date.`);
  }
  if (year < MIN_YEAR || year > MAX_YEAR) {
    throw new InputError(`${field}: year ${year} is outside the supported range (${MIN_YEAR} to ${MAX_YEAR}).`);
  }
  return { year, month, day, calendar, approximate: false };
}

export function parseClockTime(timeStr: string, field = "time"): { hour: number; minute: number; second: number } {
  const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeStr);
  if (!m) throw new InputError(`${field}: expected HH:MM or HH:MM:SS, got "${timeStr}".`);
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  const second = m[3] !== undefined ? Number(m[3]) : 0;
  if (hour < 0 || hour > 23) throw new InputError(`${field}: hour ${hour} must be 00 to 23.`);
  if (minute < 0 || minute > 59) throw new InputError(`${field}: minute ${minute} must be 00 to 59.`);
  if (second < 0 || second > 59) throw new InputError(`${field}: second ${second} must be 00 to 59.`);
  return { hour, minute, second };
}

export function resolveZoneOffset(
  timeZone: string | undefined,
  utcOffset: number | undefined,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  isGregorian: boolean,
  prefix = "",
): { tz: number; zone?: string } {
  const tzField = prefix ? `${prefix}.time_zone` : "time_zone";
  const offField = prefix ? `${prefix}.utc_offset` : "utc_offset";
  if (timeZone !== undefined && utcOffset !== undefined) {
    throw new InputError(`Provide either ${tzField} or ${offField}, not both.`);
  }
  if (timeZone === undefined && utcOffset === undefined) {
    throw new InputError(`Provide either ${tzField} or ${offField}.`);
  }
  if (timeZone !== undefined) {
    if (!isTimeZone(timeZone)) {
      throw new InputError(`${tzField}: unknown IANA time zone "${timeZone}". Pass a valid IANA name (such as "Asia/Kathmandu") or use ${offField}.`);
    }
    let gy = year;
    let gm = month;
    let gd = day;
    if (!isGregorian) {
      const g = fromJulianDay(julianDay(year, month, day, 12, false), true);
      gy = g.year;
      gm = g.month;
      gd = g.day;
    }
    return { tz: zoneOffsetHours(timeZone, gy, gm, gd, hour, minute), zone: timeZone };
  }
  if (utcOffset! < -12 || utcOffset! > 14 || !Number.isFinite(utcOffset!)) {
    throw new InputError(`${offField}: must be between -12 and 14 hours.`);
  }
  return { tz: utcOffset! };
}

export function resolveOptions(options?: OptionsInput): CalcOptions {
  if (!options) return DEFAULT_OPTIONS;
  let ayanamsa = DEFAULT_OPTIONS.ayanamsa;
  if (options.ayanamsa !== undefined) {
    if (!(VALID_AYANAMSAS as readonly string[]).includes(options.ayanamsa)) {
      throw new InputError(`options.ayanamsa: unknown ayanamsa "${options.ayanamsa}". Call list_options with kind "ayanamsas" for valid ids.`);
    }
    ayanamsa = options.ayanamsa as AyanamsaId;
  }
  const nodes = options.nodes ?? DEFAULT_OPTIONS.nodes;
  return { ...DEFAULT_OPTIONS, ayanamsa, nodes };
}

export interface ResolvedBirth {
  birth: BirthData;
  options: CalcOptions;
  approximate: boolean;
}

export function resolveBirth(input: BirthInput, options?: OptionsInput, prefix = "birth"): ResolvedBirth {
  const dateField = prefix ? `${prefix}.date` : "date";
  const timeField = prefix ? `${prefix}.time` : "time";
  const d = parseCivilDate(input.date, input.calendar ?? "gregorian", dateField);
  const t = parseClockTime(input.time, timeField);
  const { tz, zone } = resolveZoneOffset(
    input.time_zone,
    input.utc_offset,
    d.year,
    d.month,
    d.day,
    t.hour,
    t.minute,
    d.calendar === "gregorian",
    prefix,
  );
  const birth: BirthData = {
    name: "",
    year: d.year,
    month: d.month,
    day: d.day,
    hour: t.hour,
    minute: t.minute,
    second: t.second,
    tz,
    lat: input.latitude,
    lon: input.longitude,
    ...(input.altitude_m !== undefined ? { alt: input.altitude_m } : {}),
    ...(input.gender !== undefined ? { gender: input.gender } : {}),
    calendar: d.calendar,
    ...(zone !== undefined ? { zone } : {}),
  };
  return { birth, options: resolveOptions(options), approximate: d.approximate };
}

export interface ResolvedChart {
  chart: Chart;
  approximate: boolean;
}

export function resolveChart(input: BirthInput, options?: OptionsInput, prefix = "birth"): ResolvedChart {
  const { birth, options: opts, approximate } = resolveBirth(input, options, prefix);
  return { chart: computeChart(birth, opts), approximate };
}

export function resolveMoment(
  at: MomentInput | undefined,
  defaultTz: number,
  nowMs: number,
  prefix = "at",
): { jd: number; tz: number } {
  if (!at) {
    return { jd: unixMsToJd(nowMs), tz: defaultTz };
  }
  const d = parseCivilDate(at.date, at.calendar ?? "gregorian", `${prefix}.date`);
  const t = parseClockTime(at.time ?? "12:00:00", `${prefix}.time`);
  let tz = defaultTz;
  if (at.time_zone !== undefined || at.utc_offset !== undefined) {
    tz = resolveZoneOffset(
      at.time_zone,
      at.utc_offset,
      d.year,
      d.month,
      d.day,
      t.hour,
      t.minute,
      d.calendar === "gregorian",
      prefix,
    ).tz;
  }
  const jd = julianDay(d.year, d.month, d.day, t.hour + t.minute / 60 + t.second / 3600 - tz, d.calendar === "gregorian");
  return { jd, tz };
}

/** Resolve a civil date at a place (used by get_panchanga and find_sky_events). */
export function resolvePlaceDate(
  date: string | undefined,
  calendar: InputCalendar | undefined,
  timeZone: string | undefined,
  utcOffset: number | undefined,
  nowMs: number,
): { year: number; month: number; day: number; tz: number; approximate: boolean } {
  if (date === undefined) {
    if (timeZone !== undefined && utcOffset !== undefined) {
      throw new InputError("Provide either time_zone or utc_offset, not both.");
    }
    if (timeZone === undefined && utcOffset === undefined) {
      throw new InputError("Provide either time_zone or utc_offset.");
    }
    if (timeZone !== undefined) {
      if (!isTimeZone(timeZone)) {
        throw new InputError(`time_zone: unknown IANA time zone "${timeZone}". Pass a valid IANA name or use utc_offset.`);
      }
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
      }).formatToParts(new Date(nowMs));
      const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
      const year = get("year");
      const month = get("month");
      const day = get("day");
      const tz = zoneOffsetHours(timeZone, year, month, day, 12, 0);
      return { year, month, day, tz, approximate: false };
    }
    const localJd = unixMsToJd(nowMs) + utcOffset! / 24;
    const c = fromJulianDay(localJd, true);
    return { year: c.year, month: c.month, day: c.day, tz: utcOffset!, approximate: false };
  }
  const d = parseCivilDate(date, calendar ?? "gregorian", "date");
  const { tz } = resolveZoneOffset(timeZone, utcOffset, d.year, d.month, d.day, 12, 0, d.calendar === "gregorian");
  if (d.calendar === "julian") {
    const g = fromJulianDay(julianDay(d.year, d.month, d.day, 12, false), true);
    return { year: g.year, month: g.month, day: g.day, tz, approximate: false };
  }
  return { year: d.year, month: d.month, day: d.day, tz, approximate: d.approximate };
}
