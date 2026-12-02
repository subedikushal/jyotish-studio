import * as z from "zod/v4";
import {
  type EclipseEvent,
  eclipsesAround,
  nextIngress,
  nextLunation,
  nextStation,
} from "../../engine/almanac.js";
import { GRAHAS, type Graha, NAKSHATRAS, nakshatraOf, signOf } from "../../engine/base.js";
import { grahaLongitude } from "../../engine/chart.js";
import {
  InputError,
  jdToLocalIso,
  positionFromLon,
  positionSchema,
  round,
  signInfo,
} from "../format.js";
import {
  type MomentInput,
  type OptionsInput,
  momentSchema,
  optionsSchema,
  resolveMoment,
  resolveOptions,
} from "../input.js";

const EVENT_KINDS = ["ingress", "station", "lunation", "eclipse"] as const;
const GRAHA_ENUM = z.enum(GRAHAS as unknown as [Graha, ...Graha[]]);

export const skyEventsInput = z.object({
  kind: z.enum(EVENT_KINDS).describe("Event type"),
  from: momentSchema.optional().describe("Start moment (default now UTC)"),
  direction: z.enum(["next", "previous"]).optional().describe('Default "next"'),
  graha: GRAHA_ENUM.optional().describe("Required for ingress and station"),
  ingress_of: z.enum(["sign", "nakshatra"]).optional().describe('Ingress boundary (default "sign")'),
  phase: z.enum(["new_moon", "full_moon"]).optional().describe('Lunation phase (default "new_moon")'),
  latitude: z.number().min(-90).max(90).optional().describe("North + (optional for local eclipses)"),
  longitude: z.number().min(-180).max(180).optional().describe("East + (optional for local eclipses)"),
  options: optionsSchema.optional(),
});

export type SkyEventsInput = z.infer<typeof skyEventsInput>;

const eclipseSchema = z.object({
  kind: z.string(),
  peak: z.string(),
  start: z.string().optional(),
  end: z.string().optional(),
  obscuration: z.number().optional(),
});

const eclipsePairSchema = z.object({
  previous: eclipseSchema.nullable(),
  next: eclipseSchema.nullable(),
});

export const skyEventsResult = z.object({
  kind: z.enum(EVENT_KINDS),
  from: z.string(),
  ayanamsa: z.string(),
  ingress: z
    .object({
      graha: z.string(),
      division: z.enum(["sign", "nakshatra"]),
      at: z.string().nullable(),
      enters_sign: z.object({ sign: z.string(), sign_number: z.number() }).optional(),
      enters_nakshatra: z.string().optional(),
    })
    .optional(),
  station: z
    .object({
      graha: z.string(),
      at: z.string().nullable(),
      turns: z.enum(["retrograde", "direct"]).nullable(),
      position: positionSchema.nullable(),
    })
    .optional(),
  lunation: z
    .object({
      phase: z.enum(["new_moon", "full_moon"]),
      at: z.string().nullable(),
      sun_position: positionSchema.nullable(),
      moon_position: positionSchema.nullable(),
    })
    .optional(),
  eclipse: z
    .object({
      lunar: eclipsePairSchema,
      solar_global: eclipsePairSchema,
      solar_local: eclipsePairSchema.optional(),
    })
    .optional(),
});

export type SkyEventsResult = z.infer<typeof skyEventsResult>;

function formatEclipse(e: EclipseEvent | null, tz: number) {
  if (!e) return null;
  return {
    kind: e.kind,
    peak: jdToLocalIso(e.peak, tz)!,
    ...(e.start !== undefined ? { start: jdToLocalIso(e.start, tz)! } : {}),
    ...(e.end !== undefined ? { end: jdToLocalIso(e.end, tz)! } : {}),
    ...(e.obscuration !== undefined ? { obscuration: round(e.obscuration, 4) } : {}),
  };
}

