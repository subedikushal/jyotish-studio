import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { SIGN_ABBR, SIGNS } from "../src/engine/base.js";
import { DASA_SYSTEMS } from "../src/engine/dasas.js";
import { createHandler } from "../src/mcp/handler.js";
import { loadAtlases } from "../src/mcp/atlas-node.js";
import { formatOffset } from "../src/mcp/format.js";

const FIXED_NOW = Date.UTC(2026, 2, 27, 6, 49, 0);
const URL_ENDPOINT = new URL("https://jyotish.test/mcp");

async function makeClient() {
  const handler = createHandler({ now: () => FIXED_NOW, loadAtlases });
  const transport = new StreamableHTTPClientTransport(URL_ENDPOINT, {
    fetch: (input, init) => handler.fetch(new Request(input, init)),
  });
  const client = new Client(
    { name: "jyotish-facts-test", version: "1.0.0" },
    { versionNegotiation: { mode: "auto" } },
  );
  await client.connect(transport);
  return { client, transport };
}

describe("MCP input resolution: time zones and calendars", () => {
  it("resolves Asia/Kathmandu to +5:30 in 1985 and +5:45 in 1990, and New York DST in July", async () => {
    const { client, transport } = await makeClient();

    const ktm85 = await client.callTool({
      name: "get_kundali",
      arguments: {
        birth: { date: "1985-06-15", time: "12:00", time_zone: "Asia/Kathmandu", latitude: 27.7, longitude: 85.3 },
      },
    });
    expect(ktm85.isError).toBeFalsy();
    expect((ktm85.structuredContent as { chart: { utc_offset_hours: number; local: string } }).chart).toMatchObject({
      utc_offset_hours: 5.5,
      local: "1985-06-15T12:00:00+05:30",
    });

    const ktm90 = await client.callTool({
      name: "get_kundali",
      arguments: {
        birth: { date: "1990-06-15", time: "12:00", time_zone: "Asia/Kathmandu", latitude: 27.7, longitude: 85.3 },
      },
    });
    expect(ktm90.isError).toBeFalsy();
    expect((ktm90.structuredContent as { chart: { utc_offset_hours: number; local: string } }).chart).toMatchObject({
      utc_offset_hours: 5.75,
      local: "1990-06-15T12:00:00+05:45",
    });

    const nycJul = await client.callTool({
      name: "get_kundali",
      arguments: {
        birth: { date: "2020-07-04", time: "15:00", time_zone: "America/New_York", latitude: 40.7128, longitude: -74.006 },
      },
    });
    expect(nycJul.isError).toBeFalsy();
    expect((nycJul.structuredContent as { chart: { utc_offset_hours: number; local: string } }).chart).toMatchObject({
      utc_offset_hours: -4,
      local: "2020-07-04T15:00:00-04:00",
    });

    // Pre-standard-time Kathmandu (local mean time +05:41:16): seconds are preserved in the offset.
    const ktm1900 = await client.callTool({
      name: "get_kundali",
      arguments: {
        birth: { date: "1900-06-01", time: "12:34", time_zone: "Asia/Kathmandu", latitude: 27.7, longitude: 85.3 },
      },
    });
    expect(ktm1900.isError).toBeFalsy();
    expect((ktm1900.structuredContent as { chart: { local: string; utc: string } }).chart).toMatchObject({
      local: "1900-06-01T12:34:00+05:41:16",
      utc: "1900-06-01T06:52:44Z",
    });

    expect(formatOffset(5.75)).toBe("+05:45");
    expect(formatOffset(-4)).toBe("-04:00");
    expect(formatOffset(0)).toBe("+00:00");

    await transport.close();
  });

  it("produces the same chart from a Bikram Sambat date as from its Gregorian date and flags approximate years", async () => {
    const { client, transport } = await makeClient();

    // 13 Chaitra 2082 B.S. === 27 March 2026 A.D. (verified)
    const ad = await client.callTool({
      name: "get_kundali",
      arguments: {
        birth: { date: "2026-03-27", time: "12:34", time_zone: "Asia/Kathmandu", latitude: 27.7365, longitude: 85.3364 },
      },
    });
    const bs = await client.callTool({
      name: "get_kundali",
      arguments: {
        birth: { date: "2082-12-13", calendar: "bikram_sambat", time: "12:34", time_zone: "Asia/Kathmandu", latitude: 27.7365, longitude: 85.3364 },
      },
    });
    expect(ad.isError).toBeFalsy();
    expect(bs.isError).toBeFalsy();
    expect(bs.structuredContent).toEqual(ad.structuredContent);

    // 2090 B.S. is outside BS_VERIFIED (1975..2083) and should report approximate: true
    const approx = await client.callTool({
      name: "get_kundali",
      arguments: {
        birth: { date: "2090-01-01", calendar: "bikram_sambat", time: "06:00", time_zone: "Asia/Kathmandu", latitude: 27.7, longitude: 85.3 },
      },
    });
    expect(approx.isError).toBeFalsy();
    expect((approx.structuredContent as { chart: { approximate?: boolean } }).chart.approximate).toBe(true);

    await transport.close();
  });
});

