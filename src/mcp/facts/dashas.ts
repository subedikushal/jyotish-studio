import * as z from "zod/v4";
import { julianDay } from "../../engine/astro.js";
import { DIGNITY_LABEL } from "../../engine/base.js";
import type { Chart } from "../../engine/chart.js";
import {
  DASA_SYSTEMS,
  DEFAULT_DASA_OPTIONS,
  LEVEL_NAMES,
  type Period,
  YEAR_TYPE_NAMES,
  runningPeriods,
} from "../../engine/dasas.js";
import { periodFacts } from "../../engine/reading.js";
import { InputError, chartBlock, chartBlockSchema, expandLord, jdToLocalIso, signInfo } from "../format.js";
import { type MomentInput, momentSchema, parseCivilDate, resolveMoment } from "../input.js";

export const MAX_TIMELINE_PERIODS = 300;

export const dashaInputFields = {
  system: z.string().min(1).max(40).optional().describe('Default "vimsottari" (see list_options)'),
  mode: z.enum(["running", "timeline"]).optional().describe('Default "running"'),
  at: momentSchema.optional().describe("Moment for running mode (default now)"),
  depth: z.int().min(1).max(6).optional().describe("Running: 1-6 (default 3); timeline: 1-3 (default 1)"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "from must be YYYY-MM-DD").optional().describe("Timeline start YYYY-MM-DD"),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "to must be YYYY-MM-DD").optional().describe("Timeline end YYYY-MM-DD"),
};

const periodFactsSchema = z.object({
  rules_houses: z.array(z.number()),
  house: z.number(),
  sign: z.string(),
  sign_number: z.number(),
  dignity: z.string(),
  dispositor: z.string().nullable(),
});

export const dashaResult = z.object({
  chart: chartBlockSchema,
  system: z.object({
    id: z.string(),
    name: z.string(),
    group: z.string(),
    note: z.string(),
    year_definition: z.string(),
  }),
  mode: z.enum(["running", "timeline"]),
  as_of: z.string().optional(),
  running: z
    .array(
      z.object({
        level: z.number(),
        level_name: z.string(),
        lord: z.string(),
        start: z.string(),
        end: z.string(),
        facts: periodFactsSchema.nullable().optional(),
      }),
    )
    .optional(),
  timeline: z
    .array(
      z.object({
        lords: z.array(z.string()),
        start: z.string(),
        end: z.string(),
        facts: periodFactsSchema.nullable().optional(),
      }),
    )
    .optional(),
});

export type DashaResult = z.infer<typeof dashaResult>;

function formatFacts(chart: Chart, period: Period) {
  const f = periodFacts(chart, period);
  if (!f) return null;
  const s = signInfo(f.sign);
  return {
    rules_houses: f.rules,
    house: f.house,
    sign: s.sign,
    sign_number: s.sign_number,
    dignity: DIGNITY_LABEL[f.dignity],
    dispositor: f.dispositor,
  };
}

export function dashaFacts(
  chart: Chart,
  args: {
    system?: string;
    mode?: "running" | "timeline";
    at?: MomentInput;
    depth?: number;
    from?: string;
    to?: string;
  },
  nowMs: number,
  approximate = false,
): DashaResult {
  const sysId = args.system ?? "vimsottari";
  const sys = DASA_SYSTEMS.find((d) => d.id === sysId);
  if (!sys) {
    throw new InputError(`system: unknown dasha system "${sysId}". Call list_options with kind "dasha_systems" for valid ids.`);
  }

  const mode = args.mode ?? "running";
  const tz = chart.birth.tz;
  const systemMeta = {
    id: sys.id,
    name: sys.name,
    group: sys.group,
    note: sys.note,
    year_definition: YEAR_TYPE_NAMES[DEFAULT_DASA_OPTIONS.year],
  };

  if (mode === "running") {
    const depth = args.depth ?? 3;
    const { jd } = resolveMoment(args.at, tz, nowMs);
    const active = runningPeriods(chart, sys, DEFAULT_DASA_OPTIONS, jd, depth);
    return {
      chart: chartBlock(chart, approximate),
      system: systemMeta,
      mode: "running",
      as_of: jdToLocalIso(jd, tz)!,
      running: active.map((p) => ({
        level: p.level,
        level_name: LEVEL_NAMES[p.level - 1] ?? `Level ${p.level}`,
        lord: expandLord(p.lord),
        start: jdToLocalIso(p.start, tz)!,
        end: jdToLocalIso(p.end, tz)!,
        facts: formatFacts(chart, p),
      })),
    };
  }

  const depth = args.depth ?? 1;
  if (depth > 3) {
    throw new InputError(`depth: timeline mode supports depth 1 to 3 (got ${depth}); use mode "running" for depth up to 6.`);
  }

  let fromJd = -Infinity;
  let toJd = Infinity;
  if (args.from) {
    const d = parseCivilDate(args.from, "gregorian", "from");
    fromJd = julianDay(d.year, d.month, d.day, 0 - tz, true);
  }
  if (args.to) {
    const d = parseCivilDate(args.to, "gregorian", "to");
    toJd = julianDay(d.year, d.month, d.day, 24 - tz, true);
  }
  if (fromJd > toJd) {
    throw new InputError(`from: start date ${args.from} must be on or before to date ${args.to}.`);
  }

  const overlaps = (p: Period) => p.end - p.start > 1e-6 && p.end > fromJd && p.start < toJd;

  let current = sys.periods(chart, DEFAULT_DASA_OPTIONS).filter(overlaps);
  for (let level = 2; level <= depth; level++) {
    const next: Period[] = [];
    for (const parent of current) {
      const subs = sys.sub(chart, parent, DEFAULT_DASA_OPTIONS);
      for (const s of subs) {
        if (!overlaps(s)) continue;
        next.push(s);
        if (next.length > MAX_TIMELINE_PERIODS) {
          throw new InputError(
            `timeline: query produces more than ${MAX_TIMELINE_PERIODS} periods; narrow the from/to window or lower depth.`,
          );
        }
      }
    }
    current = next;
  }

  if (current.length > MAX_TIMELINE_PERIODS) {
    throw new InputError(
      `timeline: query produces more than ${MAX_TIMELINE_PERIODS} periods; narrow the from/to window or lower depth.`,
    );
  }

  return {
    chart: chartBlock(chart, approximate),
    system: systemMeta,
    mode: "timeline",
    timeline: current.map((p) => ({
      lords: p.path.map(expandLord),
      start: jdToLocalIso(p.start, tz)!,
      end: jdToLocalIso(p.end, tz)!,
      ...(depth === 1 ? { facts: formatFacts(chart, p) } : {}),
    })),
  };
}
