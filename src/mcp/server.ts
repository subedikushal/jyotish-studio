import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import type { Atlases } from "./atlas-node.js";
import { annualFacts, annualInputFields, annualResult } from "./facts/annual.js";
import { ashtakavargaFacts, ashtakavargaInputFields, ashtakavargaResult } from "./facts/ashtakavarga.js";
import { convertDateFacts, convertDateInput, convertDateResult } from "./facts/convert-date.js";
import { dashaFacts, dashaInputFields, dashaResult } from "./facts/dashas.js";
import { divisionalFacts, divisionalInputFields, divisionalResult } from "./facts/divisional.js";
import { grahaDetailsFacts, grahaDetailsInputFields, grahaDetailsResult } from "./facts/graha-details.js";
import { kpFacts, kpInputFields, kpResult } from "./facts/kp.js";
import { kundaliFacts, kundaliResult } from "./facts/kundali.js";
import { listOptionsInput, listOptionsResult, optionsFacts } from "./facts/options.js";
import { matchFacts, matchResult } from "./facts/matching.js";
import { panchangaFacts, panchangaInput, panchangaResult } from "./facts/panchanga.js";
import { placeFacts, searchPlaceInput, searchPlaceResult } from "./facts/places.js";
import { skyEventsFacts, skyEventsInput, skyEventsResult } from "./facts/sky-events.js";
import { specialPointsFacts, specialPointsInputFields, specialPointsResult } from "./facts/special-points.js";
import { strengthsFacts, strengthsInputFields, strengthsResult } from "./facts/strengths.js";
import { transitsFacts, transitsInputFields, transitsResult } from "./facts/transits.js";
import { yogaFacts, yogaInputFields, yogaResult } from "./facts/yogas.js";
import { InputError, result } from "./format.js";
import { birthSchema, optionsSchema, resolveChart, unixMsToJd } from "./input.js";

export interface Deps {
  now: () => number;
  loadAtlases: () => Atlases;
}

export const INSTRUCTIONS =
  "Jyotish Studio calculates Vedic (sidereal) kundalis. It returns calculated facts and does not interpret them. Take every position, house, period and yoga from these tools and never work one out yourself. Start with get_kundali, which needs the date, the clock time and the place of birth; if the place is given by name, call search_place first for its coordinates and time zone, and ask for the birth time when it is missing. Pass the same birth object to every later tool. Defaults: True Chitrapaksha ayanamsa, mean nodes, whole-sign houses counted from the lagna. Signs and houses are numbered 1 to 12, Aries being sign 1. Times are local to the birth's UTC offset unless a field says otherwise.";

export const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

function run<T extends Record<string, unknown>>(toolName: string, fn: () => T) {
  try {
    return result(fn());
  } catch (err) {
    if (!(err instanceof InputError)) {
      console.error(`[mcp] ${toolName}: ${err instanceof Error ? err.message : String(err)}`);
    }
    throw err;
  }
}

