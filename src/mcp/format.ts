import * as z from "zod/v4";
import { fromJulianDay, norm360 } from "../engine/astro.js";
import { NAKSHATRAS, SIGN_ABBR, SIGNS, degInSign, formatDeg, nakshatraOf, padaOf, signOf } from "../engine/base.js";
import type { Chart } from "../engine/chart.js";

export const MAX_RESULT_CHARS = 60_000;

/** Validation or bound error surfaced to the caller without server-side error logging. */
export class InputError extends Error {}

/** One JSON object, as the structured result and as the text block for clients that read only text. */
export function result<T extends Record<string, unknown>>(value: T) {
  const text = JSON.stringify(value);
  if (text.length > MAX_RESULT_CHARS) {
    throw new InputError(`Result is ${text.length} characters, above the ${MAX_RESULT_CHARS} character limit; narrow the request (fewer sections, divisions, days, or a shorter date window).`);
  }
  return { content: [{ type: "text" as const, text }], structuredContent: value };
}

export function round(n: number, places = 4): number {
  const f = 10 ** places;
  const r = Math.round(n * f) / f;
  return Object.is(r, -0) ? 0 : r;
}

const pad = (n: number, w = 2) => String(Math.trunc(n)).padStart(w, "0");

export function formatOffset(tzHours: number): string {
  const totalSec = Math.round(tzHours * 3600);
  const sign = totalSec < 0 ? "-" : "+";
  const abs = Math.abs(totalSec);
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  return s === 0 ? `${sign}${pad(h)}:${pad(m)}` : `${sign}${pad(h)}:${pad(m)}:${pad(s)}`;
}

function jdParts(jd: number): { year: number; month: number; day: number; h: number; m: number; s: number } {
  const d = fromJulianDay(jd + 0.5 / 86400, true);
  const totalSec = Math.min(86399, Math.max(0, Math.floor(d.hour * 3600)));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec - h * 3600) / 60);
  const s = totalSec - h * 3600 - m * 60;
  return { year: d.year, month: d.month, day: d.day, h, m, s };
}

export function jdToLocalIso(jd: number | null | undefined, tzHours: number): string | null {
  if (jd == null || !Number.isFinite(jd)) return null;
  const p = jdParts(jd + tzHours / 24);
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}T${pad(p.h)}:${pad(p.m)}:${pad(p.s)}${formatOffset(tzHours)}`;
}

export function jdToUtcIso(jd: number | null | undefined): string | null {
  if (jd == null || !Number.isFinite(jd)) return null;
  const p = jdParts(jd);
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}T${pad(p.h)}:${pad(p.m)}:${pad(p.s)}Z`;
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

export function signInfo(signIndex: number): { sign: string; sign_number: number } {
  const s = ((signIndex % 12) + 12) % 12;
  return { sign: SIGNS[s], sign_number: s + 1 };
}

/** Expand a two-letter sign abbreviation ("Ar".."Pi") to its full English sign name, leaving other lord names unchanged. */
export function expandLord(lord: string): string {
  const idx = (SIGN_ABBR as readonly string[]).indexOf(lord);
  return idx >= 0 ? SIGNS[idx] : lord;
}

export const positionSchema = z.object({
  sign: z.string(),
  sign_number: z.number(),
  degree: z.number(),
  dms: z.string(),
  nakshatra: z.string(),
  pada: z.number(),
});

export const longitudePositionSchema = positionSchema.extend({
  longitude: z.number(),
});

export type PositionOut = z.infer<typeof positionSchema>;
export type LongitudePositionOut = z.infer<typeof longitudePositionSchema>;

export function positionOf(body: { sign: number; deg: number; nakshatra: number; pada: number }): PositionOut {
  const s = signInfo(body.sign);
  return {
    ...s,
    degree: round(body.deg, 4),
    dms: formatDeg(body.deg),
    nakshatra: NAKSHATRAS[body.nakshatra],
    pada: body.pada,
  };
}

export function longitudePositionOf(body: { lon: number; sign: number; deg: number; nakshatra: number; pada: number }): LongitudePositionOut {
  return {
    ...positionOf(body),
    longitude: round(norm360(body.lon), 4),
  };
}

export function positionFromLon(lon: number): PositionOut {
  const x = norm360(lon);
  const s = signInfo(signOf(x));
  const deg = degInSign(x);
  return {
    ...s,
    degree: round(deg, 4),
    dms: formatDeg(deg),
    nakshatra: NAKSHATRAS[nakshatraOf(x)],
    pada: padaOf(x),
  };
}

export function longitudePositionFromLon(lon: number): LongitudePositionOut {
  const x = norm360(lon);
  return {
    ...positionFromLon(x),
    longitude: round(x, 4),
  };
}

export const chartBlockSchema = z.object({
  local: z.string(),
  utc: z.string(),
  utc_offset_hours: z.number(),
  latitude: z.number(),
  longitude: z.number(),
  ayanamsa: z.string(),
  nodes: z.enum(["mean", "true"]),
  gender: z.enum(["male", "female"]).optional(),
  approximate: z.boolean().optional(),
});

export type ChartBlock = z.infer<typeof chartBlockSchema>;

export function chartBlock(chart: Chart, approximate = false): ChartBlock {
  const gender = chart.birth.gender === "male" || chart.birth.gender === "female" ? chart.birth.gender : undefined;
  return {
    local: jdToLocalIso(chart.jd, chart.birth.tz)!,
    utc: jdToUtcIso(chart.jd)!,
    utc_offset_hours: round(chart.birth.tz, 4),
    latitude: chart.birth.lat,
    longitude: chart.birth.lon,
    ayanamsa: chart.opts.ayanamsa,
    nodes: chart.opts.nodes,
    ...(gender !== undefined ? { gender } : {}),
    ...(approximate ? { approximate: true } : {}),
  };
}
