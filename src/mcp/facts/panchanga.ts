import * as z from "zod/v4";
import { dayPanchanga, type Running } from "../../engine/almanac.js";
import { fromJulianDay, julianDay } from "../../engine/astro.js";
import { WEEKDAYS } from "../../engine/base.js";
import { BS_MONTHS, bsFromCivil } from "../../engine/bs.js";
import { zoneOffsetHours } from "../../places/zone.js";
import { formatIsoDate, jdToLocalIso, round, signInfo } from "../format.js";
import {
  type InputCalendar,
  type OptionsInput,
  calendarSchema,
  optionsSchema,
  resolveOptions,
  resolvePlaceDate,
} from "../input.js";

export const panchangaInput = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").optional().describe("YYYY-MM-DD (default today at place)"),
  calendar: calendarSchema.optional().describe("Default gregorian"),
  latitude: z.number().min(-90).max(90).describe("North +"),
  longitude: z.number().min(-180).max(180).describe("East +"),
  altitude_m: z.number().min(-500).max(9000).optional().describe("Metres"),
  time_zone: z.string().min(1).max(80).optional().describe("IANA zone (or utc_offset)"),
  utc_offset: z.number().min(-12).max(14).optional().describe("Hours east of UTC (or time_zone)"),
  days: z.int().min(1).max(7).optional().describe("1 to 7 days (default 1)"),
  options: optionsSchema.optional(),
});

export type PanchangaInput = z.infer<typeof panchangaInput>;

const runningItemSchema = z.object({
  name: z.string(),
  ends: z.string().nullable(),
});

const spanSchema = z
  .object({
    start: z.string(),
    end: z.string(),
  })
  .nullable();

const signObjSchema = z.object({
  sign: z.string(),
  sign_number: z.number(),
});

export const panchangaResult = z.object({
  place: z.object({
    latitude: z.number(),
    longitude: z.number(),
    utc_offset_hours: z.number(),
    ayanamsa: z.string(),
  }),
  days: z.array(
    z.object({
      date: z.string(),
      bikram_sambat: z
        .object({
          date: z.string(),
          month_name: z.string(),
          approximate: z.boolean(),
        })
        .nullable(),
      weekday: z.string(),
      sunrise: z.string().nullable(),
      sunset: z.string().nullable(),
      moonrise: z.string().nullable(),
      moonset: z.string().nullable(),
      tithis: z.array(runningItemSchema),
      nakshatras: z.array(runningItemSchema),
      yogas: z.array(runningItemSchema),
      karanas: z.array(runningItemSchema),
      rahu_kala: spanSchema,
      gulika_kala: spanSchema,
      yamaganda: spanSchema,
      sun_sign: signObjSchema,
      moon_sign: signObjSchema,
      moon_sign_change: z.string().nullable(),
      lunar_month_amanta: z.string(),
      adhika_month: z.boolean(),
    }),
  ),
});

export type PanchangaResult = z.infer<typeof panchangaResult>;

export function panchangaFacts(
  args: {
    date?: string;
    calendar?: InputCalendar;
    latitude: number;
    longitude: number;
    altitude_m?: number;
    time_zone?: string;
    utc_offset?: number;
    days?: number;
    options?: OptionsInput;
  },
  nowMs: number,
): PanchangaResult {
  const start = resolvePlaceDate(args.date, args.calendar, args.time_zone, args.utc_offset, nowMs);
  const opts = resolveOptions(args.options);
  const place = { lat: args.latitude, lon: args.longitude, alt: args.altitude_m ?? 0 };
  const count = args.days ?? 1;
  const startNoon = julianDay(start.year, start.month, start.day, 12, true);

  const mapRuns = (runs: Running[], tz: number) =>
    runs.map((r) => ({ name: r.name, ends: jdToLocalIso(r.end, tz) }));

  const mapSpan = (span: [number, number] | null, tz: number) =>
    span ? { start: jdToLocalIso(span[0], tz)!, end: jdToLocalIso(span[1], tz)! } : null;

  const days = Array.from({ length: count }, (_, i) => {
    const c = fromJulianDay(startNoon + i, true);
    const dayTz = args.time_zone ? zoneOffsetHours(args.time_zone, c.year, c.month, c.day, 12, 0) : start.tz;
    const p = dayPanchanga(c.year, c.month, c.day, place, dayTz, opts);
    const bs = bsFromCivil(c.year, c.month, c.day, true);
    return {
      date: formatIsoDate(c.year, c.month, c.day),
      bikram_sambat: bs
        ? {
            date: formatIsoDate(bs.year, bs.month, bs.day),
            month_name: BS_MONTHS[bs.month - 1],
            approximate: bs.approximate,
          }
        : null,
      weekday: WEEKDAYS[p.weekday],
      sunrise: jdToLocalIso(p.sunrise, dayTz),
      sunset: jdToLocalIso(p.sunset, dayTz),
      moonrise: jdToLocalIso(p.moonrise, dayTz),
      moonset: jdToLocalIso(p.moonset, dayTz),
      tithis: mapRuns(p.tithis, dayTz),
      nakshatras: mapRuns(p.nakshatras, dayTz),
      yogas: mapRuns(p.yogas, dayTz),
      karanas: mapRuns(p.karanas, dayTz),
      rahu_kala: mapSpan(p.rahuKala, dayTz),
      gulika_kala: mapSpan(p.gulikaKala, dayTz),
      yamaganda: mapSpan(p.yamaganda, dayTz),
      sun_sign: signInfo(p.sunSign),
      moon_sign: signInfo(p.moonSign),
      moon_sign_change: jdToLocalIso(p.moonSignChange, dayTz),
      lunar_month_amanta: p.lunarMonth,
      adhika_month: p.adhika,
    };
  });

  return {
    place: {
      latitude: args.latitude,
      longitude: args.longitude,
      utc_offset_hours: round(start.tz, 4),
      ayanamsa: opts.ayanamsa,
    },
    days,
  };
}