describe("MCP reference and helper tools", () => {
  it("search_place finds Nepal villages and world cities with coordinates and time zones", async () => {
    const { client, transport } = await makeClient();

    const pokhara = await client.callTool({
      name: "search_place",
      arguments: { query: "pokhara, kaski", limit: 3 },
    });
    expect(pokhara.isError).toBeFalsy();
    const pData = pokhara.structuredContent as { matches: { name: string; detail: string; country: string; time_zone: string; latitude: number; longitude: number }[]; source: string };
    expect(pData.matches.length).toBeGreaterThan(0);
    expect(pData.matches.length).toBeLessThanOrEqual(3);
    expect(pData.matches[0]).toMatchObject({
      name: "Pokhara",
      country: "Nepal",
      time_zone: "Asia/Kathmandu",
    });
    expect(pData.matches[0].detail).toContain("Kaski district");
    expect(pData.matches[0].detail.startsWith(",")).toBe(false);
    expect(pData.source).toContain("GeoNames");

    const delhi = await client.callTool({
      name: "search_place",
      arguments: { query: "new delhi" },
    });
    expect(delhi.isError).toBeFalsy();
    expect((delhi.structuredContent as { matches: { name: string; country: string; time_zone: string }[] }).matches[0]).toMatchObject({
      name: "New Delhi",
      country: "India",
      time_zone: "Asia/Kolkata",
    });

    await transport.close();
  });

  it("convert_date converts both ways with month name, weekday and approximate flag", async () => {
    const { client, transport } = await makeClient();

    const fromBs = await client.callTool({
      name: "convert_date",
      arguments: { date: "2082-12-13", from: "bikram_sambat" },
    });
    expect(fromBs.isError).toBeFalsy();
    expect(fromBs.structuredContent).toEqual({
      gregorian: "2026-03-27",
      bikram_sambat: "2082-12-13",
      bs_month_name: "Chaitra",
      weekday: "Friday",
      approximate: false,
    });

    const fromAd = await client.callTool({
      name: "convert_date",
      arguments: { date: "1995-08-31", from: "gregorian" },
    });
    expect(fromAd.isError).toBeFalsy();
    expect(fromAd.structuredContent).toEqual({
      gregorian: "1995-08-31",
      bikram_sambat: "2052-05-15",
      bs_month_name: "Bhadra",
      weekday: "Thursday",
      approximate: false,
    });

    const bad = await client.callTool({
      name: "convert_date",
      arguments: { date: "2081-11-30", from: "bikram_sambat" },
    });
    expect(bad.isError).toBe(true);

    await transport.close();
  });

  it("list_options returns 49 dasha systems, 23 divisional charts and 22 ayanamsas", async () => {
    const { client, transport } = await makeClient();

    const dasas = await client.callTool({ name: "list_options", arguments: { kind: "dasha_systems" } });
    expect(dasas.isError).toBeFalsy();
    const dData = dasas.structuredContent as { dasha_systems: { id: string; name: string; group: string; note: string }[] };
    expect(dData.dasha_systems).toHaveLength(49);
    expect(dData.dasha_systems.find((d) => d.id === "vimsottari")).toMatchObject({ name: "Vimsottari dasa", group: "Nakshatra" });

    const vargas = await client.callTool({ name: "list_options", arguments: { kind: "divisional_charts" } });
    expect(vargas.isError).toBeFalsy();
    const vData = vargas.structuredContent as { divisional_charts: { division: number; name: string; signifies: string }[] };
    expect(vData.divisional_charts).toHaveLength(23);
    expect(vData.divisional_charts.find((v) => v.division === 9)).toMatchObject({ name: "Navamsa" });

    const ayans = await client.callTool({ name: "list_options", arguments: { kind: "ayanamsas" } });
    expect(ayans.isError).toBeFalsy();
    const aData = ayans.structuredContent as { ayanamsas: { id: string; name: string }[] };
    expect(aData.ayanamsas).toHaveLength(22);
    expect(aData.ayanamsas.some((a) => a.id === "customStar")).toBe(false);
    expect(aData.ayanamsas.some((a) => a.id === "trueChitra")).toBe(true);

    await transport.close();
  });
});

describe("get_kundali", () => {
  it("matches known constants for India's 1947 chart and the sample kundali", async () => {
    const { client, transport } = await makeClient();

    const india = await client.callTool({
      name: "get_kundali",
      arguments: {
        birth: {
          date: "1947-08-15",
          time: "00:00:01",
          utc_offset: 5.5,
          latitude: 28 + 40 / 60,
          longitude: 77 + 13 / 60,
        },
      },
    });
    expect(india.isError).toBeFalsy();
    const idata = india.structuredContent as {
      janma: {
        lagna: { sign: string; sign_number: number; lord: string };
        rashi: { sign: string; sign_number: number; lord: string };
        nakshatra: string;
        pada: number;
        nakshatra_lord: string;
        name_syllable: string;
        tithi: string;
        paksha: string;
        weekday: string;
        day_birth: boolean;
      };
      placements: { id: string; sign: string; sign_number: number; house: number; nakshatra: string; pada: number }[];
      houses: { house: number; sign: string; sign_number: number; occupants: string[]; ashtakavarga_points: number }[];
      doshas: {
        mangal_dosha: { from: string; house: number; present: boolean }[];
        kaal_sarpa: { present: boolean; side: string | null };
      };
    };
    expect(idata.janma).toMatchObject({
      lagna: { sign: "Taurus", sign_number: 2, lord: "Venus" },
      rashi: { sign: "Cancer", sign_number: 4, lord: "Moon" },
      nakshatra: "Pushya",
      pada: 1,
      nakshatra_lord: "Saturn",
      name_syllable: "Hu",
      tithi: "Krishna Trayodasi",
      paksha: "Krishna",
      weekday: "Thursday",
      day_birth: false,
    });
    expect(idata.placements).toHaveLength(10);
    expect(idata.placements.find((p) => p.id === "Moon")).toMatchObject({
      sign: "Cancer",
      sign_number: 4,
      house: 3,
      nakshatra: "Pushya",
      pada: 1,
    });
    expect(idata.houses).toHaveLength(12);
    expect(idata.houses[2].occupants).toEqual(["Sun", "Moon", "Mercury", "Venus", "Saturn"]);
    expect(idata.houses.reduce((sum, h) => sum + h.ashtakavarga_points, 0)).toBe(337);
    expect(idata.doshas.kaal_sarpa).toEqual({ present: true, side: "from Rahu to Ketu" });
    expect(idata.doshas.mangal_dosha).toEqual([
      { from: "Lagna", house: 2, present: true },
      { from: "Moon", house: 12, present: true },
      { from: "Venus", house: 12, present: true },
    ]);

    const sample = await client.callTool({
      name: "get_kundali",
      arguments: {
        birth: {
          date: "2026-03-27",
          time: "12:34",
          time_zone: "Asia/Kathmandu",
          latitude: 27.7365,
          longitude: 85.3364,
          altitude_m: 1343,
        },
      },
    });
    expect(sample.isError).toBeFalsy();
    const sText = (sample.content as { type: string; text: string }[])[0].text;
    expect(sText.length).toBeLessThan(10_000);
    const sdata = sample.structuredContent as {
      janma: { lagna: { sign: string; sign_number: number } };
      placements: { id: string; sign: string; house: number }[];
      vimsottari: { running: { level: number; lord: string }[]; mahadashas: { lord: string }[] };
    };
    expect(sdata.janma.lagna).toMatchObject({ sign: "Gemini", sign_number: 3 });
    expect(sdata.placements.find((p) => p.id === "Sun")).toMatchObject({ sign: "Pisces", house: 10 });
    expect(sdata.placements.find((p) => p.id === "Moon")).toMatchObject({ sign: "Cancer", house: 2 });
    expect(sdata.vimsottari.mahadashas.length).toBeGreaterThanOrEqual(9);
    expect(sdata.vimsottari.running).toHaveLength(3);

    await transport.close();
  });
});

