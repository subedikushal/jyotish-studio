/** The Nepal atlas (public/atlas-np.json), the place search over both atlases, and Nepal's clock history. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { searchPlaces } from "../src/places/search";
import { isTimeZone, zoneOffsetHours } from "../src/places/zone";

const load = (name: string) => JSON.parse(readFileSync(new URL(`../public/${name}`, import.meta.url), "utf8"));
const world = load("atlas.json");
const nepal = load("atlas-np.json");

describe("Nepal atlas", () => {
  it("holds every district and province and only places inside Nepal", () => {
    expect(nepal.districts).toHaveLength(77);
    expect(nepal.provinces.slice(1)).toEqual(["Koshi", "Madhesh", "Bagmati", "Gandaki", "Lumbini", "Karnali", "Sudurpashchim"]);
    expect(nepal.places.length).toBeGreaterThan(80000);
    expect(nepal.places[0].slice(0, 2)).toEqual(["Kathmandu", nepal.districts.findIndex((d: [string, number]) => d[0] === "Kathmandu")]);
    for (const p of nepal.places) {
      expect(p[3]).toBeGreaterThan(26.3);
      expect(p[3]).toBeLessThan(30.5);
      expect(p[4]).toBeGreaterThan(80);
      expect(p[4]).toBeLessThan(88.3);
      expect(nepal.districts[p[1]]).toBeDefined();
      expect(p[2]).toBeLessThan(nepal.locals.length);
    }
    for (const d of nepal.districts) expect(d[1] >= 1 && d[1] <= 7).toBe(true);
    // Every district has places.
    expect(new Set(nepal.places.map((p: number[]) => p[1])).size).toBe(77);
  });
});

describe("place search", () => {
  const names = (q: string, nepalOnly = false) => searchPlaces(world, nepal, q, nepalOnly);
  it("puts the city before villages of the same name and gives district and province", () => {
    const r = names("pokhara");
    expect(r[0]).toMatchObject({ name: "Pokhara", country: "Nepal", zone: "Asia/Kathmandu", place: "Pokhara, Kaski" });
    expect(r[0].detail).toContain("Kaski district, Gandaki Province, Nepal");
    expect(r[0].lat).toBeCloseTo(28.27, 1);
    expect(r.filter((x) => x.name === "Pokhara").length).toBeGreaterThan(5);
    expect(names("kathmandu")[0]).toMatchObject({ name: "Kathmandu", place: "Kathmandu", alt: 1317 });
  });
  it("narrows by district or local level after a comma", () => {
    const all = names("chainpur");
    const some = names("chainpur, bajhang");
    expect(all.length).toBeGreaterThan(some.length);
    expect(some.length).toBeGreaterThan(0);
    for (const x of some) expect(x.detail).toContain("Bajhang district");
  });
  it("finds a place by another spelling and says which place it is", () => {
    const r = names("lumbini");
    expect(r[0].name).toBe("Lumbini");
    expect(r[0].detail).toContain("Rupandehi district");
    expect(names("namche bazar")[0].detail).toContain("Solukhumbu district");
  });
  it("ranks Nepal's cities among the world's by size and keeps foreign cities out of a Nepal-only search", () => {
    expect(names("paris")[0]).toMatchObject({ name: "Paris", country: "France" });
    expect(names("new delhi")[0]).toMatchObject({ name: "New Delhi", country: "India" });
    const bir = names("bir").map((x) => `${x.name}|${x.country}`);
    expect(bir.indexOf("Birmingham|United Kingdom")).toBeLessThan(bir.indexOf("Biratnagar|Nepal"));
    expect(bir.indexOf("Biratnagar|Nepal")).toBeGreaterThanOrEqual(0);
    expect(names("bir", true).every((x) => x.country === "Nepal")).toBe(true);
    expect(names("paris", true).every((x) => x.country === "Nepal")).toBe(true);
    // Without the Nepal atlas the world list still answers.
    expect(searchPlaces(world, null, "kathmandu", false)[0]).toMatchObject({ name: "Kathmandu", country: "Nepal" });
    expect(names("k")).toEqual([]);
  });
});

describe("Nepal's clocks", () => {
  it("follow the zone database: local mean time until 1919, +5:30 to 1985, +5:45 from 1986", () => {
    const at = (y: number, m: number, d: number) => zoneOffsetHours("Asia/Kathmandu", y, m, d, 12, 0);
    expect(at(1910, 6, 1)).toBeCloseTo(5 + 41 / 60 + 16 / 3600, 3);
    expect(at(1920, 6, 1)).toBe(5.5);
    expect(at(1985, 12, 31)).toBe(5.5);
    expect(at(1986, 1, 2)).toBe(5.75);
    expect(at(2026, 11, 22)).toBe(5.75);
    expect(isTimeZone("Asia/Kathmandu")).toBe(true);
    expect(isTimeZone("America/New_York")).toBe(true);
    expect(isTimeZone("Not/A_Zone")).toBe(false);
    expect(isTimeZone("")).toBe(false);
  });
});

describe("place search in Devanagari", () => {
  it("finds the few places whose Nepali name the source carries", () => {
    const r = searchPlaces(world, nepal, "काठमाडौं", true);
    expect(r[0]?.detail).toContain("(Kathmandu)");
    expect(searchPlaces(world, nepal, "पोखरा", true)[0]?.detail).toContain("Kaski district");
  });
});
