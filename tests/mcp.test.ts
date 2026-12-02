import { describe, expect, it, vi } from "vitest";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { loadAtlases } from "../src/mcp/atlas-node.js";
import { InputError, result } from "../src/mcp/format.js";
import { createHandler } from "../src/mcp/handler.js";
import { INSTRUCTIONS } from "../src/mcp/server.js";

const FIXED_NOW = Date.UTC(2026, 2, 27, 6, 49, 0);
const URL_ENDPOINT = new URL("https://jyotish.test/mcp");

const SAMPLE_BIRTH = {
  date: "2026-03-27",
  time: "12:34",
  time_zone: "Asia/Kathmandu",
  latitude: 27.7365,
  longitude: 85.3364,
  altitude_m: 1343,
};

const EXPECTED_TOOLS = [
  "search_place",
  "convert_date",
  "list_options",
  "get_kundali",
  "get_divisional_charts",
  "get_dasha_periods",
  "get_yogas",
  "get_graha_details",
  "get_special_points",
  "get_strengths",
  "get_ashtakavarga",
  "get_transits",
  "get_annual_chart",
  "get_panchanga",
  "get_kp",
  "match_kundalis",
  "find_sky_events",
];

function makeHandler() {
  return createHandler({ now: () => FIXED_NOW, loadAtlases });
}

async function makeClient(handler = makeHandler()) {
  const transport = new StreamableHTTPClientTransport(URL_ENDPOINT, {
    fetch: (input, init) => handler.fetch(new Request(input, init)),
  });
  const client = new Client(
    { name: "jyotish-test", version: "1.0.0" },
    { versionNegotiation: { mode: "auto" } },
  );
  await client.connect(transport);
  return { client, transport };
}

async function parseHttpPayload(res: Response) {
  const ct = res.headers.get("content-type") ?? "";
  const body = await res.text();
  if (ct.includes("application/json")) return JSON.parse(body);
  if (ct.includes("text/event-stream")) {
    const line = body.split(/\r?\n/).find((l) => l.startsWith("data: "));
    if (!line) throw new Error(`SSE response missing data line: ${body}`);
    return JSON.parse(line.slice(6));
  }
  throw new Error(`Unexpected content-type ${ct}: ${body}`);
}

function errorText(res: Awaited<ReturnType<Client["callTool"]>>): string {
  const first = (res.content as { type: string; text?: string }[])[0];
  return first?.text ?? "";
}