describe("get_divisional_charts", () => {
  it("computes D-1, D-9, D-10 from lagna and Moon with optional points", async () => {
    const { client, transport } = await makeClient();

    const res = await client.callTool({
      name: "get_divisional_charts",
      arguments: {
        birth: {
          date: "1947-08-15",
          time: "00:00:01",
          utc_offset: 5.5,
          latitude: 28 + 40 / 60,
          longitude: 77 + 13 / 60,
        },
        divisions: [1, 9, 10],
        points: ["arudhas", "special_lagnas"],
      },
    });
    expect(res.isError).toBeFalsy();
    const data = res.structuredContent as {
      reference: string;
      charts: {
        division: number;
        name: string;
        houses: { house: number; sign: string; sign_number: number; occupants: string[] }[];
        placements: { id: string; sign: string; sign_number: number; house: number; dignity: string | null }[];
      }[];
    };
    expect(data.reference).toBe("lagna");
    expect(data.charts.map((c) => c.division)).toEqual([1, 9, 10]);
    expect(data.charts[0].name).toBe("Rasi");
    expect(data.charts[1].name).toBe("Navamsa");
    expect(data.charts[2].name).toBe("Dasamsa");
    expect(data.charts[0].houses).toHaveLength(12);
    expect(data.charts[0].houses[0]).toMatchObject({ house: 1, sign: "Taurus", sign_number: 2 });
    expect(data.charts[0].placements.some((p) => p.id === "AL")).toBe(true);
    expect(data.charts[0].placements.some((p) => p.id === "HL")).toBe(true);
    // Moon in Pushya pada 1 (3°20'–6°40' Cancer) -> Leo navamsa
    expect(data.charts[1].placements.find((p) => p.id === "Moon")).toMatchObject({ sign: "Leo", sign_number: 5 });

    const fromMoon = await client.callTool({
      name: "get_divisional_charts",
      arguments: {
        birth: {
          date: "1947-08-15",
          time: "00:00:01",
          utc_offset: 5.5,
          latitude: 28 + 40 / 60,
          longitude: 77 + 13 / 60,
        },
        divisions: [1],
        reference: "moon",
      },
    });
    expect(fromMoon.isError).toBeFalsy();
    const mData = fromMoon.structuredContent as typeof data;
    expect(mData.charts[0].houses[0]).toMatchObject({ house: 1, sign: "Cancer", sign_number: 4 });
    expect(mData.charts[0].placements.find((p) => p.id === "Lagna")).toMatchObject({ sign: "Taurus", house: 11 });

    await transport.close();
  });

  it("computes bhava arudhas from the lagna even when reference is moon", async () => {
    const { client, transport } = await makeClient();
    const birth = {
      date: "2026-03-27",
      time: "12:34",
      time_zone: "Asia/Kathmandu",
      latitude: 27.7376,
      longitude: 85.3306,
    };

    const [lagnaRes, moonRes, spRes] = await Promise.all([
      client.callTool({ name: "get_divisional_charts", arguments: { birth, divisions: [1], reference: "lagna", points: ["arudhas"] } }),
      client.callTool({ name: "get_divisional_charts", arguments: { birth, divisions: [1], reference: "moon", points: ["arudhas"] } }),
      client.callTool({ name: "get_special_points", arguments: { birth, sections: ["arudhas"] } }),
    ]);

    expect(lagnaRes.isError).toBeFalsy();
    expect(moonRes.isError).toBeFalsy();
    expect(spRes.isError).toBeFalsy();

    const labels = ["AL", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "UL"];
    const pick = (res: Awaited<ReturnType<Client["callTool"]>>) => {
      const placements = (res.structuredContent as { charts: { placements: { id: string; sign: string; house: number }[] }[] }).charts[0].placements;
      return labels.map((id) => placements.find((p) => p.id === id)!);
    };

    const lagnaArudhas = pick(lagnaRes);
    const moonArudhas = pick(moonRes);
    const spArudhas = (spRes.structuredContent as { arudhas: { bhava_from_lagna: { label: string; sign: string }[] } }).arudhas.bhava_from_lagna;

    expect(moonArudhas.map((a) => a.sign)).toEqual(lagnaArudhas.map((a) => a.sign));
    expect(moonArudhas.map((a) => a.sign)).toEqual(spArudhas.map((a) => a.sign));
    expect(moonArudhas.map((a) => [a.id, a.sign, a.house])).toEqual([
      ["AL", "Libra", 4],
      ["A2", "Aries", 10],
      ["A3", "Libra", 4],
      ["A4", "Cancer", 1],
      ["A5", "Cancer", 1],
      ["A6", "Aquarius", 8],
      ["A7", "Virgo", 3],
      ["A8", "Taurus", 11],
      ["A9", "Aries", 10],
      ["A10", "Gemini", 12],
      ["A11", "Sagittarius", 6],
      ["UL", "Pisces", 9],
    ]);

    await transport.close();
  });
});