export function buildServer(deps: Deps): McpServer {
  const server = new McpServer(
    { name: "jyotish-studio", title: "Jyotish Studio", version: "1.0.0" },
    { instructions: INSTRUCTIONS, maxToolInputElements: 300 },
  );

  server.registerTool(
    "search_place",
    {
      title: "Search places",
      description: "Searches world cities and every populated place in Nepal, returning coordinates, elevation and IANA time zone.",
      inputSchema: searchPlaceInput,
      outputSchema: searchPlaceResult,
      annotations: READ_ONLY,
    },
    async (args) => run("search_place", () => placeFacts(deps.loadAtlases(), args)),
  );

  server.registerTool(
    "convert_date",
    {
      title: "Convert Bikram Sambat and Gregorian date",
      description: "Converts a date between Bikram Sambat (B.S. 1901 to 2199) and the Gregorian calendar, with the B.S. month name and weekday.",
      inputSchema: convertDateInput,
      outputSchema: convertDateResult,
      annotations: READ_ONLY,
    },
    async (args) => run("convert_date", () => convertDateFacts(args)),
  );

  server.registerTool(
    "list_options",
    {
      title: "List supported options",
      description: "Lists the 49 dasha systems, 23 divisional charts (vargas), or 22 ayanamsa ids supported by the calculation tools.",
      inputSchema: listOptionsInput,
      outputSchema: listOptionsResult,
      annotations: READ_ONLY,
    },
    async (args) => run("list_options", () => optionsFacts(args)),
  );

  server.registerTool(
    "get_kundali",
    {
      title: "Janma kundali",
      description: "Calculates janma details, lagna and nine graha placements (dignity, combustion, retrograde, navamsa, house lordships), twelve houses, Vimsottari dasha, Mangal dosha, Kaal Sarpa and Saturn from the Moon.",
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional() }),
      outputSchema: kundaliResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_kundali", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return kundaliFacts(chart, unixMsToJd(deps.now()), approximate);
      }),
  );

  server.registerTool(
    "get_divisional_charts",
    {
      title: "Divisional charts (vargas)",
      description: "Computes one to six divisional charts (D-1 to D-144) from the lagna or the Moon, returning each house's sign and occupants and each body's placement and dignity.",
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional(), ...divisionalInputFields }),
      outputSchema: divisionalResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_divisional_charts", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return divisionalFacts(chart, args, approximate);
      }),
  );

  server.registerTool(
    "get_dasha_periods",
    {
      title: "Dasha periods",
      description: "Computes running dasha periods at a moment (up to 6 levels) or a timeline in a date window (up to 3 levels, max 300 periods) for any of the 49 dasha systems. Chara dasa (Rangacharya) depends on birth.gender.",
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional(), ...dashaInputFields }),
      outputSchema: dashaResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_dasha_periods", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return dashaFacts(chart, args, deps.now(), approximate);
      }),
  );

  server.registerTool(
    "get_yogas",
    {
      title: "Yogas of a kundali",
      description: "Finds yogas formed in the rasi chart or a divisional chart, each with its category, classical rule and forming grahas. Mahabhagya yoga depends on birth.gender.",
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional(), ...yogaInputFields }),
      outputSchema: yogaResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_yogas", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return yogaFacts(chart, args, approximate);
      }),
  );

  server.registerTool(
    "get_graha_details",
    {
      title: "Graha details and factors",
      description: "Returns selected graha factors: sidereal longitudes, latitudes and speeds, relationships, graha/rasi/sphuta aspects, chara karakas, avasthas, combustion, planetary war, mrityu bhaga, pushkara, marana karaka sthana and argala.",
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional(), ...grahaDetailsInputFields }),
      outputSchema: grahaDetailsResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_graha_details", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return grahaDetailsFacts(chart, args, approximate);
      }),
  );

  server.registerTool(
    "get_special_points",
    {
      title: "Special points of a kundali",
      description: "Returns selected special points: special lagnas and varnadas, upagrahas, Prasna Marga sphutas, bhava and graha arudhas, 36 sahamas, special taras, Brahma/Rudra/Maheswara, yogi planets, 22nd drekkana and 64th navamsa.",
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional(), ...specialPointsInputFields }),
      outputSchema: specialPointsResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_special_points", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return specialPointsFacts(chart, args, approximate);
      }),
  );

  server.registerTool(
    "get_strengths",
    {
      title: "Shadbala, bhava bala and vimsopaka",
      description: "Calculates Shadbala (all six strengths, rupas, required minimum, ratio, ishta and kashta phala), bhava bala of the twelve houses, and vimsopaka bala with vaiseshikamsa counts.",
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional(), ...strengthsInputFields }),
      outputSchema: strengthsResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_strengths", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return strengthsFacts(chart, args, approximate);
      }),
  );

  server.registerTool(
    "get_ashtakavarga",
    {
      title: "Ashtakavarga bindus and pindas",
      description: "Calculates bhinna ashtakavarga (seven planets and lagna by sign), sarvashtakavarga by sign and by house, sodhita reductions, sodhya pindas, and optionally the prastara contributor table.",
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional(), ...ashtakavargaInputFields }),
      outputSchema: ashtakavargaResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_ashtakavarga", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return ashtakavargaFacts(chart, args, approximate);
      }),
  );

  server.registerTool(
    "get_transits",
    {
      title: "Transits (gochara) and Sade Sati",
      description: "Calculates graha transits against a natal chart (houses from lagna and Moon, tara, bindus, SAV, gochara favourability, vedha, murthi), Saturn's current phase, and Sade Sati / dhaiya spans within 30 years.",
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional(), ...transitsInputFields }),
      outputSchema: transitsResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_transits", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return transitsFacts(chart, args, deps.now(), approximate);
      }),
  );

  server.registerTool(
    "get_annual_chart",
    {
      title: "Annual return chart (Tajaka and pravesha)",
      description: "Calculates a Tajaka solar return chart (muntha, Tajaka strengths, Patyayini and Mudda dashas) or a Tithi, Nakshatra or Yoga Pravesha chart for a completed age or date.",
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional(), ...annualInputFields }),
      outputSchema: annualResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_annual_chart", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return annualFacts(chart, args, deps.now(), approximate);
      }),
  );

  server.registerTool(
    "get_panchanga",
    {
      title: "Daily panchanga",
      description: "Calculates daily panchanga for 1 to 7 days at a place (no birth needed): weekday, B.S. date, sunrise/sunset, moonrise/moonset, tithis, nakshatras, yogas, karanas with end times, Rahu/Gulika/Yamaganda kalas, Sun/Moon signs and amanta lunar month.",
      inputSchema: panchangaInput,
      outputSchema: panchangaResult,
      annotations: READ_ONLY,
    },
    async (args) => run("get_panchanga", () => panchangaFacts(args, deps.now())),
  );

  server.registerTool(
    "get_kp",
    {
      title: "KP cusps and sub-lords",
      description: 'Calculates the twelve house cusps and nine grahas with sign lord, star lord, sub lord and sub-sub lord using the chart ayanamsa (options.ayanamsa "kp" gives Krishnamurti ayanamsa).',
      inputSchema: z.object({ birth: birthSchema, options: optionsSchema.optional(), ...kpInputFields }),
      outputSchema: kpResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("get_kp", () => {
        const { chart, approximate } = resolveChart(args.birth, args.options);
        return kpFacts(chart, args, approximate);
      }),
  );

  server.registerTool(
    "match_kundalis",
    {
      title: "Ashtakoota marriage matching",
      description: "Computes Ashtakoota marriage compatibility from bride and groom births: the 36-point guna score read from the traditional table (which can differ from the sum of the kootas), the eight kootas with points, maximum and basis, rashi, nakshatra, pada, traits and Mangal dosha placements.",
      inputSchema: z.object({ bride: birthSchema, groom: birthSchema, options: optionsSchema.optional() }),
      outputSchema: matchResult,
      annotations: READ_ONLY,
    },
    async (args) =>
      run("match_kundalis", () => {
        const bride = resolveChart(args.bride, args.options, "bride");
        const groom = resolveChart(args.groom, args.options, "groom");
        return matchFacts(bride.chart, groom.chart, bride.approximate, groom.approximate);
      }),
  );

  server.registerTool(
    "find_sky_events",
    {
      title: "Find astronomical and sky events",
      description: "Finds the next or previous sidereal sign or nakshatra ingress of a graha, planetary retrograde or direct station, new or full moon, or solar and lunar eclipses around a date.",
      inputSchema: skyEventsInput,
      outputSchema: skyEventsResult,
      annotations: READ_ONLY,
    },
    async (args) => run("find_sky_events", () => skyEventsFacts(args, deps.now())),
  );

  return server;
}