describe("MCP server protocol", () => {
  it("lists all 17 tools with title, description, readOnlyHint, short names and within schema size budgets", async () => {
    expect(INSTRUCTIONS.length).toBeLessThan(900);

    const { client, transport } = await makeClient();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual(EXPECTED_TOOLS);
    for (const tool of tools) {
      expect(tool.name.length).toBeLessThanOrEqual(64);
      expect(tool.title).toBeTruthy();
      expect(tool.description).toBeTruthy();
      expect(tool.annotations?.readOnlyHint).toBe(true);
    }

    const inputsWeight = JSON.stringify(
      tools.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema })),
    ).length;
    const totalWeight = JSON.stringify(tools).length;
    expect(inputsWeight).toBeLessThanOrEqual(30_000);
    expect(totalWeight).toBeLessThanOrEqual(80_000);

    await transport.close();
  });

  it("answers a 2025-era client without sessions", async () => {
    const handler = makeHandler();
    const send = (payload: unknown) =>
      handler.fetch(
        new Request(URL_ENDPOINT, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
          },
          body: JSON.stringify(payload),
        }),
      );

    const init = await send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "legacy-client", version: "1.0.0" },
      },
    });
    expect(init.status).toBe(200);

    const list = await send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
    expect(list.status).toBe(200);
    const listBody = await parseHttpPayload(list);
    expect(listBody.result.tools.map((t: { name: string }) => t.name)).toEqual(EXPECTED_TOOLS);

    const call = await send({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "get_kundali", arguments: { birth: SAMPLE_BIRTH } },
    });
    expect(call.status).toBe(200);
    const callBody = await parseHttpPayload(call);
    expect(callBody.result.isError).toBeFalsy();
    expect(callBody.result.content[0].text).toBe(JSON.stringify(callBody.result.structuredContent));
  });

  it("keeps every tool's default output within its size budget with matching text and structuredContent", async () => {
    const { client, transport } = await makeClient();

    const defaultCalls: [string, Record<string, unknown>, number][] = [
      ["search_place", { query: "pokhara" }, 5_000],
      ["convert_date", { date: "2082-12-13", from: "bikram_sambat" }, 1_000],
      ["list_options", { kind: "dasha_systems" }, 20_000],
      ["get_kundali", { birth: SAMPLE_BIRTH }, 10_000],
      ["get_divisional_charts", { birth: SAMPLE_BIRTH }, 10_000],
      ["get_dasha_periods", { birth: SAMPLE_BIRTH }, 10_000],
      ["get_yogas", { birth: SAMPLE_BIRTH }, 20_000],
      ["get_graha_details", { birth: SAMPLE_BIRTH }, 20_000],
      ["get_special_points", { birth: SAMPLE_BIRTH }, 20_000],
      ["get_strengths", { birth: SAMPLE_BIRTH }, 20_000],
      ["get_ashtakavarga", { birth: SAMPLE_BIRTH }, 20_000],
      ["get_transits", { birth: SAMPLE_BIRTH }, 20_000],
      ["get_annual_chart", { birth: SAMPLE_BIRTH }, 20_000],
      [
        "get_panchanga",
        { latitude: 27.7172, longitude: 85.324, time_zone: "Asia/Kathmandu" },
        20_000,
      ],
      ["get_kp", { birth: SAMPLE_BIRTH }, 20_000],
      [
        "match_kundalis",
        {
          bride: SAMPLE_BIRTH,
          groom: { ...SAMPLE_BIRTH, date: "1995-08-31", time: "10:30" },
        },
        20_000,
      ],
      ["find_sky_events", { kind: "lunation" }, 10_000],
    ];

    expect(defaultCalls.map(([name]) => name)).toEqual(EXPECTED_TOOLS);

    for (const [name, args, maxChars] of defaultCalls) {
      const res = await client.callTool({ name, arguments: args });
      expect(res.isError, name).toBeFalsy();
      const first = (res.content as { type: string; text: string }[])[0];
      expect(first.type, name).toBe("text");
      expect(first.text, name).toBe(JSON.stringify(res.structuredContent));
      expect(first.text.length, `${name} (${first.text.length} chars)`).toBeLessThan(maxChars);
    }

    await transport.close();
  });

  it("rejects invalid inputs and bounds with isError naming the field", async () => {
    const { client, transport } = await makeClient();

    const cases: [string, string, Record<string, unknown>, string][] = [
      ["latitude 123", "get_kundali", { birth: { ...SAMPLE_BIRTH, latitude: 123 } }, "latitude"],
      ["both time_zone and utc_offset", "get_kundali", { birth: { ...SAMPLE_BIRTH, utc_offset: 5.75 } }, "time_zone"],
      [
        "neither time_zone nor utc_offset",
        "get_kundali",
        { birth: { date: "2026-03-27", time: "12:34", latitude: 27.7, longitude: 85.3 } },
        "time_zone",
      ],
      ["unknown time_zone", "get_kundali", { birth: { ...SAMPLE_BIRTH, time_zone: "Mars/Olympus" } }, "time_zone"],
      [
        "B.S. date outside table",
        "get_kundali",
        { birth: { ...SAMPLE_BIRTH, date: "1890-01-01", calendar: "bikram_sambat" } },
        "date",
      ],
      [
        "30 Falgun in a 29-day Falgun year (2081 B.S.)",
        "get_kundali",
        { birth: { ...SAMPLE_BIRTH, date: "2081-11-30", calendar: "bikram_sambat" } },
        "date",
      ],
      ["year 1700", "get_kundali", { birth: { ...SAMPLE_BIRTH, date: "1700-01-01" } }, "date"],
      ["invalid Gregorian date Feb 29 2025", "get_kundali", { birth: { ...SAMPLE_BIRTH, date: "2025-02-29" } }, "date"],
      ["invalid clock time 25:00", "get_kundali", { birth: { ...SAMPLE_BIRTH, time: "25:00" } }, "time"],
      ["unknown ayanamsa", "get_kundali", { birth: SAMPLE_BIRTH, options: { ayanamsa: "notReal" } }, "ayanamsa"],
      ["customStar ayanamsa", "get_kundali", { birth: SAMPLE_BIRTH, options: { ayanamsa: "customStar" } }, "ayanamsa"],
      ["non-varga division", "get_divisional_charts", { birth: SAMPLE_BIRTH, divisions: [1, 13] }, "divisions"],
      ["unknown dasha id", "get_dasha_periods", { birth: SAMPLE_BIRTH, system: "nonexistent" }, "system"],
      [
        "timeline > 300 periods",
        "get_dasha_periods",
        { birth: SAMPLE_BIRTH, system: "vimsottari", mode: "timeline", depth: 3 },
        "300",
      ],
      [
        "panchanga days > 7",
        "get_panchanga",
        { latitude: 27.7, longitude: 85.3, time_zone: "Asia/Kathmandu", days: 10 },
        "days",
      ],
      [
        "annual both age and on_date",
        "get_annual_chart",
        { birth: SAMPLE_BIRTH, age: 1, on_date: "2027-01-01" },
        "age",
      ],
      [
        "annual on_date before birth",
        "get_annual_chart",
        { birth: SAMPLE_BIRTH, on_date: "2020-01-01" },
        "on_date",
      ],
      ["station for Sun", "find_sky_events", { kind: "station", graha: "Sun" }, "graha"],
      ["ingress missing graha", "find_sky_events", { kind: "ingress" }, "graha"],
    ];

    for (const [label, tool, args, expectedText] of cases) {
      const res = await client.callTool({ name: tool, arguments: args });
      expect(res.isError, label).toBe(true);
      expect(errorText(res), label).toContain(expectedText);
    }

    // Output size guard rejects payloads over 60,000 characters
    expect(() => result({ big: "x".repeat(60_005) })).toThrow(InputError);
    expect(() => result({ big: "x".repeat(60_005) })).toThrow(/narrow the request/i);

    await transport.close();
  });

  it("handles twenty concurrent calls with different births without cross-request leakage", async () => {
    const handler = makeHandler();
    const { client, transport } = await makeClient(handler);

    const calls = Array.from({ length: 20 }, (_, i) => {
      const year = 1970 + i * 2;
      const month = String((i % 12) + 1).padStart(2, "0");
      const day = String((i % 20) + 5).padStart(2, "0");
      const hour = String((i * 3) % 24).padStart(2, "0");
      const expectedLocalPrefix = `${year}-${month}-${day}T${hour}:15:00`;
      return client
        .callTool({
          name: "get_kundali",
          arguments: {
            birth: {
              date: `${year}-${month}-${day}`,
              time: `${hour}:15`,
              utc_offset: (i % 9) - 4,
              latitude: -30 + i * 3,
              longitude: -60 + i * 10,
            },
          },
        })
        .then((res) => ({ res, expectedLocalPrefix, lat: -30 + i * 3 }));
    });

    const settled = await Promise.all(calls);
    for (const { res, expectedLocalPrefix, lat } of settled) {
      expect(res.isError).toBeFalsy();
      const chart = (res.structuredContent as { chart: { local: string; latitude: number } }).chart;
      expect(chart.local.startsWith(expectedLocalPrefix)).toBe(true);
      expect(chart.latitude).toBe(lat);
    }

    await transport.close();
  });

  it("answers 405 to MCP SSE GET, 200 plain text to browser GET, and 413 to an oversized body", async () => {
    const handler = makeHandler();

    const mcpGet = await handler.fetch(
      new Request(URL_ENDPOINT, {
        method: "GET",
        headers: { accept: "text/event-stream" },
      }),
    );
    expect(mcpGet.status).toBe(405);

    const browserGet = await handler.fetch(
      new Request(URL_ENDPOINT, {
        method: "GET",
        headers: { accept: "text/html,application/xhtml+xml" },
      }),
    );
    expect(browserGet.status).toBe(200);
    expect(browserGet.headers.get("content-type")).toContain("text/plain");
    expect(await browserGet.text()).toContain("Jyotish Studio MCP server");

    const bigBody = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
      params: { pad: "x".repeat(70_000) },
    });
    const bigRes = await handler.fetch(
      new Request(URL_ENDPOINT, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: bigBody,
      }),
    );
    expect(bigRes.status).toBe(413);
  });

  it("fails search_place with isError when the atlas cannot be loaded, while other tools keep working", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const brokenHandler = createHandler({
        now: () => FIXED_NOW,
        loadAtlases: () => {
          throw new Error("place atlas could not be loaded: public/atlas.json");
        },
      });
      const { client, transport } = await makeClient(brokenHandler);

      const searchRes = await client.callTool({
        name: "search_place",
        arguments: { query: "pokhara" },
      });
      expect(searchRes.isError).toBe(true);
      expect(errorText(searchRes)).toContain("atlas");
      expect(errSpy).toHaveBeenCalledWith("[mcp] search_place: place atlas could not be loaded: public/atlas.json");

      const kundaliRes = await client.callTool({
        name: "get_kundali",
        arguments: { birth: SAMPLE_BIRTH },
      });
      expect(kundaliRes.isError).toBeFalsy();

      await transport.close();
    } finally {
      errSpy.mockRestore();
    }
  });
});