describe("get_dasha_periods", () => {
  it("matches reference mahadasha dates for India, Gandhi and Sai Baba across Vimsottari, Narayana and Kalachakra", async () => {
    const { client, transport } = await makeClient();
    const ref = JSON.parse(readFileSync(new URL("./ref/dasas.json", import.meta.url), "utf8")) as Record<
      string,
      Record<string, [string, number, number, number][]>
    >;

    const births: Record<string, Record<string, unknown>> = {
      india: { date: "1947-08-15", time: "00:00:01", utc_offset: 5.5, latitude: 28 + 40 / 60, longitude: 77 + 13 / 60 },
      gandhi: { date: "1869-10-02", time: "07:20:00", utc_offset: 4 + 39 / 60 + 16 / 3600, latitude: 21 + 37 / 60, longitude: 69 + 49 / 60 },
      saibaba: { date: "1926-11-23", time: "06:23:00", utc_offset: 5.5, latitude: 14 + 15 / 60, longitude: 77 + 45 / 60 },
    };

    const daysDiff = (iso: string, y: number, m: number, d: number) => {
      const [iy, im, id] = iso.slice(0, 10).split("-").map(Number);
      return Math.abs(Date.UTC(iy, im - 1, id) - Date.UTC(y, m - 1, d)) / 86_400_000;
    };

    for (const slug of Object.keys(ref)) {
      const allowDays = slug === "gandhi" ? 6 : 2;
      for (const sysId of ["vimsottari", "narayana", "kalachakra"]) {
        const res = await client.callTool({
          name: "get_dasha_periods",
          arguments: { birth: births[slug], system: sysId, mode: "timeline", depth: 1 },
        });
        expect(res.isError, `${slug} ${sysId}`).toBeFalsy();
        const data = res.structuredContent as {
          timeline: { lords: string[]; start: string; end: string; facts?: { rules_houses: number[] } | null }[];
        };
        const rows = ref[slug][sysId];
        const k = Math.min(rows.length, data.timeline.length);
        expect(k).toBeGreaterThan(5);
        for (let i = 0; i < k; i++) {
          const [, ry, rm, rd] = rows[i];
          expect(daysDiff(data.timeline[i].start, ry, rm, rd), `${slug} ${sysId} #${i}`).toBeLessThanOrEqual(allowDays);
        }
        if (sysId === "vimsottari") {
          expect(data.timeline[0].facts).toBeTruthy();
        } else {
          expect(data.timeline[0].facts).toBeNull();
        }
      }
    }

    // Running mode to depth 5 & windowed timeline to depth 3
    const running = await client.callTool({
      name: "get_dasha_periods",
      arguments: {
        birth: births.india,
        system: "vimsottari",
        mode: "running",
        at: { date: "2026-03-27", time: "12:00", utc_offset: 5.5 },
        depth: 5,
      },
    });
    expect(running.isError).toBeFalsy();
    const rData = running.structuredContent as { running: { level: number; level_name: string }[] };
    expect(rData.running).toHaveLength(5);
    expect(rData.running[0].level_name).toBe("Mahadasa");
    expect(rData.running[4].level_name).toBe("Prana-antardasa");

    const narrow = await client.callTool({
      name: "get_dasha_periods",
      arguments: {
        birth: births.india,
        system: "vimsottari",
        mode: "timeline",
        depth: 3,
        from: "2026-01-01",
        to: "2027-01-01",
      },
    });
    expect(narrow.isError).toBeFalsy();
    const nData = narrow.structuredContent as { timeline: { lords: string[] }[] };
    expect(nData.timeline.length).toBeGreaterThan(0);
    expect(nData.timeline.length).toBeLessThan(30);
    expect(nData.timeline[0].lords).toHaveLength(3);

    await transport.close();
  });

  it("expands sign abbreviations to full English sign names across all 49 dasha systems", async () => {
    const { client, transport } = await makeClient();
    const birth = {
      date: "1947-08-15",
      time: "00:00:01",
      utc_offset: 5.5,
      latitude: 28 + 40 / 60,
      longitude: 77 + 13 / 60,
    };
    const abbrSet = new Set<string>(SIGN_ABBR);
    const signSet = new Set<string>(SIGNS);

    for (const sys of DASA_SYSTEMS) {
      const running = await client.callTool({
        name: "get_dasha_periods",
        arguments: {
          birth,
          system: sys.id,
          mode: "running",
          at: { date: "1980-06-01", time: "12:00", utc_offset: 5.5 },
          depth: 3,
        },
      });
      expect(running.isError, `${sys.id} running`).toBeFalsy();
      const rRows = (running.structuredContent as { running: { lord: string }[] }).running;
      for (const row of rRows) {
        expect(abbrSet.has(row.lord), `${sys.id} running lord=${row.lord}`).toBe(false);
        if (sys.id === "narayana") {
          expect(signSet.has(row.lord), `narayana running lord=${row.lord}`).toBe(true);
        }
      }

      const timeline = await client.callTool({
        name: "get_dasha_periods",
        arguments: { birth, system: sys.id, mode: "timeline", depth: 1 },
      });
      expect(timeline.isError, `${sys.id} timeline`).toBeFalsy();
      const tRows = (timeline.structuredContent as { timeline: { lords: string[] }[] }).timeline;
      for (const row of tRows) {
        for (const l of row.lords) {
          expect(abbrSet.has(l), `${sys.id} timeline lord=${l}`).toBe(false);
        }
      }
    }

    await transport.close();
  });
});

describe("get_yogas", () => {
  it("lists yogas with rules and forming grahas and supports division and category filters", async () => {
    const { client, transport } = await makeClient();

    const indiaBirth = {
      date: "1947-08-15",
      time: "00:00:01",
      utc_offset: 5.5,
      latitude: 28 + 40 / 60,
      longitude: 77 + 13 / 60,
    };

    const all = await client.callTool({
      name: "get_yogas",
      arguments: { birth: indiaBirth },
    });
    expect(all.isError).toBeFalsy();
    const aData = all.structuredContent as {
      division: number;
      division_name: string;
      yogas: { name: string; category: string; rule: string; formed_by: string }[];
    };
    expect(aData.division).toBe(1);
    expect(aData.division_name).toBe("Rasi");
    expect(aData.yogas.length).toBeGreaterThan(5);
    expect(aData.yogas.every((y) => y.name && y.category && y.rule && y.formed_by)).toBe(true);

    const rajaOnly = await client.callTool({
      name: "get_yogas",
      arguments: { birth: indiaBirth, categories: ["Raja"] },
    });
    expect(rajaOnly.isError).toBeFalsy();
    const rData = rajaOnly.structuredContent as typeof aData;
    expect(rData.yogas.length).toBeGreaterThan(0);
    expect(rData.yogas.every((y) => y.category === "Raja")).toBe(true);

    const nav = await client.callTool({
      name: "get_yogas",
      arguments: { birth: indiaBirth, division: 9 },
    });
    expect(nav.isError).toBeFalsy();
    expect((nav.structuredContent as typeof aData).division_name).toBe("Navamsa");

    await transport.close();
  });

  it("applies birth.gender to Mahabhagya yoga and Chara dasa (Rangacharya) and reports chart.gender only when given", async () => {
    const { client, transport } = await makeClient();

    const nightBirth = { date: "1990-01-16", time: "22:00", time_zone: "Asia/Kathmandu", latitude: 27.7172, longitude: 85.324 };
    const nightDefault = await client.callTool({ name: "get_yogas", arguments: { birth: nightBirth } });
    const nightFemale = await client.callTool({ name: "get_yogas", arguments: { birth: { ...nightBirth, gender: "female" } } });
    expect(nightDefault.isError).toBeFalsy();
    expect(nightFemale.isError).toBeFalsy();
    const ndData = nightDefault.structuredContent as { chart: Record<string, unknown>; yogas: { name: string }[] };
    const nfData = nightFemale.structuredContent as { chart: Record<string, unknown>; yogas: { name: string }[] };
    expect("gender" in ndData.chart).toBe(false);
    expect(nfData.chart.gender).toBe("female");
    expect(ndData.yogas.some((y) => y.name === "Mahabhagya yoga")).toBe(false);
    expect(nfData.yogas.some((y) => y.name === "Mahabhagya yoga")).toBe(true);

    const dayBirth = { date: "1990-01-02", time: "10:00", time_zone: "Asia/Kathmandu", latitude: 27.7172, longitude: 85.324 };
    const dayDefault = await client.callTool({ name: "get_yogas", arguments: { birth: dayBirth } });
    const dayFemale = await client.callTool({ name: "get_yogas", arguments: { birth: { ...dayBirth, gender: "female" } } });
    expect((dayDefault.structuredContent as { yogas: { name: string }[] }).yogas.some((y) => y.name === "Mahabhagya yoga")).toBe(true);
    expect((dayFemale.structuredContent as { yogas: { name: string }[] }).yogas.some((y) => y.name === "Mahabhagya yoga")).toBe(false);

    const pokharaBirth = { date: "1985-04-14", time: "06:20", time_zone: "Asia/Kathmandu", latitude: 28.2096, longitude: 83.9856 };
    const rangDefault = await client.callTool({
      name: "get_dasha_periods",
      arguments: { birth: pokharaBirth, system: "charaRangacharya", mode: "timeline" },
    });
    const rangFemale = await client.callTool({
      name: "get_dasha_periods",
      arguments: { birth: { ...pokharaBirth, gender: "female" }, system: "charaRangacharya", mode: "timeline" },
    });
    expect(rangDefault.isError).toBeFalsy();
    expect(rangFemale.isError).toBeFalsy();
    const rdLords = (rangDefault.structuredContent as { timeline: { lords: string[] }[] }).timeline.slice(0, 3).map((p) => p.lords[0]);
    const rfLords = (rangFemale.structuredContent as { timeline: { lords: string[] }[] }).timeline.slice(0, 3).map((p) => p.lords[0]);
    expect(rdLords).toEqual(["Aries", "Taurus", "Gemini"]);
    expect(rfLords).toEqual(["Cancer", "Leo", "Virgo"]);

    await transport.close();
  });
});