export function skyEventsFacts(
  args: {
    kind: (typeof EVENT_KINDS)[number];
    from?: MomentInput;
    direction?: "next" | "previous";
    graha?: Graha;
    ingress_of?: "sign" | "nakshatra";
    phase?: "new_moon" | "full_moon";
    latitude?: number;
    longitude?: number;
    options?: OptionsInput;
  },
  nowMs: number,
): SkyEventsResult {
  const { jd: fromJd, tz } = resolveMoment(args.from, 0, nowMs, "from");
  const opts = resolveOptions(args.options);
  const dir: 1 | -1 = args.direction === "previous" ? -1 : 1;
  const fromIso = jdToLocalIso(fromJd, tz)!;

  if (args.kind === "ingress") {
    if (!args.graha) {
      throw new InputError('graha: required for kind "ingress".');
    }
    const division = args.ingress_of ?? "sign";
    const jd = nextIngress(args.graha, fromJd, dir, opts, { lat: 0, lon: 0 }, division);
    if (jd === null) {
      return {
        kind: "ingress",
        from: fromIso,
        ayanamsa: opts.ayanamsa,
        ingress: { graha: args.graha, division, at: null },
      };
    }
    const afterLon = grahaLongitude(args.graha, jd + 0.01, opts);
    return {
      kind: "ingress",
      from: fromIso,
      ayanamsa: opts.ayanamsa,
      ingress: {
        graha: args.graha,
        division,
        at: jdToLocalIso(jd, tz),
        ...(division === "sign"
          ? { enters_sign: signInfo(signOf(afterLon)) }
          : { enters_nakshatra: NAKSHATRAS[nakshatraOf(afterLon)] }),
      },
    };
  }

  if (args.kind === "station") {
    if (!args.graha) {
      throw new InputError('graha: required for kind "station".');
    }
    if (args.graha === "Sun" || args.graha === "Moon") {
      throw new InputError(`graha: ${args.graha} does not turn retrograde; pass Mars, Mercury, Jupiter, Venus or Saturn.`);
    }
    const st = nextStation(args.graha, fromJd, dir, opts);
    return {
      kind: "station",
      from: fromIso,
      ayanamsa: opts.ayanamsa,
      station: st
        ? {
            graha: args.graha,
            at: jdToLocalIso(st.jd, tz),
            turns: st.turns,
            position: positionFromLon(grahaLongitude(args.graha, st.jd, opts)),
          }
        : { graha: args.graha, at: null, turns: null, position: null },
    };
  }

  if (args.kind === "lunation") {
    const phase = args.phase ?? "new_moon";
    const jd = nextLunation(phase === "full_moon" ? 180 : 0, fromJd, dir, opts);
    return {
      kind: "lunation",
      from: fromIso,
      ayanamsa: opts.ayanamsa,
      lunation:
        jd === null
          ? { phase, at: null, sun_position: null, moon_position: null }
          : {
              phase,
              at: jdToLocalIso(jd, tz),
              sun_position: positionFromLon(grahaLongitude("Sun", jd, opts)),
              moon_position: positionFromLon(grahaLongitude("Moon", jd, opts)),
            },
    };
  }

  if ((args.latitude === undefined) !== (args.longitude === undefined)) {
    throw new InputError("Provide both latitude and longitude together for local solar eclipses, or omit both.");
  }
  const hasPlace = args.latitude !== undefined && args.longitude !== undefined;
  const ec = eclipsesAround(fromJd, hasPlace ? { lat: args.latitude!, lon: args.longitude! } : { lat: 0, lon: 0 });
  return {
    kind: "eclipse",
    from: fromIso,
    ayanamsa: opts.ayanamsa,
    eclipse: {
      lunar: { previous: formatEclipse(ec.lunar[0], tz), next: formatEclipse(ec.lunar[1], tz) },
      solar_global: { previous: formatEclipse(ec.solarGlobal[0], tz), next: formatEclipse(ec.solarGlobal[1], tz) },
      ...(hasPlace
        ? {
            solar_local: {
              previous: formatEclipse(ec.solarLocal[0], tz),
              next: formatEclipse(ec.solarLocal[1], tz),
            },
          }
        : {}),
    },
  };
}
