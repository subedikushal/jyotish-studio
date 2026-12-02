# Jyotish Studio

[![CI](https://github.com/subedikushal/jyotish-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/subedikushal/jyotish-studio/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

**An open-source kundali and chart workbench for astrologers, with an MCP server that connects its calculations to the AI agent you already use.**

Jyotish Studio draws the janma kundali and every table an astrologer works from (graha positions, divisional charts, houses, 49 dasha systems, yogas, strengths, ashtakavarga, transits, annual charts, panchanga) and writes a cheena in Devanagari, ready to print. It runs entirely in the browser.

It calculates; it does not interpret. Every page states the chart and leaves the reading to the astrologer. When you want help with the reading, connect Claude, ChatGPT, Codex, Cursor, Gemini CLI or any other MCP client to the site's [Model Context Protocol](https://modelcontextprotocol.io/) server. Your agent then asks Jyotish Studio for the exact facts of a chart and does the interpretation itself, on your own subscription, instead of guessing positions and periods on its own.

**Try it:** [jyotish-studio-one.vercel.app](https://jyotish-studio-one.vercel.app) · MCP address: `https://jyotish-studio-one.vercel.app/mcp`

![The kundali page for a sample birth: lagna, rashi, nakshatra and running dasha, the lagna, chandra and navamsa kundalis in the North Indian diamond style, the graha positions and the birth panchanga](docs/images/02-kundali.png)

## Why it is built this way

Language models are good at discussing a chart and poor at calculating one: asked for a lagna or a running dasha, they produce confident numbers that are often wrong. Jyotish Studio splits the work along that line.

```
 Astrologer ──► Web interface ─┐
                               ├─► Calculation engine (TypeScript, no network)
 AI agent  ──► MCP server  ────┘        positions · vargas · dashas · yogas · strengths · panchanga
     │
     └── interprets the facts it receives, in the conversation with you
```

- The **calculation engine** (`src/engine`) is one pure TypeScript library, checked against Swiss Ephemeris and against Jagannatha Hora's output table by table.
- The **web interface** (`src/ui`) is for the astrologer: charts drawn as they are drawn in Nepal and North India (or in the South and East Indian styles), every table, and the cheena.
- The **MCP server** (`api/mcp.ts`, `src/mcp`) gives an AI agent the same numbers through 17 read-only tools. It returns facts only, never a reading, a rating or a prediction, so the interpretation stays with you and the agent you choose.

## A worked example

Maya Thapa is made up for this example: born on 9 March 1992 (26 Falgun 2048 B.S.) at 05:45 in Bharatpur, Chitwan, Nepal. The screenshots below are her chart as the site draws it, and the JSON is what the MCP server returns for the same birth. `tools/readme-screenshots.mjs` takes these screenshots again from a running build.

### 1. The astrologer enters the birth

The date can be typed in A.D. or Bikram Sambat; the form shows the other calendar as you type. The place search covers every town and village of Nepal and 34,000 cities worldwide, and brings its coordinates and the clock that was in force there, so the time zone never has to be looked up by hand.

![The birth form with the name, gender, date, time and the place Bharatpur, Chitwan chosen from the atlas](docs/images/01-birth-form.png)

### 2. The chart and its working tables

The kundali page (shown at the top of this README) gives the lagna, rashi, nakshatra, name syllable and running dasha at a glance, the three kundalis, the graha positions and the birth panchanga. Every other table an astrologer works from is one click away in the sidebar: the Vimsottari mahadashas with the houses each lord rules and occupies and the running period marked, the twelve houses with their lords, occupants, aspects and SAV, and all 23 divisional charts.

![The Vimsottari dasha page: a timeline of the mahadashas by age with the present marked, and the table of mahadashas with dates, ages, the houses each lord rules and where it is placed](docs/images/03-vimsottari-dasha.png)

<p>
  <img src="docs/images/04-houses.png" width="49%" alt="The houses page: for each of the twelve houses its bhava, sign, lord, where the lord is placed and its dignity, the occupants, the grahas aspecting it and its sarvashtakavarga points">
  <img src="docs/images/05-divisional-charts.png" width="49%" alt="The divisional charts page: the first eight vargas drawn as diamond kundalis">
</p>

### 3. The cheena, ready to print

The janma patrika is written in Nepali in the form used in Nepal: the eras, the five limbs of the panchanga with the time each ends, ishta kala and bhayat in ghatis and palas, the avakahada chakra and three kundalis, followed by pages of graha positions, houses and dashas. It prints on A4 or saves as PDF. The whole interface can also be switched to Nepali with one button.

<p>
  <img src="docs/images/06-cheena.png" width="40%" alt="The first page of the cheena in Devanagari, with the invocation, the birth sentence, the birth details, the panchanga, the avakahada chakra and the lagna, chandra and navamsa kundalis">
  <img src="docs/images/07-kundali-nepali.png" width="58%" alt="The kundali page with the interface and the chart letters in Nepali">
</p>

### 4. The same chart, read with an AI agent

With the connector added to Claude, ChatGPT, Codex or any other MCP client, the astrologer can ask in plain words:

> Maya Thapa was born on 9 March 1992 at 5:45 in the morning in Bharatpur, Chitwan. Which dasha is she running now, and what in her chart bears on it?

The agent does not work out the chart itself. It calls `search_place` for Bharatpur's coordinates and time zone, then `get_kundali`, and receives the facts (an excerpt of the real response, taken on 2 December 2026):

```json
{
  "chart": { "local": "1992-03-09T05:45:00+05:45", "ayanamsa": "trueChitra", "nodes": "mean" },
  "janma": {
    "lagna": { "sign": "Aquarius", "sign_number": 11, "lord": "Saturn" },
    "rashi": { "sign": "Aries", "sign_number": 1, "lord": "Mars" },
    "nakshatra": "Bharani", "pada": 1, "tithi": "Sukla Panchami", "yoga": "Indra", "gana": "Manushya", "nadi": "Madhya"
  },
  "placements": [
    { "id": "Mars", "sign": "Capricorn", "dms": "21° 30′ 07″", "nakshatra": "Sravana", "pada": 4, "house": 12, "dignity": "Exalted", "rules_houses": [3, 10] },
    { "id": "Saturn", "sign": "Capricorn", "dms": "19° 59′ 50″", "nakshatra": "Sravana", "pada": 3, "house": 12, "dignity": "Own sign", "rules_houses": [1, 12] },
    { "id": "Jupiter", "sign": "Leo", "dms": "14° 46′ 24″", "house": 7, "retrograde": true, "dignity": "Neutral", "rules_houses": [2, 11] }
  ],
  "vimsottari": {
    "running": [
      { "level_name": "Mahadasa", "lord": "Mars", "start": "2023-07-03T07:58:16+05:45", "end": "2030-07-03T02:54:19+05:45" },
      { "level_name": "Antardasa", "lord": "Saturn", "start": "2025-11-24T06:08:55+05:45", "end": "2027-01-01T21:26:19+05:45" },
      { "level_name": "Pratyantardasa", "lord": "Jupiter", "start": "2026-11-10T10:09:55+05:45", "end": "2027-01-01T21:26:19+05:45" }
    ]
  },
  "doshas": {
    "mangal_dosha": [
      { "from": "Lagna", "house": 12, "present": true },
      { "from": "Moon", "house": 10, "present": false },
      { "from": "Venus", "house": 12, "present": true }
    ],
    "kaal_sarpa": { "present": false },
    "saturn_from_moon": { "sign": "Pisces", "house": 12, "phase": "Sade Sati", "part": "first" }
  }
}
```

These are the same numbers the astrologer sees on the site. The interpretation happens in the conversation: the agent can discuss the Mars–Saturn period with both lords exalted or in their own sign in the 12th house, the first phase of Sade Sati and the Mangal dosha counted from the lagna and Venus, and can call `get_dasha_periods`, `get_transits`, `get_yogas` or `get_strengths` for more. The astrologer checks every figure it cites against the chart on screen, and the reading stays theirs to judge.

## For astrologers

- **Kundali:** lagna and the nine grahas with nakshatra, pada, dignity, combustion, retrogression and house lordship; outer planets, eight special lagnas, eleven upagrahas and the Prasna Marga sphutas on request.
- **Divisional charts:** 23 vargas from D-1 to D-144 with their classical variants, custom D-n and D-m×n, and the D-150 nadyamsas.
- **Dashas:** 49 systems to six levels, among them Vimsottari, Ashtottari, Yogini, Kalachakra (seven methods), Narayana, Chara (three authorities), Sudasa, Shoola, Drigdasa and Moola, with seven definitions of the year.
- **Jaimini and Parasari factors:** aspects (graha, rasi, sphuta drishti), argala, arudhas, chara karakas, avasthas, sahamas, taras, graha yuddha, mrityu bhaga and pushkara.
- **Strengths:** shadbala, bhava bala, ishta and kashta phala, vimsopaka, vaiseshikamsa, ashtakavarga with sodhana and pindas, and the Tajaka strengths.
- **Yogas:** about 190 conditions in ten groups, each with its rule and the grahas that form it.
- **Time:** transits with tara, vedha and murthi; Sade Sati and dhaiya with their dates; Tajaka annual charts with muntha, Patyayini and Mudda dashas; Tithi, Nakshatra and Yoga Pravesha; KP sub-lords; ingress, station, lunation and eclipse searches.
- **Panchanga:** of the moment and of each day, with hora, choghadiya and the inauspicious kalas.
- **Matching:** ashtakoota guna milan with each koota's basis and the Mangal dosha placements.
- **Cheena:** the janma patrika in the form used in Nepal, in Nepali, on A4 pages to print or save as PDF.
- **Made for Nepal and India:** dates in Bikram Sambat or A.D., an atlas of 34,000 world cities and every populated place of Nepal (about 85,000), 23 ayanamsas, and the whole interface in English or Nepali.
- **Your files stay yours:** kundalis are kept in your browser, can be exported as JSON, and are read and written as `.jhd` files.

## Connect your AI agent (MCP)

The server speaks Streamable HTTP and needs no account, key or sign-in. Replace the address below with your own deployment's if you host one.

**Claude Code**

```bash
claude mcp add --transport http jyotish --scope user https://jyotish-studio-one.vercel.app/mcp
```

**Codex**

```bash
codex mcp add jyotish --url https://jyotish-studio-one.vercel.app/mcp
```

**Gemini CLI**

```bash
gemini mcp add --transport http --scope user jyotish https://jyotish-studio-one.vercel.app/mcp
```

**Cursor** (`~/.cursor/mcp.json`)

```json
{ "mcpServers": { "jyotish": { "url": "https://jyotish-studio-one.vercel.app/mcp" } } }
```

**Claude (web, desktop and mobile):** Customize → Connectors → Add custom connector, enter the address, and choose "No sign in". **ChatGPT** (Business, Enterprise and Edu workspaces): an admin adds it as a custom MCP server. The site's "MCP connector" page lists the steps for every client, including VS Code and Antigravity.

Then ask in your own words: *"Make my kundali: born 15 Baishakh 2050 B.S., 6:20 in the morning, Pokhara"*, *"Which dasha am I in now, and when does it end?"*, *"What is today's tithi in Kathmandu?"*

### Tools

| Tool | What it returns |
| --- | --- |
| `search_place` | Coordinates, elevation and time zone of a world city or any populated place in Nepal |
| `convert_date` | A date converted between Bikram Sambat and Gregorian |
| `list_options` | The supported dasha systems, divisional charts and ayanamsas |
| `get_kundali` | Janma details, lagna, graha placements, houses, Vimsottari dasha, Mangal dosha, Kaal Sarpa, Sade Sati |
| `get_divisional_charts` | One to six vargas with houses, occupants and dignities |
| `get_dasha_periods` | The running periods of any of the 49 dashas, or a timeline between two dates |
| `get_yogas` | Yogas in the rasi or a divisional chart, with rule and forming grahas |
| `get_graha_details` | Longitudes, speeds, relationships, aspects, karakas, avasthas, combustion, war, argala |
| `get_special_points` | Special lagnas, upagrahas, sphutas, arudhas, sahamas, special taras |
| `get_strengths` | Shadbala, bhava bala, vimsopaka |
| `get_ashtakavarga` | Bhinna and sarva ashtakavarga, sodhana, pindas |
| `get_transits` | Transits against the natal chart, Saturn's phase, Sade Sati and dhaiya spans |
| `get_annual_chart` | Tajaka solar return or Tithi, Nakshatra or Yoga Pravesha chart |
| `get_panchanga` | Daily panchanga for one to seven days at a place |
| `get_kp` | KP cusps and sub-lords |
| `match_kundalis` | Ashtakoota matching of two births |
| `find_sky_events` | Ingresses, stations, lunations and eclipses around a date |

### Privacy

The website sends nothing you enter anywhere: every calculation happens in your browser. When you use the MCP connector, your AI app sends the birth date, time and place (and the gender, if you give it) to the server, which calculates the answer and keeps nothing; no name is asked for. Your AI provider sees those details as part of your conversation, under its own terms.

## Run it yourself

You need Node 22.12 or later (below 27).

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server for the web interface |
| `npm test` | Engine, interface-helper and MCP tests (about 20 seconds) |
| `npm run lint` | Lints with [oxlint](https://oxc.rs/) |
| `npm run build` | Both type checks, the MCP smoke test, and the static site in `dist/` |
| `npm run check` | Everything CI runs: lint, tests and build |
| `node tools/mcp-serve.mjs` | Serves the MCP server locally at `http://127.0.0.1:4174/mcp` |

### Deploy

The site is static files in `dist/`, and `api/mcp.ts` is a single Node serverless function served at `/mcp` (`vercel.json`). It needs no environment variables, database or secrets. On [Vercel](https://vercel.com/), import the repository and keep the detected settings (framework Vite, build command `npm run build`, output directory `dist`). If your endpoint is public, put a rate limit in front of `/mcp` (see `SECURITY.md`).

### Repository layout

| Path | Contents |
| --- | --- |
| `src/engine/` | The calculation library: astronomy, charts, vargas, dashas, yogas, strengths, panchanga, cheena data. No DOM, no network |
| `src/places/` | Place search and time zones, shared by the site and the server |
| `src/ui/` | The React interface, with its English–Nepali translation layer in `src/ui/i18n/` |
| `src/mcp/`, `api/mcp.ts` | The MCP server and its Vercel entry point |
| `tests/` | Vitest suites, the Swiss Ephemeris oracle and reference values |
| `tools/` | Atlas and calendar builders, the MCP and UI checks, the comparison with the reference program |
| `AGENTS.md` | Conventions and checks in full, for contributors and coding agents |

## Accuracy

- Planetary positions come from [astronomy-engine](https://github.com/cosinekitty/astronomy) and are tested against Swiss Ephemeris reference values (`tests/astro.test.ts`); planets agree with Jagannatha Hora within 10″.
- The astrological rules follow the default options of Jagannatha Hora 8.0 by P. V. R. Narasimha Rao and were compared with its output on about 12,000 tables: 18 charts with all 49 dashas, 60 option variants, Tajaka and pravesha charts, transits, 864 matching pairs and a month of panchanga. Where that program's arithmetic departs from the classical rule, the site follows the classical rule and says so in the code; `AGENTS.md` lists each case.
- Bikram Sambat dates come from published calendars for B.S. 1975 to 2083 (1918 to 2027); dates outside that range are projections and are marked `BS*`.

## Contributing

Contributions from astrologers and developers are welcome: corrections with their sources, new rules from the classical texts, translations, and fixes. Read `CONTRIBUTING.md` first. Report security problems privately as described in `SECURITY.md`. Everyone taking part follows the `CODE_OF_CONDUCT.md`.

## Credits and licence

Jyotish Studio is released under the [MIT licence](LICENSE). It is an independent work and is not affiliated with Jagannatha Hora or its author. Places are from [GeoNames](https://www.geonames.org/) (CC BY 4.0); fonts are Inter, Fraunces and Noto Serif Devanagari (SIL Open Font License); the nadyamsa names are from A. V. Raveendran, "A ready reckoner for names and Rasis of Nadi Amsas", *International Journal of Jyotish Research* 10(2), 2025. `THIRD_PARTY_NOTICES.md` lists every third-party work and its licence.