describe("get_graha_details", () => {
  it("returns default and all optional sections cleanly", async () => {
    const { client, transport } = await makeClient();
    const indiaBirth = {
      date: "1947-08-15",
      time: "00:00:01",
      utc_offset: 5.5,
      latitude: 28 + 40 / 60,
      longitude: 77 + 13 / 60,
    };

    const def = await client.callTool({
      name: "get_graha_details",
      arguments: { birth: indiaBirth },
    });
    expect(def.isError).toBeFalsy();
    const dData = def.structuredContent as {
      positions: { id: string; longitude: number; speed_deg_per_day: number }[];
      karakas: { abbr: string; graha: string }[];
      conditions: { combustion: unknown[]; mrityu_bhaga: unknown[]; pushkara: unknown[] };
      relationships?: unknown;
    };
    expect(dData.positions).toHaveLength(10);
    expect(dData.karakas).toHaveLength(8);
    expect(dData.karakas[0].abbr).toBe("AK");
    expect(dData.conditions.combustion).toHaveLength(5);
    expect(dData.relationships).toBeUndefined();

    const all = await client.callTool({
      name: "get_graha_details",
      arguments: {
        birth: indiaBirth,
        sections: ["positions", "relationships", "aspects", "karakas", "avasthas", "conditions", "argala"],
      },
    });
    expect(all.isError).toBeFalsy();
    const aData = all.structuredContent as {
      relationships: unknown[];
      aspects: { graha_drishti: unknown[]; rasi_drishti: unknown[]; sphuta_drishti_virupas: unknown[] };
      avasthas: { graha: string; activity_strength_by_sound_group: string[] }[];
      argala: unknown[];
    };
    expect(aData.relationships).toHaveLength(7);
    expect(aData.aspects.graha_drishti).toHaveLength(9);
    expect(aData.aspects.sphuta_drishti_virupas).toHaveLength(7);
    expect(aData.avasthas).toHaveLength(9);
    for (const av of aData.avasthas) {
      expect(av.activity_strength_by_sound_group).toHaveLength(5);
    }
    expect(aData.argala).toHaveLength(12);

    await transport.close();
  });
});

describe("get_special_points", () => {
  it("returns default and all optional sections including 36 sahamas and 11 taras", async () => {
    const { client, transport } = await makeClient();
    const indiaBirth = {
      date: "1947-08-15",
      time: "00:00:01",
      utc_offset: 5.5,
      latitude: 28 + 40 / 60,
      longitude: 77 + 13 / 60,
    };

    const all = await client.callTool({
      name: "get_special_points",
      arguments: {
        birth: indiaBirth,
        sections: ["special_lagnas", "upagrahas", "sphutas", "arudhas", "sahamas", "taras", "others"],
      },
    });
    expect(all.isError).toBeFalsy();
    const data = all.structuredContent as {
      special_lagnas: { lagnas: unknown[]; varnadas: unknown[] };
      upagrahas: unknown[];
      sphutas: unknown[];
      arudhas: { bhava_from_lagna: unknown[]; graha_arudhas: unknown[] };
      sahamas: unknown[];
      taras: { from_moon: unknown[]; from_lagna: unknown[] };
      others: {
        brahma_rudra_maheswara: { brahma: string; rudra: string; maheswara: string };
        yogi: { yogi: string; sahayogi: string; avayogi: string };
        malicious_divisions: unknown[];
      };
    };
    expect(data.special_lagnas.lagnas).toHaveLength(8);
    expect(data.special_lagnas.varnadas).toHaveLength(12);
    expect(data.upagrahas).toHaveLength(11);
    expect(data.sphutas.length).toBeGreaterThanOrEqual(10);
    expect(data.arudhas.bhava_from_lagna).toHaveLength(12);
    expect(data.sahamas).toHaveLength(36);
    expect(data.taras.from_moon).toHaveLength(11);
    expect(data.taras.from_lagna).toHaveLength(11);
    expect(data.others.brahma_rudra_maheswara.brahma).toBeTruthy();
    expect(data.others.yogi.yogi).toBeTruthy();
    expect(data.others.malicious_divisions).toHaveLength(12);

    await transport.close();
  });
});

describe("get_strengths", () => {
  it("returns shadbala, bhava bala and vimsopaka with compact size", async () => {
    const { client, transport } = await makeClient();
    const res = await client.callTool({
      name: "get_strengths",
      arguments: {
        birth: {
          date: "2026-03-27",
          time: "12:34",
          time_zone: "Asia/Kathmandu",
          latitude: 27.7365,
          longitude: 85.3364,
        },
      },
    });
    expect(res.isError).toBeFalsy();
    const text = (res.content as { type: string; text: string }[])[0].text;
    expect(text.length).toBeLessThan(12_000);
    const data = res.structuredContent as {
      shadbala: { graha: string; rupas: number; required_rupas: number; ratio: number }[];
      bhava_bala: { house: number; sign: string; sign_number: number; rupas: number }[];
      vimsopaka: { graha: string; vimsopaka: Record<string, number> }[];
    };
    expect(data.shadbala).toHaveLength(7);
    expect(data.bhava_bala).toHaveLength(12);
    expect(data.vimsopaka).toHaveLength(9);
    for (const r of data.shadbala) {
      expect(r.rupas).toBeGreaterThan(0);
      expect(r.ratio).toBeCloseTo(r.rupas / r.required_rupas, 1);
    }

    await transport.close();
  });
});

describe("get_ashtakavarga", () => {
  it("sums SAV to 337 and returns prastara only when requested", async () => {
    const { client, transport } = await makeClient();
    const birth = {
      date: "1947-08-15",
      time: "00:00:01",
      utc_offset: 5.5,
      latitude: 28 + 40 / 60,
      longitude: 77 + 13 / 60,
    };

    const plain = await client.callTool({ name: "get_ashtakavarga", arguments: { birth } });
    expect(plain.isError).toBeFalsy();
    const pData = plain.structuredContent as {
      sarva_by_sign: { points: number }[];
      sarva_by_house: { house: number; points: number }[];
      bhinna: Record<string, Record<string, number>>;
      pinda: Record<string, { sodhya: number }>;
      prastara?: unknown;
    };
    expect(pData.sarva_by_sign.reduce((s, r) => s + r.points, 0)).toBe(337);
    expect(pData.sarva_by_house.reduce((s, r) => s + r.points, 0)).toBe(337);
    expect(Object.keys(pData.bhinna)).toHaveLength(8);
    expect(Object.keys(pData.pinda)).toHaveLength(7);
    expect(pData.prastara).toBeUndefined();

    const withPrastara = await client.callTool({
      name: "get_ashtakavarga",
      arguments: { birth, prastara: true },
    });
    expect(withPrastara.isError).toBeFalsy();
    const prData = withPrastara.structuredContent as { prastara: Record<string, Record<string, Record<string, number>>> };
    expect(Object.keys(prData.prastara)).toHaveLength(8);
    expect(Object.keys(prData.prastara.Sun)).toHaveLength(8);
    expect(Object.keys(prData.prastara.Sun.Sun)).toHaveLength(12);

    await transport.close();
  });
});

describe("get_transits", () => {
  it("computes gochara, vedha, murthi and Sade Sati spans for India 1947", async () => {
    const { client, transport } = await makeClient();
    const indiaBirth = {
      date: "1947-08-15",
      time: "00:00:01",
      utc_offset: 5.5,
      latitude: 28 + 40 / 60,
      longitude: 77 + 13 / 60,
    };

    const res = await client.callTool({
      name: "get_transits",
      arguments: {
        birth: indiaBirth,
        at: { date: "2005-01-01", time: "12:00", utc_offset: 5.5 },
      },
    });
    expect(res.isError).toBeFalsy();
    const data = res.structuredContent as {
      transits: { graha: string; tara: string; murthi: string; house_from_moon: number }[];
      saturn_from_moon: { house: number; phase: string | null; part: string | null };
      saturn_periods: { phase: string; start: string; end: string }[];
    };
    expect(data.transits).toHaveLength(9);
    expect(data.saturn_from_moon).toMatchObject({ house: 1, phase: "Sade Sati", part: "middle" });
    const sade2002 = data.saturn_periods.find((p) => p.phase === "Sade Sati" && p.start.startsWith("2002-07-23"));
    expect(sade2002).toBeDefined();
    expect(sade2002!.end.startsWith("2009-09-09")).toBe(true);

    await transport.close();
  });
});

describe("get_annual_chart", () => {
  it("computes Tajaka annual chart by on_date and Tithi Pravesha by age", async () => {
    const { client, transport } = await makeClient();
    const indiaBirth = {
      date: "1947-08-15",
      time: "00:00:01",
      utc_offset: 5.5,
      latitude: 28 + 40 / 60,
      longitude: 77 + 13 / 60,
    };

    const taj = await client.callTool({
      name: "get_annual_chart",
      arguments: { birth: indiaBirth, on_date: "2026-03-27" },
    });
    expect(taj.isError).toBeFalsy();
    const tData = taj.structuredContent as {
      kind: string;
      age: number;
      begins: string;
      ends: string;
      muntha: { sign: string; lord: string };
      tajaka_strengths: unknown[];
      patyayini_dasha: unknown[];
      mudda_dasha: unknown[];
    };
    expect(tData.kind).toBe("tajaka");
    expect(tData.age).toBe(78);
    expect(tData.begins.startsWith("2025-08")).toBe(true);
    expect(tData.ends.startsWith("2026-08")).toBe(true);
    expect(tData.muntha.sign).toBeTruthy();
    expect(tData.tajaka_strengths).toHaveLength(7);
    expect(tData.patyayini_dasha).toHaveLength(8);
    expect(tData.mudda_dasha).toHaveLength(9);

    const tp = await client.callTool({
      name: "get_annual_chart",
      arguments: { birth: indiaBirth, kind: "tithi_pravesha", age: 78 },
    });
    expect(tp.isError).toBeFalsy();
    const tpData = tp.structuredContent as { kind: string; begins: string; placements: unknown[] };
    expect(tpData.kind).toBe("tithi_pravesha");
    expect(tpData.begins).toBeTruthy();
    expect(tpData.placements).toHaveLength(10);

    await transport.close();
  });
});

describe("get_panchanga", () => {
  it("computes multi-day panchanga for Kathmandu and handles polar no-sunrise days", async () => {
    const { client, transport } = await makeClient();

    const ktm = await client.callTool({
      name: "get_panchanga",
      arguments: {
        latitude: 27.7172,
        longitude: 85.324,
        time_zone: "Asia/Kathmandu",
        days: 3,
      },
    });
    expect(ktm.isError).toBeFalsy();
    const kData = ktm.structuredContent as {
      place: { utc_offset_hours: number };
      days: {
        date: string;
        bikram_sambat: { date: string; month_name: string } | null;
        weekday: string;
        sunrise: string | null;
        tithis: { name: string; ends: string | null }[];
        nakshatras: { name: string }[];
        rahu_kala: { start: string; end: string } | null;
        lunar_month_amanta: string;
      }[];
    };
    expect(kData.place.utc_offset_hours).toBe(5.75);
    expect(kData.days).toHaveLength(3);
    expect(kData.days[0].date).toBe("2026-03-27");
    expect(kData.days[0].bikram_sambat).toMatchObject({ date: "2082-12-13", month_name: "Chaitra" });
    expect(kData.days[0].weekday).toBe("Friday");
    expect(kData.days[0].sunrise).toBeTruthy();
    expect(kData.days[0].tithis.length).toBeGreaterThan(0);
    expect(kData.days[0].rahu_kala).toBeTruthy();
    expect(kData.days[0].lunar_month_amanta).toBe("Chaitra");

    // Polar summer (midnight sun, Tromso 69.65 N in June): sunrise and kalas are null, schema stays valid.
    const polar = await client.callTool({
      name: "get_panchanga",
      arguments: {
        date: "2026-06-21",
        latitude: 69.65,
        longitude: 18.96,
        time_zone: "Europe/Oslo",
      },
    });
    expect(polar.isError).toBeFalsy();
    const pData = polar.structuredContent as typeof kData;
    expect(pData.days[0].sunrise).toBeNull();
    expect(pData.days[0].rahu_kala).toBeNull();

    await transport.close();
  });
});

describe("get_kp", () => {
  it("computes Placidus cusps and KP star/sub/sub-sub lords with KP ayanamsa", async () => {
    const { client, transport } = await makeClient();
    const res = await client.callTool({
      name: "get_kp",
      arguments: {
        birth: {
          date: "1947-08-15",
          time: "00:00:01",
          utc_offset: 5.5,
          latitude: 28 + 40 / 60,
          longitude: 77 + 13 / 60,
        },
        options: { ayanamsa: "kp" },
      },
    });
    expect(res.isError).toBeFalsy();
    const data = res.structuredContent as {
      chart: { ayanamsa: string };
      house_system: string;
      cusps: { house: number; sign: string; star_lord: string; sub_lord: string; sub_sub_lord: string }[];
      grahas: { graha: string; cuspal_house: number; star_lord: string; sub_lord: string; sub_sub_lord: string }[];
    };
    expect(data.chart.ayanamsa).toBe("kp");
    expect(data.house_system).toBe("placidus");
    expect(data.cusps).toHaveLength(12);
    expect(data.grahas).toHaveLength(9);
    expect(data.cusps[0]).toMatchObject({ house: 1, sign: "Taurus" });
    expect(data.grahas.find((g) => g.graha === "Moon")?.star_lord).toBe("Saturn");

    const polarBirth = { date: "1990-12-21", time: "12:00", utc_offset: 1, latitude: 78.2, longitude: 15.6 };
    const polarPlacidus = await client.callTool({ name: "get_kp", arguments: { birth: polarBirth } });
    expect(polarPlacidus.isError).toBe(true);
    expect((polarPlacidus.content as { text: string }[])[0].text).toContain("house_system");

    const polarEqual = await client.callTool({
      name: "get_kp",
      arguments: { birth: polarBirth, house_system: "equal" },
    });
    expect(polarEqual.isError).toBeFalsy();
    expect((polarEqual.structuredContent as typeof data).cusps).toHaveLength(12);

    await transport.close();
  });
});

describe("match_kundalis", () => {
  it("returns guna table score, eight kootas with sum, traits and Mangal dosha without qualitative level", async () => {
    const { client, transport } = await makeClient();
    const res = await client.callTool({
      name: "match_kundalis",
      arguments: {
        bride: {
          date: "1995-08-31",
          time: "10:30",
          time_zone: "Asia/Kathmandu",
          latitude: 28.2669,
          longitude: 83.9685,
        },
        groom: {
          date: "1993-04-28",
          time: "06:20",
          time_zone: "Asia/Kathmandu",
          latitude: 27.7172,
          longitude: 85.324,
        },
      },
    });
    expect(res.isError).toBeFalsy();
    const data = res.structuredContent as Record<string, unknown> & {
      guna_table_score: number;
      koota_sum: number;
      max_score: number;
      kootas: { name: string; score: number; max: number; basis: string }[];
      bride: { rashi: { sign: string; sign_number: number }; nakshatra: string; mangal_dosha: unknown[] };
      groom: { rashi: { sign: string; sign_number: number }; nakshatra: string; mangal_dosha: unknown[] };
    };
    expect(data.level).toBeUndefined();
    expect(data.max_score).toBe(36);
    expect(data.guna_table_score).toBeGreaterThanOrEqual(0);
    expect(data.guna_table_score).toBeLessThanOrEqual(36);
    expect(data.kootas).toHaveLength(8);
    expect(data.koota_sum).toBe(data.kootas.reduce((s, k) => s + k.score, 0));
    expect(data.bride.mangal_dosha).toHaveLength(3);
    expect(data.groom.mangal_dosha).toHaveLength(3);

    await transport.close();
  });
});

describe("find_sky_events", () => {
  it("finds next ingress, retrograde/direct station, lunation and eclipses", async () => {
    const { client, transport } = await makeClient();
    const from = { date: "2026-03-27", time: "12:00", time_zone: "Asia/Kathmandu" };

    const ingress = await client.callTool({
      name: "find_sky_events",
      arguments: { kind: "ingress", graha: "Sun", from },
    });
    expect(ingress.isError).toBeFalsy();
    const iData = ingress.structuredContent as { ingress: { at: string; enters_sign: { sign: string; sign_number: number } } };
    expect(iData.ingress.at.startsWith("2026-04-14")).toBe(true);
    expect(iData.ingress.enters_sign).toEqual({ sign: "Aries", sign_number: 1 });

    const station = await client.callTool({
      name: "find_sky_events",
      arguments: { kind: "station", graha: "Saturn", from },
    });
    expect(station.isError).toBeFalsy();
    const sData = station.structuredContent as { station: { at: string; turns: string; position: { sign: string } } };
    expect(sData.station.at).toBeTruthy();
    expect(["retrograde", "direct"]).toContain(sData.station.turns);

    const lun = await client.callTool({
      name: "find_sky_events",
      arguments: { kind: "lunation", phase: "full_moon", from },
    });
    expect(lun.isError).toBeFalsy();
    const lData = lun.structuredContent as { lunation: { at: string; moon_position: { sign: string } } };
    expect(lData.lunation.at.startsWith("2026-04")).toBe(true);

    const ec = await client.callTool({
      name: "find_sky_events",
      arguments: { kind: "eclipse", from, latitude: 27.7172, longitude: 85.324 },
    });
    expect(ec.isError).toBeFalsy();
    const eData = ec.structuredContent as {
      eclipse: { lunar: { previous: { peak: string }; next: { peak: string } }; solar_local: { next: { peak: string } } };
    };
    expect(eData.eclipse.lunar.previous.peak).toBeTruthy();
    expect(eData.eclipse.lunar.next.peak).toBeTruthy();
    expect(eData.eclipse.solar_local.next.peak).toBeTruthy();

    await transport.close();
  });
});

function assertNoZeroBasedSigns(value: unknown, path = "root"): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => assertNoZeroBasedSigns(item, `${path}[${i}]`));
    return;
  }
  if (!value || typeof value !== "object") return;
  const obj = value as Record<string, unknown>;
  if (typeof obj.sign === "string" && "sign_number" in obj) {
    const idx = (SIGNS as readonly string[]).indexOf(obj.sign);
    expect(idx, `${path}.sign = ${obj.sign}`).toBeGreaterThanOrEqual(0);
    expect(obj.sign_number, `${path}.sign_number`).toBe(idx + 1);
  }
  if (typeof obj.lord_sign === "string" && "lord_sign_number" in obj) {
    const idx = (SIGNS as readonly string[]).indexOf(obj.lord_sign);
    expect(idx, `${path}.lord_sign = ${obj.lord_sign}`).toBeGreaterThanOrEqual(0);
    expect(obj.lord_sign_number, `${path}.lord_sign_number`).toBe(idx + 1);
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k === "sign_number" || k === "lord_sign_number" || k === "house" || k === "lord_house" || k === "cuspal_house" || k === "house_from_lagna" || k === "house_from_moon" || k === "house_from_reference") {
      expect(typeof v === "number" && v >= 1 && v <= 12, `${path}.${k} = ${String(v)}`).toBe(true);
    }
    if (k === "sign" || k === "lord_sign") {
      expect(typeof v === "string", `${path}.${k} should be a sign name, not an index`).toBe(true);
    }
    assertNoZeroBasedSigns(v, `${path}.${k}`);
  }
}

describe("MCP invariants across 12 charts, polar sunrise=null, and 1-based sign indices", () => {
  const INVARIANT_BIRTHS = [
    { label: "India 1947", date: "1947-08-15", time: "00:00:01", utc_offset: 5.5, latitude: 28.6667, longitude: 77.2167 },
    { label: "London 1900", date: "1900-01-01", time: "12:00:00", utc_offset: 0, latitude: 51.5, longitude: -0.1167 },
    { label: "Sydney 1988", date: "1988-02-29", time: "23:59:30", utc_offset: 11, latitude: -33.8667, longitude: 151.2 },
    { label: "New York 2001", date: "2001-09-11", time: "08:46:00", utc_offset: -4, latitude: 40.7167, longitude: -74.0 },
    { label: "Reykjavik 1975", date: "1975-06-21", time: "03:15:00", utc_offset: 0, latitude: 64.15, longitude: -21.95 },
    { label: "Quito 2024", date: "2024-03-20", time: "06:05:00", utc_offset: -5, latitude: -0.2167, longitude: -78.5 },
    { label: "Tokyo 1868", date: "1868-10-23", time: "17:30:00", utc_offset: 9.3167, latitude: 35.6833, longitude: 139.7667 },
    { label: "Cape Town 2050", date: "2050-12-31", time: "21:10:45", utc_offset: 2, latitude: -33.9167, longitude: 18.4167 },
    { label: "Kathmandu 1990", date: "1990-04-14", time: "05:45:00", utc_offset: 5.75, latitude: 27.7167, longitude: 85.3167 },
    { label: "Honolulu 1961", date: "1961-08-04", time: "19:24:00", utc_offset: -10, latitude: 21.3, longitude: -157.8667 },
    { label: "Ushuaia 2010", date: "2010-06-30", time: "13:00:00", utc_offset: -3, latitude: -54.8, longitude: -68.3 },
    { label: "Moscow 1812", date: "1812-09-14", time: "02:00:00", utc_offset: 2.5, latitude: 55.75, longitude: 37.6167 },
    { label: "Tromso polar midnight sun", date: "2026-06-21", time: "12:00:00", utc_offset: 2, latitude: 69.65, longitude: 18.96 },
  ];

  const BIRTH_TOOLS: [string, Record<string, unknown>][] = [
    ["get_kundali", {}],
    ["get_divisional_charts", { divisions: [1, 9], points: ["arudhas", "special_lagnas", "upagrahas", "outer_planets"] }],
    ["get_dasha_periods", { mode: "running", depth: 3 }],
    ["get_yogas", {}],
    ["get_graha_details", { sections: ["positions", "relationships", "aspects", "karakas", "avasthas", "conditions", "argala"] }],
    ["get_special_points", { sections: ["special_lagnas", "upagrahas", "sphutas", "arudhas", "sahamas", "taras", "others"] }],
    ["get_strengths", {}],
    ["get_ashtakavarga", {}],
    ["get_transits", {}],
    ["get_annual_chart", {}],
    ["get_kp", {}],
  ];

  it("answers without error and with only 1-based sign numbers for all 12 invariant charts and a polar no-sunrise chart", async () => {
    const { client, transport } = await makeClient();

    for (const { label, ...birth } of INVARIANT_BIRTHS) {
      for (const [tool, extra] of BIRTH_TOOLS) {
        const toolArgs =
          tool === "get_kp" && Math.abs(birth.latitude) > 66.5
            ? { birth, ...extra, house_system: "equal" }
            : { birth, ...extra };
        const res = await client.callTool({ name: tool, arguments: toolArgs });
        expect(res.isError, `${label} / ${tool}`).toBeFalsy();
        assertNoZeroBasedSigns(res.structuredContent, `${label}/${tool}`);
      }
    }

    // Polar chart specifically verifies sunrise === null passes schema validation
    const tromso = INVARIANT_BIRTHS[INVARIANT_BIRTHS.length - 1];
    const { label: _l, ...tromsoBirth } = tromso;
    const polarKundali = await client.callTool({ name: "get_kundali", arguments: { birth: tromsoBirth } });
    expect(polarKundali.isError).toBeFalsy();
    expect((polarKundali.structuredContent as { janma: { sunrise: string | null } }).janma.sunrise).toBeNull();

    // Non-birth tools also carry no 0-based sign indices
    const panch = await client.callTool({
      name: "get_panchanga",
      arguments: { latitude: 27.7172, longitude: 85.324, time_zone: "Asia/Kathmandu" },
    });
    expect(panch.isError).toBeFalsy();
    assertNoZeroBasedSigns(panch.structuredContent, "panchanga");

    const match = await client.callTool({
      name: "match_kundalis",
      arguments: {
        bride: { date: "1947-08-15", time: "00:00:01", utc_offset: 5.5, latitude: 28.6667, longitude: 77.2167 },
        groom: { date: "1990-04-14", time: "05:45:00", utc_offset: 5.75, latitude: 27.7167, longitude: 85.3167 },
      },
    });
    expect(match.isError).toBeFalsy();
    assertNoZeroBasedSigns(match.structuredContent, "match_kundalis");

    const sky = await client.callTool({
      name: "find_sky_events",
      arguments: { kind: "ingress", graha: "Sun" },
    });
    expect(sky.isError).toBeFalsy();
    assertNoZeroBasedSigns(sky.structuredContent, "find_sky_events");

    await transport.close();
  }, 60_000);
});
