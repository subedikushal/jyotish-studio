import { describe, expect, it } from "vitest";
import * as E from "../src/engine";

/** India's independence chart, whose published positions (Lahiri, apparent, true node) are widely quoted. */
const india: E.BirthData = { name: "India", year: 1947, month: 8, day: 15, hour: 0, minute: 0, second: 1, tz: 5.5, lat: 28 + 40 / 60, lon: 77 + 13 / 60 };
const classic: E.CalcOptions = { ...E.DEFAULT_OPTIONS, ayanamsa: "lahiri", positions: "apparent", nodes: "true" };
const chart = E.computeChart(india, classic);
const pos = (id: string) => [chart.bodies[id].sign, Math.floor(chart.bodies[id].deg), Math.floor((chart.bodies[id].deg % 1) * 60)];
const ymd = (jd: number) => { const d = E.fromJulianDay(jd + 5.5 / 24); return [d.year, d.month, d.day]; };

describe("chart", () => {
  it("reproduces the published positions of the India 1947 chart to the arcminute", () => {
    expect(pos("Lagna")).toEqual([1, 7, 46]);
    expect(pos("Sun")).toEqual([3, 27, 59]);
    expect(pos("Moon")).toEqual([3, 3, 59]);
    expect(pos("Mars")).toEqual([2, 7, 27]);
    expect(pos("Mercury")).toEqual([3, 13, 40]);
    expect(pos("Jupiter")).toEqual([6, 25, 52]);
    expect(pos("Venus")).toEqual([3, 22, 33]);
    expect(pos("Saturn")).toEqual([3, 20, 28]);
    expect(pos("Rahu")).toEqual([1, 5, 44]);
    expect(chart.bodies.Ketu.lon).toBeCloseTo(E.norm360(chart.bodies.Rahu.lon + 180), 9);
  });
  it("casts the chart under the Jagannatha, Surya Siddhanta and chosen-star ayanamsas", () => {
    const withAyanamsa = (ayanamsa: E.AyanamsaId, extra: Partial<E.CalcOptions> = {}) => E.computeChart(india, { ...E.DEFAULT_OPTIONS, ayanamsa, ...extra });
    const chitra = withAyanamsa("trueChitra");
    // Along the plane of the solar system the Sun moves 0.3″ and the Moon about 6′ from their True Chitrapaksha places; Ketu stays opposite Rahu to within the tilt of the plane.
    const jag = withAyanamsa("jagannatha");
    expect(Math.abs(E.diff180(jag.bodies.Moon.lon, chitra.bodies.Moon.lon)) * 60).toBeGreaterThan(3);
    expect(Math.abs(E.diff180(jag.bodies.Moon.lon, chitra.bodies.Moon.lon)) * 60).toBeLessThan(10);
    expect(Math.abs(E.diff180(jag.bodies.Sun.lon, chitra.bodies.Sun.lon)) * 60).toBeLessThan(6);
    expect(Math.abs(E.diff180(jag.bodies.Ketu.lon, jag.bodies.Rahu.lon + 180))).toBeLessThan(0.1);
    // The Surya Siddhanta ayanamsa was 21°43′30″ in August 1947, 1°23′ less than True Chitrapaksha, so every longitude is that much greater.
    const sss = withAyanamsa("suryaSiddhanta");
    expect(sss.ayanamsa).toBeCloseTo(21.72495, 4);
    expect(E.diff180(sss.bodies.Sun.lon, chitra.bodies.Sun.lon)).toBeCloseTo(chitra.ayanamsa - sss.ayanamsa, 6);
    // A chosen star defaults to Spica at 180°, the same as True Chitrapaksha.
    expect(withAyanamsa("customStar").bodies.Moon.lon).toBeCloseTo(chitra.bodies.Moon.lon, 9);
    expect(E.norm360(withAyanamsa("customStar", { customStar: { ...E.STARS.Aldebaran, lon: 46 + 40 / 60 } }).bodies.Moon.lon)).toBeCloseTo(withAyanamsa("rohiniPaksha").bodies.Moon.lon, 9);
    // Spica at 180° measured along the plane of the solar system is the Jagannatha ayanamsa.
    const plane = withAyanamsa("customStar", { customStar: { ...E.DEFAULT_CUSTOM_STAR, solarPlane: true } });
    for (const id of ["Lagna", "Sun", "Moon", "Rahu", "Saturn"]) expect(plane.bodies[id].lon).toBeCloseTo(jag.bodies[id].lon, 9);
  });
  it("agrees with the reference program's own output for the India chart (default options)", () => {
    // Values read from the running program (Jagannatha Hora 8.0, complete-calculations text, as shipped).
    const c = E.computeChart(india);
    const lon = (sign: number, d: number, m: number, sec: number) => sign * 30 + d + m / 60 + sec / 3600;
    const planets: [string, number][] = [["Sun", lon(3, 28, 0, 35.16)], ["Moon", lon(3, 3, 59, 56.63)], ["Mars", lon(2, 7, 28, 43.15)], ["Mercury", lon(3, 13, 42, 5.42)], ["Jupiter", lon(6, 25, 53, 43.53)], ["Venus", lon(3, 22, 35, 18.98)], ["Saturn", lon(3, 20, 29, 44.41)], ["Rahu", lon(1, 5, 5, 5.43)], ["Ketu", lon(7, 5, 5, 5.43)]];
    for (const [id, want] of planets) expect(Math.abs(E.diff180(c.bodies[id].lon, want)) * 3600, id).toBeLessThan(5);
    // The program leaves the nutation in longitude (−13.05″ that night) in its lagna; the site takes it out of lagna and planets alike.
    expect(E.diff180(c.bodies.Lagna.lon, lon(1, 7, 47, 6.6)) * 3600).toBeCloseTo(13.1, 0);
    // Sunrise 5:52:59.37 and sunset 18:58:26 IST on the 14th, for the geometric Sun; 45.2928 ghatis to the birth.
    const ist = (jd: number) => (((jd + 5.5 / 24 + 0.5) % 1) * 86400);
    expect(Math.abs(ist(c.panchanga.sunrise!) - (5 * 3600 + 52 * 60 + 59.37))).toBeLessThan(0.3);
    expect(Math.abs(ist(c.panchanga.sunset!) - (18 * 3600 + 58 * 60 + 26))).toBeLessThan(1);
    expect((c.jd - c.panchanga.sunrise!) * 60).toBeCloseTo(45.2928, 3);
    // Points that do not depend on the lagna, within a few seconds of arc; the fast lagnas within half a minute.
    const points: [string, number, number][] = [["BL", lon(0, 29, 2, 28.87), 3], ["HL", lon(10, 0, 47, 53.49), 5], ["GL", lon(1, 6, 4, 7.35), 10], ["VL", lon(5, 2, 25, 16.67), 40], ["PP", lon(5, 3, 8, 47.58), 40], ["IL", lon(1, 3, 59, 56.63), 2], ["BB", lon(2, 4, 32, 31.03), 2], ["Dhuma", lon(8, 11, 20, 35.16), 3], ["Upaketu", lon(2, 28, 0, 35.16), 3], ["SL", lon(1, 25, 45, 35.55), 20], ["Gulika", lon(2, 4, 52, 8.58), 20], ["Mandi", lon(2, 14, 10, 46.69), 20]];
    for (const [id, want, tol] of points) expect(Math.abs(E.diff180(c.bodies[id].lon, want)) * 3600, id).toBeLessThan(tol);
    expect(E.charaKarakas(c).map((k) => k.graha)).toEqual(["Sun", "Jupiter", "Rahu", "Venus", "Saturn", "Mercury", "Mars", "Moon"]);
    // The ayanamsa as the program shows it (mean): 23°06′37.20″.
    expect(Math.abs(c.ayanamsaMean - (23 + 6 / 60 + 37.2 / 3600)) * 3600).toBeLessThan(0.5);
    // Tithi Sphuta 5 Pi 59′21″, Yoga Sphuta (Sun-Moon) 2 Sc 00′32″, Rahu Tithi Sphuta 7 Cp 04′30″; varnadas of houses 2 to 12 and of the lagna.
    for (const [id, want] of [["TithiSphuta", lon(11, 5, 59, 21.47)], ["SunMoonSphuta", lon(7, 2, 0, 31.79)], ["RahuTithiSphuta", lon(9, 7, 4, 30.27)]] as [string, number][]) expect(Math.abs(E.diff180(c.bodies[id].lon, want)) * 3600, id).toBeLessThan(3);
    expect([c.bodies.Varnada.sign, ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => c.bodies[`V${h}`].sign)]).toEqual([0, 1, 4, 5, 8, 1, 0, 1, 8, 5, 4, 1]);
    const p = c.panchanga;
    expect([p.horaLord, E.SIGN_ABBR[p.horaSign!], p.mahakalaHora, E.SIGN_ABBR[p.mahakalaHoraSign!], p.kaalaLord]).toEqual(["Mercury", "Cn", "Venus", "Sg", "Mars"]);
    // Ashtakavarga rows of the lagna, the Sun and Saturn, and the three pindas of the Sun.
    const av = E.ashtakavarga(c);
    expect(av.bav.Lagna).toEqual([6, 4, 4, 5, 4, 4, 6, 3, 4, 1, 4, 4]);
    expect(av.bav.Sun).toEqual([6, 4, 4, 4, 4, 3, 3, 1, 4, 4, 5, 6]);
    expect(av.bav.Saturn).toEqual([3, 7, 2, 2, 4, 3, 3, 2, 4, 1, 4, 4]);
    expect(av.pinda.Sun).toEqual({ rasi: 120, graha: 89, sodhya: 209 });
    // Vimsopaka in the ten- and sixteen-varga schemes, and Mercury's shadbala (the one planet the natonnata correction leaves alone).
    const vs = Object.fromEntries(E.vargaStrengths(c).map((r) => [r.graha, r.vimsopaka]));
    expect([vs.Sun.Dasavarga, vs.Moon.Shodasavarga, vs.Saturn.Shadvarga, vs.Ketu.Shodasavarga].map((x) => Math.round(x * 100) / 100)).toEqual([12.98, 14.02, 12.2, 8.85]);
    expect(E.shadbala(c).find((r) => r.graha === "Mercury")!.total).toBeCloseTo(474.04, 0);
    // Moods as the program lists them.
    const moods = Object.fromEntries(E.avasthas(c).map((a) => [a.graha, a.moods.map((m) => m.split(" ")[0]).join(",")]));
    expect([moods.Venus, moods.Ketu, moods.Rahu]).toEqual(["Duhkhita,Vikala,Kopita", "Swastha,Duhkhita,Khala", "Mudita"]);
  });
  it("gives the panchanga of the moment", () => {
    expect(E.NAKSHATRAS[chart.panchanga.nakshatra]).toBe("Pushya");
    expect(E.WEEKDAYS[chart.panchanga.weekday]).toBe("Thursday"); // before sunrise, so still Thursday's Vedic day
    expect(chart.panchanga.isDay).toBe(false);
    expect(chart.panchanga.tithi).toBeGreaterThanOrEqual(27);
  });
  it("finds the kaala lord, the Mahakala hora and the choghadiya", () => {
    // Rahu kaalam is the part of the day whose kaala lord is Rahu: the 8th on Sunday, 2nd on Monday, 7th, 5th, 6th, 4th and 3rd on the days after.
    expect([0, 1, 2, 3, 4, 5, 6].map((w) => [0, 1, 2, 3, 4, 5, 6, 7].findIndex((k) => E.kaalaLordOf(w, k) === "Rahu") + 1)).toEqual([8, 2, 7, 5, 6, 4, 3]);
    // The day's first kaala belongs to the weekday lord; the night's first to the fifth from it in the order of the directions.
    expect([0, 1, 2, 3, 4, 5, 6].map((w) => E.kaalaLordOf(w, 0))).toEqual(["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"]);
    expect([0, 1, 2, 3, 4, 5, 6].map((w) => E.kaalaLordOf(w, 8))).toEqual(["Venus", "Jupiter", "Saturn", "Rahu", "Moon", "Sun", "Mars"]);
    const p = chart.panchanga;
    // Midnight of a Thursday (Vedic day) in Delhi, five hours into a night of nearly eleven: the fourth kaala and the fourth choghadiya of the night.
    expect(p.kaalaLord).toBe("Mars");
    expect(E.CHOGHADIYA_NAMES[p.choghadiya!]).toBe("Kaal");
    // 6 a.m. local mean time is 6:21:08 on the clock, so midnight is 17.65 hours into the Mahakala day: the 18th hora of Thursday, Venus, and its eighth five-minute part counted from Taurus at night.
    expect(p.mahakalaHora).toBe("Venus");
    expect(p.mahakalaHoraSign).toBe(8);
    // The Mahakala night began twelve hours after 6 a.m. local mean time; 5.65 hours into it is the fourth of its eight parts, which on a Thursday night run Moon, Rahu, Sun, Mars.
    expect(p.mahakalaKaalaLord).toBe("Mars");
    expect(p.horaSign).toBeGreaterThanOrEqual(0);
    // With the weekday changing at 6 a.m. local mean time the hora lord is the Mahakala one.
    const lmt = E.computeChart(india, { ...classic, weekdayAt6amLmt: true }).panchanga;
    expect([lmt.weekday, lmt.horaLord, lmt.horaSign]).toEqual([4, "Venus", 8]);
  });
  it("derives upagrahas from the Sun by the fixed arcs", () => {
    const sun = chart.bodies.Sun.lon;
    expect(chart.bodies.Dhuma.lon).toBeCloseTo(E.norm360(sun + 133 + 20 / 60), 9);
    expect(chart.bodies.Upaketu.lon).toBeCloseTo(E.norm360(sun - 30), 9);
    expect(E.norm360(chart.bodies.Mandi.lon - chart.bodies.Gulika.lon)).toBeLessThan(25); // same portion, later moment
  });
  it("moves the special lagnas at the rates read from the reference program", () => {
    const p = chart.panchanga;
    const hours = (chart.jd - p.sunrise!) * 24;
    const rise = E.grahaLongitude("Sun", p.sunrise!, classic);
    const at = (rate: number) => E.norm360(rise + hours * rate);
    expect(chart.bodies.BL.lon).toBeCloseTo(at(15), 6);
    expect(chart.bodies.HL.lon).toBeCloseTo(at(30), 6);
    expect(chart.bodies.GL.lon).toBeCloseTo(at(75), 6);
    expect(chart.bodies.VL.lon).toBeCloseTo(at(300), 6); // four signs per ghati
    expect(chart.bodies.Kunda.lon).toBeCloseTo(E.norm360(chart.bodies.Lagna.lon * 81), 6);
    const cont = E.computeChart(india, { ...classic, continuousSpecialLagnas: true });
    expect(cont.bodies.HL.lon).toBeCloseTo(E.norm360(cont.bodies.Sun.lon + hours * 30), 6);
    expect(chart.bodies.PranaSphuta.lon).toBeCloseTo(E.norm360(chart.bodies.Lagna.lon * 5 + chart.bodies.Gulika.lon), 6);
  });
  it("defaults to the reference program's recovered defaults", () => {
    const d = E.computeChart(india);
    expect(d.opts.ayanamsa).toBe("trueChitra");
    expect(d.opts.nodes).toBe("mean");
    expect(d.opts.positions).toBe("true");
    expect(Math.abs(d.ayanamsa - chart.ayanamsa)).toBeLessThan(0.05);
  });
});

describe("vargas", () => {
  const sign = (lon: number, n: number, o?: Partial<E.VargaOptions>) => E.varga(lon, n, { ...E.DEFAULT_VARGA_OPTIONS, ...o }).sign;
  it("maps navamsas cyclically from Aries", () => {
    expect(sign(0.1, 9)).toBe(0);
    expect(sign(29.9, 9)).toBe(8);
    expect(sign(30.1, 9)).toBe(9); // Taurus starts from Capricorn
    expect(sign(60.1, 9)).toBe(6); // Gemini starts from Libra
    expect(sign(90.1, 9)).toBe(3); // Cancer starts from Cancer
  });
  it("applies the Parasara rules for the common vargas", () => {
    expect(sign(1, 2, { hora: "parasara" })).toBe(4);
    expect(sign(16, 2, { hora: "parasara" })).toBe(3);
    expect(sign(31, 2, { hora: "parasara" })).toBe(3);
    expect(sign(12, 3)).toBe(4); // second drekkana of Aries: Leo
    expect(sign(35, 7)).toBe(8); // Taurus 5 deg: second saptamsa counted from Scorpio
    expect(sign(35, 10)).toBe(10); // Taurus 5 deg: second dasamsa counted from Capricorn
    expect(sign(3, 12)).toBe(1);
    expect(sign(1, 30)).toBe(0);
    expect(sign(31, 30)).toBe(1);
    expect(sign(29, 60)).toBe(10); // 59th shashtyamsa of Aries
  });
  it("implements the hora variants recovered from the reference program", () => {
    // Uma-Shambhu: bicyclical, mirrored inside even signs; solar horas fall in odd signs.
    expect(sign(1, 2)).toBe(0);
    expect(sign(16, 2)).toBe(1);
    expect(sign(31, 2)).toBe(3);
    expect(sign(46, 2)).toBe(2);
    expect(sign(1, 2, { hora: "parivritti" })).toBe(0);
    expect(sign(46, 2, { hora: "parivritti" })).toBe(3);
    expect(sign(16, 2, { hora: "samasaptaka" })).toBe(6);
    expect(sign(1, 2, { hora: "kashinatha" })).toBe(7); // solar hora of Aries: Mars's day sign
    expect(sign(16, 2, { hora: "jagannatha" })).toBe(0);
  });
  it("implements the variants read from the reference program's varga functions", () => {
    // D-8 Raman: movable from Aries, fixed from Leo, dual from Sagittarius.
    expect(sign(31, 8, { ashtamsa: "raman" })).toBe(4);
    expect(sign(31, 8)).toBe(8);
    // D-9 Kalachakra: in the second 40-degree block the regular sign goes through the table (Aries -> Scorpio, Cancer -> Cancer).
    expect(sign(41, 9, { navamsa: "kalachakra" })).toBe(7);
    expect(sign(51, 9, { navamsa: "kalachakra" })).toBe(3);
    expect(sign(81, 9, { navamsa: "kalachakra" })).toBe(sign(81, 9));
    expect(sign(10, 9, { navamsa: "kalachakra" })).toBe(sign(10, 9));
    // D-9 Krishna Mishra: Taurus counts backward from Capricorn; the uniform form ends there.
    expect(sign(31, 9, { navamsa: "krishnaMishra" })).toBe(9);
    expect(sign(59, 9, { navamsa: "krishnaMishra" })).toBe(1);
    expect(sign(31, 9, { navamsa: "evenReversal" })).toBe(5);
    expect(sign(59, 9, { navamsa: "evenReversal" })).toBe(9);
    // D-11 anti-zodiacal: sign minus part plus eleven.
    expect(sign(1, 11, { rudramsa: "raman" })).toBe(11);
    expect(sign(31, 11, { rudramsa: "raman" })).toBe(0);
    expect(sign(31, 11)).toBe(11);
    // Even-sign reversal in D-12, D-16, D-20, D-27.
    expect(sign(31, 12, { dwadasamsa: "evenReversal" })).toBe(0);
    expect(sign(1, 12, { dwadasamsa: "evenReversal" })).toBe(0);
    expect(sign(31, 16, { shodasamsa: "evenReversal" })).toBe(7);
    expect(sign(31, 20, { vimsamsa: "evenReversal" })).toBe(3);
    expect(sign(31, 27, { nakshatramsa: "evenReversal" })).toBe(5);
    // D-24: default counts Taurus from Cancer forward; the other two forms.
    expect(sign(32, 24)).toBe(4);
    expect(sign(32, 24, { siddhamsa: "evenReversal" })).toBe(2);
    expect(sign(32, 24, { siddhamsa: "doubleReversal" })).toBe(5);
    // D-60 forms.
    expect(sign(31, 60, { shashtyamsa: "fromAries" })).toBe(2);
    expect(sign(31, 60, { shashtyamsa: "fromSignReversed" })).toBe(10);
    expect(sign(31, 60, { shashtyamsa: "fromAriesReversed" })).toBe(9);
    // D-81 is the navamsa of the navamsa, D-108 the dwadasamsa of the navamsa, D-144 of the dwadasamsa.
    for (let lon = 0.4137; lon < 360; lon += 3.7001) {
      expect(sign(lon, 81)).toBe(sign(E.varga(lon, 9).lon, 9));
      expect(sign(lon, 108)).toBe(sign(E.varga(lon, 9).lon, 12));
      expect(sign(lon, 144)).toBe(sign(E.varga(lon, 12).lon, 12));
    }
    expect(sign(31, 108, { ashtottaramsa: "rasi108" })).toBe(4);
  });
  it("keeps divisional longitudes inside the varga sign", () => {
    for (const n of E.VARGAS.map((v) => v.n)) for (let lon = 0.37; lon < 360; lon += 7.3) {
      const v = E.varga(lon, n);
      expect(Math.floor(v.lon / 30)).toBe(v.sign);
    }
  });
});

describe("nadyamsa", () => {
  it("numbers the 150 divisions by the sign's counting rule", () => {
    expect(E.nadyamsaOf(0.05, true)).toMatchObject({ index: 0, number: 1, name: "Vasudha", secondHalf: false });
    expect(E.nadyamsaOf(0.15, true).secondHalf).toBe(true);
    expect(E.nadyamsaOf(30.05, true).number).toBe(150); // fixed sign: counted backward
    expect(E.nadyamsaOf(60.05, true).number).toBe(76); // dual sign: from the 76th
    expect(E.nadyamsaOf(29.99, true).name).toBe("Parameswari");
  });
  it("uses the non-uniform boundaries of Chandra Kala Nadi", () => {
    expect(E.nadyamsaOf(0.49).index).toBe(0); // the first division runs to 252/504 = 0.5 degree
    expect(E.nadyamsaOf(0.51).index).toBe(1);
    expect(E.nadyamsaOf(0.3).secondHalf).toBe(true);
    expect(E.nadyamsaOf(29.6).index).toBe(149); // the last one starts at 14868/504 = 29.5 degrees
    expect(E.nadyamsaOf(0.51, false, true).name).toBe("Vaishnavi");
    expect(E.NADYAMSA_NAMES_CKN).toHaveLength(150);
    expect(E.NADYAMSA_NAMES_RAJAN).toHaveLength(150);
    // The two sequences part at the sixth name, where Rajan has two names for one of Deva Keralam's, and end alike.
    expect([E.NADYAMSA_NAMES_CKN[5], E.NADYAMSA_NAMES_RAJAN[5], E.NADYAMSA_NAMES_RAJAN[6]]).toEqual(["Sudhakarasama", "Sadaakari", "Samaa"]);
    expect([E.NADYAMSA_NAMES_CKN[149], E.NADYAMSA_NAMES_RAJAN[149]]).toEqual(["Parameswari", "Parameswari"]);
  });
  it("cuts the sign where the sixteen vargas of Parasara cut it", () => {
    // 150 pieces: the first ends with the first shashtyamsa (half a degree), the second with the first akshavedamsa (40 minutes).
    expect([0.49, 0.51, 0.66, 0.67, 0.74, 0.76].map((d) => E.nadyamsaOf(d).index)).toEqual([0, 1, 1, 2, 2, 3]);
    // Every boundary of a varga is a boundary of a nadyamsa: just before and after the start of the second navamsa.
    expect(E.nadyamsaOf(10 / 3 - 0.001).index + 1).toBe(E.nadyamsaOf(10 / 3 + 0.001).index);
  });
});

describe("derived points", () => {
  it("finds the arudha lagna and the chara karakas", () => {
    expect(E.bhavaArudhas(chart)[0]).toBe(5); // Venus, lord of Taurus, is in the 3rd: the pada is Virgo
    const k = E.charaKarakas(chart);
    expect(k.map((x) => x.graha)).toEqual(["Sun", "Jupiter", "Rahu", "Venus", "Saturn", "Mercury", "Mars", "Moon"]);
    expect(E.charaKarakas(E.computeChart(india, { ...classic, karakas: 7 })).map((x) => x.graha)).toEqual(["Sun", "Jupiter", "Venus", "Saturn", "Mercury", "Mars", "Moon"]);
  });
  it("applies the mixed karaka scheme: seven, or eight with the fixed significators at a tie", () => {
    const mixed = (c: E.Chart) => E.charaKarakas({ ...c, opts: { ...c.opts, karakasMixed: true } }).map((x) => `${x.abbr} ${x.graha}`);
    // No two planets share a whole degree (27, 25, 22, 20, 13, 7, 3): seven karakas, the fourth serving as both Matri and Putra.
    expect(mixed(chart)).toEqual(["AK Sun", "AmK Jupiter", "BK Venus", "MK/PK Saturn", "PiK Mercury", "GK Mars", "DK Moon"]);
    // Venus moved to 20°50′, the same degree as Saturn: Rahu joins (24°16′ from the end of its sign), and at the tie the higher place goes to the fixed significator of the mother, the stronger of the Moon and Mars; Venus moves down and Saturn drops out.
    const tie: E.Chart = { ...chart, bodies: { ...chart.bodies, Venus: { ...chart.bodies.Venus, lon: 90 + 20 + 50 / 60, deg: 20 + 50 / 60 } } };
    expect(mixed(tie)).toEqual(["AK Sun", "AmK Jupiter", "BK Rahu", "MK Moon", "PiK Venus", "PK Mercury", "GK Mars", "DK Moon"]);
  });
  it("reads the avasthas as the reference program does", () => {
    const a = Object.fromEntries(E.avasthas(chart).map((x) => [x.graha, x]));
    const first = (list: string[]) => list.map((x) => x.split(" ")[0]);
    // Age: sixths of the sign, counted from the end in even signs.
    expect(first(E.GRAHAS.map((g) => a[g].age))).toEqual(["Bala", "Mrita", "Kumara", "Yuva", "Mrita", "Kumara", "Kumara", "Mrita", "Mrita"]);
    // Alertness by the natural relationship with the sign lord: the Sun in the Moon's sign dreams, Mercury there sleeps, the Moon and Ketu in their own signs are awake.
    expect(first(E.GRAHAS.map((g) => a[g].alertness))).toEqual(["Swapna", "Jagrat", "Sushupti", "Sushupti", "Sushupti", "Sushupti", "Sushupti", "Swapna", "Jagrat"]);
    // Moods by the compound relationship, and every other state that applies: two malefics with a benefic cripple it, Venus within 6° of the Sun is angry, Ketu in Scorpio is content in its own sign yet in the sign of a great enemy and of a malefic.
    expect(first(a.Sun.moods)).toEqual(["Deena"]);
    expect(first(a.Moon.moods)).toEqual(["Swastha", "Vikala"]);
    expect(first(a.Mercury.moods)).toEqual(["Duhkhita", "Vikala"]);
    expect(first(a.Venus.moods)).toEqual(["Duhkhita", "Vikala", "Kopita"]);
    expect(first(a.Saturn.moods)).toEqual(["Duhkhita"]);
    expect(first(a.Rahu.moods)).toEqual(["Mudita"]);
    expect(first(a.Ketu.moods)).toEqual(["Swastha", "Duhkhita", "Khala"]);
    // Activity of the Sun: star 9 × navamsa 9 × planet 1, plus lagna sign 1, 45 ghatis, the Moon's star 7 and 3 = 137, the fifth of twelve; its strength for the five sounds.
    expect(a.Sun.activity).toBe("Gamana");
    expect(first(a.Sun.intensities)).toEqual(["Drishti", "Cheshta", "Vicheshta", "Drishti", "Cheshta"]);
  });
  it("computes rasi drishti", () => {
    expect(E.rasiDrishti(0).sort((a, b) => a - b)).toEqual([4, 7, 10]); // Aries aspects Leo, Scorpio, Aquarius
    expect(E.rasiDrishti(1).sort((a, b) => a - b)).toEqual([3, 6, 9]); // Taurus aspects Cancer, Libra, Capricorn
    expect(E.rasiDrishti(2).sort((a, b) => a - b)).toEqual([5, 8, 11]);
  });
  it("gives full aspect strength at opposition and none in the next sign", () => {
    expect(E.drishtiValue("Sun", 10, 190)).toBe(60);
    expect(E.drishtiValue("Sun", 10, 25)).toBe(0);
    // Saturn's third-house aspect peaks where the third sign begins and then eases off; Mars keeps full strength through the 7th sign.
    expect(E.drishtiValue("Saturn", 0, 60)).toBe(60);
    expect(E.drishtiValue("Saturn", 0, 75)).toBe(52.5);
    expect(E.drishtiValue("Saturn", 0, 45)).toBe(30);
    expect(E.drishtiValue("Mars", 0, 200)).toBe(60);
    expect(E.drishtiValue("Mars", 0, 90)).toBe(60);
    expect(E.drishtiValue("Jupiter", 0, 120)).toBe(60);
    expect(E.drishtiValue("Jupiter", 0, 240)).toBe(60);
    // The special curves meet the general one at their ends.
    expect(E.drishtiValue("Jupiter", 0, 150)).toBe(E.drishtiValue("Sun", 0, 150));
    expect(E.drishtiValue("Saturn", 0, 299.999)).toBeCloseTo(0, 2);
  });
  it("lists thirty-six sahamas", () => {
    expect(E.sahamas(chart)).toHaveLength(36);
  });
  it("exchanges the terms of a sahama at night and tests the lagna for the extra thirty degrees", () => {
    const sa = Object.fromEntries(E.sahamas(chart).map((x) => [x.name, x.lon]));
    const L = (id: string) => chart.bodies[id].lon;
    // A night birth: Punya is Sun - Moon + lagna; the lagna (37.8°) is outside the arc from the Moon (94°) to the Sun (118°), so 30° are added.
    expect(sa.Punya).toBeCloseTo(E.norm360(L("Sun") - L("Moon") + L("Lagna") + 30), 9);
    // Bhratri keeps its terms by night: Jupiter - Saturn + lagna; the lagna is outside the arc from Saturn (110°) to Jupiter (206°).
    expect(sa.Bhratri).toBeCloseTo(E.norm360(L("Jupiter") - L("Saturn") + L("Lagna") + 30), 9);
    // Putra exchanges: Moon - Jupiter + lagna; the arc from Jupiter (206°) forward to the Moon (94°) passes the lagna, so nothing is added.
    expect(sa.Putra).toBeCloseTo(E.norm360(L("Moon") - L("Jupiter") + L("Lagna")), 9);
    // Gaurava ends on the Sun, yet the test point is still the lagna: Moon - Jupiter + Sun with nothing added.
    expect(sa.Gaurava).toBeCloseTo(E.norm360(L("Moon") - L("Jupiter") + L("Sun")), 9);
  });
});

describe("strengths", () => {
  const av = E.ashtakavarga(chart);
  it("keeps the fixed ashtakavarga totals", () => {
    const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
    expect(sum(av.bav.Sun)).toBe(48);
    expect(sum(av.bav.Moon)).toBe(49);
    expect(sum(av.bav.Mars)).toBe(39);
    expect(sum(av.bav.Mercury)).toBe(54);
    expect(sum(av.bav.Jupiter)).toBe(56);
    expect(sum(av.bav.Venus)).toBe(52);
    expect(sum(av.bav.Saturn)).toBe(39);
    expect(sum(av.bav.Lagna)).toBe(49);
    expect(sum(av.sav)).toBe(337);
    expect(sum(E.ashtakavarga(chart, 1, true).bav.Moon)).toBe(49);
  });
  it("produces shadbala components within their ranges", () => {
    for (const r of E.shadbala(chart)) {
      expect(r.uchcha).toBeGreaterThanOrEqual(0);
      expect(r.uchcha).toBeLessThanOrEqual(60);
      expect(r.dig).toBeGreaterThanOrEqual(0);
      expect(r.dig).toBeLessThanOrEqual(60);
      expect(r.cheshta).toBeGreaterThanOrEqual(0);
      expect(r.cheshta).toBeLessThanOrEqual(60);
      expect(r.rupas).toBeGreaterThan(3);
      expect(r.rupas).toBeLessThan(12);
    }
    expect(E.shadbala(chart).find((r) => r.graha === "Jupiter")!.tribhaga).toBe(60);
  });
  it("computes the shadbala components by the recovered rules", () => {
    const sb = Object.fromEntries(E.shadbala(chart).map((r) => [r.graha, r]));
    // Born before sunrise on a Friday: still Thursday, so Jupiter has the weekday; second third of the night is Venus's.
    expect(sb.Jupiter.vara).toBe(45);
    expect(sb.Venus.tribhaga).toBe(60);
    expect(E.SEVEN.filter((g) => sb[g].vara > 0)).toEqual(["Jupiter"]);
    expect(E.SEVEN.filter((g) => sb[g].abda > 0)).toHaveLength(1);
    expect(E.SEVEN.filter((g) => sb[g].masa > 0)).toHaveLength(1);
    expect(E.SEVEN.filter((g) => sb[g].hora > 0)).toHaveLength(1);
    // Kendradi: Jupiter in the 6th from Taurus is cadent, Mars in the 2nd succedent.
    expect(sb.Jupiter.kendradi).toBe(15);
    expect(sb.Mars.kendradi).toBe(30);
    // Uchcha bala from the debilitation points: the Sun at 117°59′ is 72°01′ from 190°.
    expect(sb.Sun.uchcha).toBeCloseTo(72.02 / 3, 1);
    // Dig bala: Saturn is powerless at the lagna itself.
    expect(sb.Saturn.dig).toBeCloseTo((chart.bodies.Saturn.lon - chart.bodies.Lagna.lon) / 3, 6);
    // A waning Moon 24° from the Sun is malefic; Mercury, with the Sun, Moon, Saturn and Venus within 15°, turns malefic too.
    const nature = E.strengthNatures(chart);
    expect(nature.Moon).toBe(false);
    expect(nature.Mercury).toBe(false);
    expect(sb.Moon.paksha).toBeCloseTo(2 * (60 - 24 / 3), 0);
    expect(sb.Jupiter.paksha).toBeCloseTo(24 / 3, 0);
    // The Sun's and the Moon's cheshta is left out of their totals.
    expect(sb.Sun.total).toBeCloseTo(sb.Sun.sthana + sb.Sun.dig + sb.Sun.kala + sb.Sun.naisargika + sb.Sun.drik, 9);
    expect(sb.Mars.total).toBeCloseTo(sb.Mars.sthana + sb.Mars.dig + sb.Mars.kala + sb.Mars.cheshta + sb.Mars.naisargika + sb.Mars.drik, 9);
    // Saptavargaja: every varga gives between 1.875 and 45.
    for (const g of E.SEVEN) {
      expect(sb[g].saptavargaja).toBeGreaterThanOrEqual(7 * 1.875);
      expect(sb[g].saptavargaja).toBeLessThanOrEqual(45 + 6 * 30);
    }
  });
  it("gives vimsopaka between 5 and 20", () => {
    for (const r of E.vargaStrengths(chart)) for (const v of Object.values(r.vimsopaka)) {
      expect(v).toBeGreaterThanOrEqual(5);
      expect(v).toBeLessThanOrEqual(20);
    }
  });
});

describe("shadbala parts corrected against the classical definitions", () => {
  it("measures natonnata from apparent midnight, drekkana bala by thirds of the sign and ayana bala from the tropical longitude", () => {
    const sb = Object.fromEntries(E.shadbala(chart).map((r) => [r.graha, r]));
    // 00:00:01 IST at 77°13′ E is 23:38:53 local mean time; with the Sun 4.5 minutes slow in mid-August that is about 25.7 minutes (6.4°) before apparent midnight: 6.4 / 3.
    expect(sb.Sun.natonnata).toBeCloseTo(2.1, 0);
    expect(sb.Moon.natonnata).toBeCloseTo(60 - sb.Sun.natonnata, 9);
    expect(sb.Mercury.natonnata).toBe(60);
    // Thirds of the sign: Sun 27°59′ (3rd, male: none), Moon 3°59′ (1st, female: none), Mars 7°27′ (1st, male), Mercury 13°40′ (2nd, neuter), Jupiter 25°52′ (3rd, male: none), Venus 22°33′ (3rd, female), Saturn 20°28′ (3rd, neuter: none). The same under any drekkana definition.
    const thirds = [0, 0, 15, 15, 0, 15, 0];
    expect(E.SEVEN.map((g) => sb[g].drekkana)).toEqual(thirds);
    const somanatha = E.computeChart(india, { ...classic, varga: { ...E.DEFAULT_VARGA_OPTIONS, drekkana: "somanatha" } });
    expect(E.shadbala(somanatha).map((r) => r.drekkana)).toEqual(thirds);
    // The Sun's tropical longitude is 141°05′: bhuja 38°55′, declination 14°41′ north by the table, (24 + 14.68) × 1.25, doubled for the Sun.
    expect(sb.Sun.ayana).toBeCloseTo(96.7, 0);
    // Parasara's seven-varga weights in the order of the vargas.
    expect(E.VARGA_SCHEMES.Saptavarga).toEqual({ 1: 5, 2: 2, 3: 3, 7: 2.5, 9: 4.5, 12: 2, 30: 1 });
  });
});

describe("Tajaka strengths", () => {
  it("finds the hadda lords", () => {
    expect([0, 8, 29.9, 57.5, 342, 345.9].map((lon) => E.haddaLord(lon))).toEqual(["Jupiter", "Venus", "Saturn", "Mars", "Jupiter", "Jupiter"]);
  });
  it("computes the five-fold, twelve-fold and harsha strengths", () => {
    const t = Object.fromEntries(E.tajakaStrengths(chart).map((r) => [r.graha, r]));
    // Sun at 27°59′ Cancer: a friend's sign 15, exaltation 72°01′ / 9 = 8.00, Saturn's hadda (an enemy) 3.75, drekkana in Pisces (a friend) 5, navamsa in Pisces 2.5; a quarter of 34.25.
    expect([t.Sun.kshetra, t.Sun.hadda, t.Sun.drekkana, t.Sun.navamsa, t.Sun.haddaLord]).toEqual([15, 3.75, 5, 2.5, "Saturn"]);
    expect(t.Sun.pancha).toBeCloseTo(8.563, 2);
    expect(t.Sun.panchaGrade).toBe("Ordinary");
    // Mars at 7°27′ Gemini: an enemy's sign 7.5, exaltation 5.62, Venus's hadda 3.75, drekkana in Gemini 2.5, navamsa in Sagittarius 2.5.
    expect(t.Mars.pancha).toBeCloseTo(5.467, 2);
    // Harsha bala: the Moon in the 3rd in her own sign, a feminine house, at night earns all four parts; the Sun there earns none.
    expect([t.Moon.harsha, t.Moon.harshaGrade, t.Sun.harsha, t.Sun.harshaGrade]).toEqual([20, "Excess", 0, "Nil"]);
    for (const r of Object.values(t)) expect(r.dwadasa).toBeGreaterThanOrEqual(0);
    // The Moon is in her own sign in the rasi and, at 3°59′ Cancer, in Leo's navamsa... every chart counted is own, friendly or exalted for her unless Mercury, Venus or Saturn rules it.
    expect(t.Moon.dwadasa).toBe([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((n) => { const sign = E.signIn(chart, "Moon", n); return sign === 1 || (sign !== 7 && ["Sun", "Moon", "Mars", "Jupiter"].includes(E.signLord(sign))); }).length);
  });
});

describe("dasas", () => {
  // Hand-worked values below use years of 365.24219 days and name the Kalachakra method they belong to; the shipped defaults are checked against the program's output further down.
  const o: E.DasaOptions = { ...E.DEFAULT_DASA_OPTIONS, year: "meanTropical", kalachakraMethod: "cycle" };
  it("reproduces India's Vimsottari sequence", () => {
    const md = E.dasaSystem("vimsottari").periods(chart, o);
    expect(md.slice(0, 7).map((p) => p.lord)).toEqual(["Saturn", "Mercury", "Ketu", "Venus", "Sun", "Moon", "Mars"]);
    expect(ymd(md[1].start).slice(0, 2)).toEqual([1965, 9]);
    expect(ymd(md[4].start).slice(0, 2)).toEqual([2009, 9]);
    expect(ymd(md[6].start).slice(0, 2)).toEqual([2025, 9]);
  });
  it("splits sub-periods contiguously and in proportion", () => {
    for (const s of E.DASA_SYSTEMS) {
      const md = s.periods(chart, o);
      expect(md.length).toBeGreaterThan(3);
      for (let i = 1; i < md.length; i++) expect(md[i].start).toBeCloseTo(md[i - 1].end, 6);
      const ad = s.sub(chart, md[1], o);
      expect(ad[0].start).toBeCloseTo(md[1].start, 9);
      expect(ad[ad.length - 1].end).toBeCloseTo(md[1].end, 9);
    }
    const venus = E.dasaSystem("vimsottari").periods(chart, o).find((p) => p.lord === "Venus")!;
    const ad = E.dasaSystem("vimsottari").sub(chart, venus, o);
    expect(ad.map((p) => p.lord)).toEqual(["Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury", "Ketu"]);
    expect((ad[0].end - ad[0].start) / (venus.end - venus.start)).toBeCloseTo(20 / 120, 9);
  });
  it("runs K.N. Rao's chara dasa backward from Taurus for India", () => {
    const md = E.dasaSystem("chara").periods(chart, o);
    expect(md.slice(0, 4).map((p) => p.lord)).toEqual(["Ta", "Ar", "Pi", "Aq"]);
    expect(Math.round((md[0].end - md[0].start) / 365.24)).toBe(2);
    expect(Math.round((md[2].end - md[2].start) / 365.24)).toBe(5);
  });
  const years = (p: E.Period) => (p.end - p.start) / 365.24219;
  const firstCycle = (id: string, count: number, opts: E.DasaOptions = o) => E.dasaSystem(id).periods(chart, opts).slice(0, count);
  it("compares signs by occupants, then the aspects of Mercury, Jupiter and the lord", () => {
    // Taurus (Rahu) against Scorpio (Ketu): one graha each; Taurus has Mercury, Jupiter and Venus joined to it by rasi drishti, Scorpio only Mercury and Ketu.
    expect(E.jaiminiAspectStrength(chart, 1)).toBe(3);
    expect(E.jaiminiAspectStrength(chart, 7)).toBe(2);
    expect(E.strongerSign(chart, 1, 7)).toBe(1);
    expect(E.strongerSign(chart, 7, 1)).toBe(1);
    // Saturn (in Cancer with four others) outweighs Rahu for Aquarius; Ketu in Scorpio itself yields to Mars.
    expect(E.dasaLord(chart, 10)).toBe("Saturn");
    expect(E.dasaLord(chart, 7)).toBe("Mars");
    expect(E.lordYears(chart, 10, "Saturn")).toBe(7);
    expect(E.sortStrongestFirst([0, 3, 6, 9], (a, b) => E.kendraStronger(chart, a, b)).slice(0, 2)).toEqual([3, 6]);
  });
  it("runs Narayana dasa from Taurus by fixed-sign jumps, backward", () => {
    const md = firstCycle("narayana", 12);
    expect(md.map((p) => p.lord)).toEqual(["Ta", "Sg", "Cn", "Aq", "Vi", "Ar", "Sc", "Ge", "Cp", "Le", "Pi", "Li"]);
    expect(md.map((p) => Math.round(years(p)))).toEqual([2, 10, 12, 7, 2, 2, 7, 1, 6, 1, 5, 9]);
    // Sama Narayana gives every sign ten years and has no second cycle.
    expect(E.dasaSystem("narayana").periods(chart, { ...o, narayanaKind: "sama" }).map((p) => Math.round(years(p)))).toEqual(Array(12).fill(10));
    // The second cycle of the normal form gives the balance of twelve years; Cancer's twelve leave nothing.
    const second = E.dasaSystem("narayana").periods(chart, o).slice(12, 15);
    expect(second.map((p) => [p.lord, Math.round(years(p))])).toEqual([["Ta", 10], ["Sg", 2], ["Aq", 5]]);
  });
  it("groups Parasara's drigdasa by rasi drishti from the 9th, 10th and 11th", () => {
    const md = firstCycle("drig", 12);
    expect(md.map((p) => p.lord)).toEqual(["Cp", "Sc", "Le", "Ta", "Aq", "Ar", "Cn", "Li", "Pi", "Sg", "Vi", "Ge"]);
    expect(md.map((p) => Math.round(years(p)))).toEqual([7, 8, 8, 8, 8, 7, 7, 7, 9, 9, 9, 9]);
  });
  it("orders Moola dasa from the strongest of lagna, Moon and Sun and deducts the distance to moolatrikona", () => {
    const md = firstCycle("moola", 9);
    expect(md.map((p) => p.lord)).toEqual(["Moon", "Sun", "Venus", "Saturn", "Mercury", "Jupiter", "Mars", "Rahu", "Ketu"]);
    expect(md.map((p) => Math.round(years(p)))).toEqual([10, 5, 17, 12, 15, 14, 3, 9, 5]);
    const whole = E.dasaSystem("moola").periods(chart, o);
    expect((whole[whole.length - 1].end - whole[0].start) / 365.24219).toBeCloseTo(120, 6);
  });
  it("shares Naisargika sub-periods by house from the dasa lord", () => {
    const md = firstCycle("naisargika", 8);
    expect(md.map((p) => [p.lord, Math.round(years(p))])).toEqual([["Moon", 1], ["Mars", 2], ["Mercury", 9], ["Venus", 20], ["Jupiter", 18], ["Sun", 20], ["Saturn", 50], ["Lagna", 12]]);
    // From Venus in Cancer: four companions take half a share each, Jupiter in the 4th a quarter, Mars in the 12th a full share; Venus itself none.
    const ad = E.dasaSystem("naisargika").sub(chart, md[3], o);
    expect(ad.map((p) => p.lord)).toEqual(["Moon", "Sun", "Saturn", "Mercury", "Jupiter", "Mars"]);
    expect((ad[0].end - ad[0].start) / (md[3].end - md[3].start)).toBeCloseTo(0.5 / 3.25, 9);
    expect((ad[5].end - ad[5].start) / (md[3].end - md[3].start)).toBeCloseTo(1 / 3.25, 9);
  });
  it("starts the yoga, tithi and time-of-day dasas by their own rules", () => {
    // Sun plus Moon falls in the 16th yoga, whose lord (Vishkambha being Saturn's) is Mars.
    expect(E.dasaSystem("yogaVimsottari").periods(chart, o)[0].lord).toBe("Mars");
    // Tithi Ashtottari sub-periods begin with the lord after the dasa lord.
    const ta = E.dasaSystem("tithiAshtottari");
    const tmd = ta.periods(chart, o);
    expect(ta.sub(chart, tmd[1], o)[0].lord).toBe(tmd[2].lord);
    expect(ta.sub(chart, tmd[1], o)[7].lord).toBe(tmd[1].lord);
    // A birth at midnight is a night birth: Chakra dasa starts from the lagna, ten years a sign.
    const ch = firstCycle("chakra", 2);
    expect(ch.map((p) => [p.lord, Math.round(years(p))])).toEqual([["Ta", 10], ["Ge", 10]]);
    // Kaala dasa: the two cycles together make 120 years, and the k-th planet rules k units.
    const k = E.dasaSystem("kaala").periods(chart, o).slice(0, 18);
    expect(k.reduce((t, p) => t + years(p), 0)).toBeCloseTo(120, 6);
    expect(years(k[1]) / years(k[0])).toBeCloseTo(2, 9);
    // Saptarshi nakshatra dasa goes backward through the stars from the lagna's star, ten years each.
    const sap = firstCycle("saptarshi", 3);
    const star = chart.bodies.Lagna.nakshatra;
    expect(sap.map((p) => p.lord)).toEqual([0, 1, 2].map((i) => E.NAKSHATRAS[(star - i + 27) % 27]));
  });
  it("runs Kalachakra dasa through the cycle of the Moon's star quarter", () => {
    // Pushya's first quarter: Scorpio to Pisces, deha Scorpio, jeeva Pisces, 100 years.
    expect(E.kalachakraSummary(chart, o)).toEqual({ savya: true, deha: 7, jeeva: 11, paramayush: 100 });
    const kc = E.dasaSystem("kalachakra");
    const md = kc.periods(chart, o);
    expect(md.slice(0, 10).map((p) => p.lord)).toEqual(["Sc", "Li", "Vi", "Cn", "Le", "Ge", "Ta", "Ar", "Pi", "Sc"]);
    expect(md.slice(1, 9).map((p) => Math.round(years(p)))).toEqual([16, 9, 21, 5, 9, 16, 7, 10]);
    // The Moon has covered 19.5% of the quarter, so that much of Scorpio's seven years lies before birth.
    expect((chart.jd - md[0].start) / 365.24219).toBeCloseTo(0.1952 * 7, 1);
    // Libra stands for the 38th navamsa of the zodiac, whose cycle runs Virgo, Libra, Scorpio, Pisces, ...
    expect(kc.sub(chart, md[1], o).map((p) => p.lord)).toEqual(["Vi", "Li", "Sc", "Pi", "Aq", "Cp", "Sg", "Sc", "Li"]);
    // Navamsa progression: the navamsas from the Moon's own onward, with the cycle of each as sub-periods.
    const prog = { ...o, kalachakraMethod: "progression" as const };
    const pm = kc.periods(chart, prog);
    expect(pm.slice(0, 9).map((p) => p.lord)).toEqual(["Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi", "Sc"]);
    expect(kc.sub(chart, pm[1], prog).map((p) => p.lord)).toEqual(["Aq", "Cp", "Sg", "Ar", "Ta", "Ge", "Cn", "Le", "Vi"]);
    // An apasavya quarter (Rohini's first, 40° to 43°20′): Sagittarius to Cancer, 86 years; a period there divides by its mirror quarter read backward.
    const rohini = { ...chart, bodies: { ...chart.bodies, Moon: { ...chart.bodies.Moon, lon: 41 } } };
    expect(E.kalachakraSummary(rohini, o)).toEqual({ savya: false, deha: 3, jeeva: 8, paramayush: 86 });
    const rm = kc.periods(rohini, o);
    expect(rm.slice(0, 9).map((p) => p.lord)).toEqual(["Sg", "Cp", "Aq", "Pi", "Ar", "Ta", "Ge", "Le", "Cn"]);
    expect(kc.sub(rohini, rm[1], o).map((p) => p.lord)).toHaveLength(9);
  });
  it("runs Parasara's Tara dasa in the Vimsottari order from the strongest planet in a quadrant", () => {
    // Quadrants from Taurus: Taurus holds Rahu, Scorpio holds Ketu, Leo and Aquarius are empty. Taurus is the stronger (Mercury, Jupiter and its lord aspect it), so Rahu begins.
    const opts = { ...o, taraParasara: true };
    const ta = E.dasaSystem("tara");
    const md = ta.periods(chart, opts);
    expect(md.slice(0, 9).map((p) => p.lord)).toEqual(["Rahu", "Jupiter", "Saturn", "Mercury", "Ketu", "Venus", "Sun", "Moon", "Mars"]);
    expect(md.slice(1, 9).map((p) => Math.round(years(p)))).toEqual([16, 19, 17, 7, 20, 6, 10, 7]);
    // The balance is that of the Moon's star (Pushya), whatever planet begins.
    const moon = chart.bodies.Moon;
    expect((chart.jd - md[0].start) / 365.24219).toBeCloseTo(((moon.lon - moon.nakshatra * E.NAK_SPAN) / E.NAK_SPAN) * 18, 6);
    expect(ta.sub(chart, md[1], opts).map((p) => p.lord)).toEqual(["Jupiter", "Saturn", "Mercury", "Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu"]);
    // No planet in a quadrant: plain Vimsottari from the lord of the Moon's star.
    const move = (id: string, sign: number) => ({ ...chart.bodies[id], sign, lon: sign * 30 + chart.bodies[id].deg });
    const bare: E.Chart = { ...chart, bodies: { ...chart.bodies, Lagna: move("Lagna", 2), Mars: move("Mars", 3) } };
    expect(E.GRAHAS.some((g) => [2, 5, 8, 11].includes(bare.bodies[g].sign))).toBe(false);
    expect(ta.periods(bare, opts).slice(0, 3).map((p) => p.lord)).toEqual(["Saturn", "Mercury", "Ketu"]);
  });
  it("runs Rangacharya's chara dasa by the gender of the native", () => {
    const cr = E.dasaSystem("charaRangacharya");
    const list = (c: E.Chart) => cr.periods(c, o).slice(0, 12).map((p) => [p.lord, Math.round(years(p))]);
    // Taurus lagna (even, fixed): backward by the fixed-sign order. Years run between the sign and its lord by the parity of the lord's sign, both ends counted.
    expect(list(chart)).toEqual([["Ta", 3], ["Sg", 3], ["Cn", 12], ["Aq", 6], ["Vi", 11], ["Ar", 11], ["Sc", 6], ["Ge", 2], ["Cp", 7], ["Le", 12], ["Pi", 6], ["Li", 10]]);
    // The second cycle gives the balance of twelve years; signs with twelve years drop out.
    expect(cr.periods(chart, o).slice(12, 15).map((p) => [p.lord, Math.round(years(p))])).toEqual([["Ta", 9], ["Sg", 9], ["Aq", 6]]);
    expect(cr.sub(chart, cr.periods(chart, o)[0], o).map((p) => p.lord)).toEqual(["Ta", "Sg", "Cn", "Aq", "Vi", "Ar", "Sc", "Ge", "Cp", "Le", "Pi", "Li"]);
    // For a woman the dasa starts three signs back from an even lagna, and the years follow the dasa sign's parity, with ten years for a lord in the 7th.
    const woman: E.Chart = { ...chart, birth: { ...chart.birth, gender: "female" } };
    expect(list(woman)).toEqual([["Aq", 7], ["Vi", 10], ["Ar", 10], ["Sc", 7], ["Ge", 11], ["Cp", 10], ["Le", 1], ["Pi", 7], ["Li", 3], ["Ta", 2], ["Sg", 2], ["Cn", 12]]);
  });
  it("runs the other Kalachakra methods", () => {
    const kc = E.dasaSystem("kalachakra");
    const run = (m: E.KalachakraMethod, c = chart) => { const opts = { ...o, kalachakraMethod: m }; const md = kc.periods(c, opts); return { opts, md, lords: md.slice(0, 9).map((p) => p.lord), before: (c.jd - md[0].start) / 365.24219 }; };
    const covered = (chart.bodies.Moon.lon * 0.3) % 1;
    // Whole-cycle fraction: 19.5% of the 100 years are over, which is all of Scorpio (7) and 12.5 years of Libra; the periods run on into the next quarter's cycle.
    const santhanam = run("santhanam");
    expect(santhanam.lords).toEqual(["Li", "Vi", "Cn", "Le", "Ge", "Ta", "Ar", "Pi", "Aq"]);
    expect(santhanam.before).toBeCloseTo(covered * 100 - 7, 6);
    // Sub-periods stay inside the period's own cycle, from its own sign.
    expect(kc.sub(chart, santhanam.md[0], santhanam.opts).map((p) => p.lord)).toEqual(["Li", "Vi", "Cn", "Le", "Ge", "Ta", "Ar", "Pi", "Sc"]);
    const raman = run("raman");
    expect(raman.lords).toEqual(["Sc", "Li", "Vi", "Cn", "Le", "Ge", "Ta", "Ar", "Pi"]);
    expect(raman.before).toBeCloseTo(covered * 7, 6);
    expect(kc.sub(chart, raman.md[1], raman.opts).map((p) => p.lord)).toEqual(["Li", "Vi", "Cn", "Le", "Ge", "Ta", "Ar", "Pi", "Sc"]);
    // Continuous sub-periods run straight on through the table.
    const continuous = run("continuous");
    expect(continuous.lords).toEqual(santhanam.lords);
    expect(kc.sub(chart, continuous.md[0], continuous.opts).map((p) => p.lord)).toEqual(["Li", "Vi", "Cn", "Le", "Ge", "Ta", "Ar", "Pi", "Aq"]);
    const continuousSubs = run("continuousSubs");
    expect(continuousSubs.lords).toEqual(raman.lords);
    expect(kc.sub(chart, continuousSubs.md[1], continuousSubs.opts).map((p) => p.lord)).toEqual(["Li", "Vi", "Cn", "Le", "Ge", "Ta", "Ar", "Pi", "Aq"]);
    // S.M. Singh: the whole-cycle fraction, but the periods turn round inside the cycle, and sub-periods follow the navamsa.
    const singh = run("singh");
    expect(singh.lords).toEqual(["Li", "Vi", "Cn", "Le", "Ge", "Ta", "Ar", "Pi", "Sc"]);
    expect(singh.before).toBeCloseTo(covered * 100 - 7, 6);
    expect(kc.sub(chart, singh.md[0], singh.opts).map((p) => p.lord)).toEqual(["Vi", "Li", "Sc", "Pi", "Aq", "Cp", "Sg", "Sc", "Li"]);
    // An apasavya quarter (Rohini's first: Sg 10, Cp 4, Aq 4, Pi 10, Ar 7, Ta 16, Ge 9, Le 5, Cn 21 = 86 years). 30% of it is 25.8 years: Sg, Cp, Aq and 7.8 years of Pisces; the periods run on into the next quarter's cycle.
    const at = (lon: number) => ({ ...chart, bodies: { ...chart.bodies, Moon: { ...chart.bodies.Moon, lon } } });
    const apasavya = run("santhanam", at(41));
    expect(apasavya.lords).toEqual(["Pi", "Ar", "Ta", "Ge", "Le", "Cn", "Vi", "Li", "Sc"]);
    expect(apasavya.before).toBeCloseTo(7.8, 6);
    // S.M. Singh's method uses the cycle's own 86 years: 25.8 years is Sg, Cp, Aq and 7.8 years of Pisces.
    const singhApasavya = run("singh", at(41));
    expect(singhApasavya.lords).toEqual(["Pi", "Ar", "Ta", "Ge", "Le", "Cn", "Sg", "Cp", "Aq"]);
    expect(singhApasavya.before).toBeCloseTo(7.8, 6);
    // Late in the same quarter (90% covered, 77.4 years): 12.4 years into Cancer, the last sign, and then the whole of the next cycle but its last sign.
    const late = run("santhanam", at(43));
    expect(late.lords).toEqual(["Cn", "Vi", "Li", "Sc", "Pi", "Aq", "Cp", "Sg", "Sc"]);
    expect(late.before).toBeCloseTo(12.4, 6);
    expect(E.kalachakraSummary(at(43), late.opts).paramayush).toBe(88);
  });
  it("groups the stars of Shashtihayani and Ashtottari with Abhijit counted", () => {
    const first = (id: string, lon: number) => {
      const c = { ...chart, bodies: { ...chart.bodies, Moon: { ...chart.bodies.Moon, lon } } };
      return E.dasaSystem(id).periods(c, o)[0];
    };
    // 278 degrees is in Abhijit: Saturn's group in both dasas.
    expect(first("shashtihayani", 278).lord).toBe("Saturn");
    expect(first("ashtottari", 278).lord).toBe("Saturn");
    // 270 degrees (Uttarashadha) belongs to Venus in Shashtihayani; 50 degrees (Rohini) to the Sun.
    expect(first("shashtihayani", 270).lord).toBe("Venus");
    expect(first("shashtihayani", 50).lord).toBe("Sun");
  });
  it("measures true solar years by the Sun", () => {
    const jd = E.addYears(chart, 30, { ...o, year: "trueSidereal" });
    expect(Math.abs(E.diff180(E.grahaLongitude("Sun", jd, classic), chart.bodies.Sun.lon))).toBeLessThan(0.01);
  });
  it("finds the running periods", () => {
    const run = E.runningPeriods(chart, E.dasaSystem("vimsottari"), o, E.julianDay(2026, 11, 21, 0), 3);
    expect(run.map((p) => p.lord).slice(0, 1)).toEqual(["Mars"]);
    expect(run).toHaveLength(3);
  });
});

describe("almanac", () => {
  const delhi = { lat: 28.6139, lon: 77.209 };
  it("computes a day's panchanga with consistent end times", () => {
    const p = E.dayPanchanga(2026, 11, 21, delhi, 5.5, E.DEFAULT_OPTIONS);
    expect(p.weekday).toBe(6);
    expect(p.sunrise! < p.sunset!).toBe(true);
    expect(p.tithis[0].end!).toBeGreaterThan(p.sunrise!);
    expect(p.horas).toHaveLength(24);
    expect(p.horas[0].lord).toBe("Saturn");
    expect(p.rahuKala![1] - p.rahuKala![0]).toBeCloseTo((p.sunset! - p.sunrise!) / 8, 9);
  });
  it("finds ingresses, lunations and eclipses", () => {
    const start = E.julianDay(2026, 1, 1, 0);
    const jd = E.nextIngress("Sun", start, 1, classic, delhi)!;
    expect(ymd(jd)).toEqual([2026, 1, 14]); // Makara sankranti
    const full = E.nextLunation(180, start, 1, classic)!;
    expect(ymd(full)).toEqual([2026, 1, 3]);
    const ecl = E.eclipsesAround(start, delhi);
    expect(ecl.lunar[1].peak).toBeGreaterThan(start);
    expect(ecl.lunar[0].peak).toBeLessThan(start);
    expect(ymd(ecl.solarGlobal[1].peak)).toEqual([2026, 2, 17]);
    // The event before the reference date must really precede it, however rare eclipses are at the place.
    const late = E.julianDay(2026, 11, 22, 0);
    const kathmandu = E.eclipsesAround(late, { lat: 27.7017, lon: 85.3206 });
    expect(kathmandu.solarLocal[0] === null || kathmandu.solarLocal[0].peak < late).toBe(true);
    expect(kathmandu.solarLocal[1]!.peak).toBeGreaterThan(late);
    for (const e of kathmandu.lunar) expect(e.end! - e.start!).toBeGreaterThan(0.01);
  });
  it("divides the zodiac into 249 KP subs and nests sub lords", () => {
    const t = E.kpTable();
    expect(t).toHaveLength(249);
    expect(t[0].starLord).toBe("Ketu");
    expect(t[248].end).toBeCloseTo(360, 9);
    expect(E.kpLords(0.1).slice(0, 2)).toEqual(["Ketu", "Ketu"]);
    expect(E.kpLords(13.4)[0]).toBe("Venus");
  });
  it("builds a transit table against the natal chart", () => {
    const rows = E.transitTable(chart, E.julianDay(2026, 11, 21, 0), delhi);
    expect(rows).toHaveLength(9);
    for (const r of rows) expect(r.houseFromMoon).toBeGreaterThanOrEqual(1);
  });
});

describe("annual charts and matching", () => {
  it("returns the Sun to its natal longitude in Tajaka charts", () => {
    const t = E.tajaka(chart, 79);
    expect(Math.abs(E.diff180(t.chart.bodies.Sun.lon, chart.bodies.Sun.lon))).toBeLessThan(0.001);
    expect(ymd(t.jd).slice(0, 2)).toEqual([2026, 8]);
    expect(t.muntha).toBe((1 + 79) % 12);
    const pd = E.patyayiniDasa(t);
    expect(pd).toHaveLength(8);
    expect(pd[7].end).toBeCloseTo(t.end, 6);
    // Mudda dasa: one Vimsottari cycle compressed into a year of the Sun, begun before the return by the part of the seed star already covered.
    const md = E.muddaDasa(t);
    expect(md).toHaveLength(9);
    expect(md[0].start).toBeLessThanOrEqual(t.jd);
    expect(md[0].end).toBeGreaterThan(t.jd);
    const sunAt = (jd: number) => E.grahaLongitude("Sun", jd, chart.opts);
    expect(Math.abs(E.diff180(sunAt(md[8].end), sunAt(md[0].start)))).toBeLessThan(1e-4);
  });
  it("returns the tithi angle in Tithi Pravesha charts", () => {
    const tp = E.pravesha(chart, 79, "tithi")!;
    const natal = E.norm360(chart.bodies.Moon.lon - chart.bodies.Sun.lon);
    expect(Math.abs(E.diff180(E.norm360(tp.chart.bodies.Moon.lon - tp.chart.bodies.Sun.lon), natal))).toBeLessThan(0.01);
    expect(tp.chart.bodies.Sun.sign).toBe(chart.bodies.Sun.sign);
  });
  it("scores ashtakoota out of 36", () => {
    const same = E.ashtakoota(40, 40);
    expect(same.kootas).toHaveLength(8);
    expect(same.kootas.find((k) => k.name === "Nadi")!.score).toBe(0);
    expect(same.total).toBeLessThanOrEqual(36);
    expect(E.ashtakoota(5, 100).total).toBeGreaterThanOrEqual(0);
  });
  it("finds the yogas of the India chart by the reference program's rules", () => {
    const y = E.findYogas(chart);
    const of = (category: string) => y.filter((x) => x.category === category).map((x) => x.name);
    for (const x of y) expect(x.definition.length).toBeGreaterThan(10);
    // Taurus lagna; Sun, Moon, Mercury, Venus, Saturn in Cancer (3rd), Mars in Gemini, Jupiter in Libra, Rahu in the lagna, Ketu in the 7th.
    expect(of("Pancha maha purusha")).toEqual([]);
    expect(of("Solar")).toEqual(["Vasi yoga", "Nipuna (Budha-Aditya) yoga"]); // Mars in the 12th from the Sun
    expect(of("Lunar")).toEqual(["Anapha yoga", "Gaja-Kesari yoga"]); // Jupiter in the 4th from the Moon
    expect(of("Naabhasa")).toEqual(["Soola yoga"]); // three signs occupied
    // Pushkala: the lagna lord with the Moon, who is in her own sign and aspects the lagna, which Rahu occupies. Tapaswi: Venus and Saturn together, Ketu aspecting by rasi drishti.
    // Brahma: Jupiter in the 4th from Saturn (9th lord), Venus in the 10th from Jupiter (11th lord), Mercury with Venus (lagna lord). Chandika: fixed lagna, Venus (6th lord) aspecting it, and Saturn, who rules the navamsas of both Venus and himself, with the Sun.
    expect(of("Other")).toEqual(["Pushkala yoga", "Tapaswi yoga", "Brahma yoga", "Chandika yoga", "Vasumati yoga"]);
    // Saturn owns the 9th and the 10th; the lords of the 1st, 4th, 5th, 9th and 10th are together, each pair once.
    expect(of("Raja").slice(0, 7)).toEqual(["Yogakaraka", "Raja (Lakshmi) yoga", "Raja yoga", "Raja yoga", "Raja yoga", "Raja yoga", "Raja yoga"]);
    expect(of("Raja").filter((name) => name === "Maha Yogada")).toHaveLength(7); // all but Mars and Ketu are tied to Taurus (lagna and Ghati Lagna) and Aquarius (Hora Lagna)
    expect(y.filter((x) => x.name === "Viparita raja yoga").map((x) => x.formedBy)).toEqual(["Jupiter (lord of the 8th) in the 6th"]);
    // The Amatyakaraka Jupiter (in Libra) has no link with the 10th lord Saturn, but its dispositor Venus is with Saturn; Jupiter is in a quadrant from the Atmakaraka Sun.
    expect(y.filter((x) => x.category === "Raja sambandha").map((x) => x.formedBy)).toEqual(["Venus, Saturn (lord of the 10th)", "Jupiter, Sun"]);
    expect([...of("Dhana"), ...of("Daridra"), ...of("Parivraja")]).toEqual([]); // five planets with the 10th lord, but not in a quadrant or trine
  });
  it("applies the lagna-specific dhana yogas and the naabhasa shapes", () => {
    const place = (signs: Record<string, number>): E.Chart => ({ ...chart, bodies: { ...chart.bodies, ...Object.fromEntries(Object.entries(signs).map(([id, sign]) => [id, { ...chart.bodies[id], sign, lon: sign * 30 + chart.bodies[id].deg }])) } });
    // Leo lagna: Jupiter in the 5th and Mercury in the 11th; the Sun in the lagna with Mars and aspected by Jupiter (Sagittarius, a dual sign, has no rasi drishti on Leo, so only the first form holds).
    const leo = E.findYogas(place({ Lagna: 4, Jupiter: 8, Mercury: 2, Sun: 4, Mars: 4 })).filter((x) => x.category === "Dhana");
    expect(leo.map((x) => x.formedBy)).toEqual(["Jupiter, Mercury"]);
    // All seven planets in the four quadrants from an Aries lagna: Kamala, and with them in movable signs Rajju; benefics hold three of the quadrants with no more malefics than benefics there: Maala.
    const kamala = E.findYogas(place({ Lagna: 0, Sun: 0, Moon: 3, Mars: 6, Mercury: 9, Jupiter: 0, Venus: 3, Saturn: 6 })).filter((x) => x.category === "Naabhasa").map((x) => x.name);
    expect(kamala).toEqual(["Rajju yoga", "Maala yoga", "Kamala yoga", "Kedara yoga"]);
    // Seven planets in the seven signs from the lagna: Nauka, and Veena by count.
    const nauka = E.findYogas(place({ Lagna: 2, Sun: 2, Moon: 3, Mars: 4, Mercury: 5, Jupiter: 6, Venus: 7, Saturn: 8 })).filter((x) => x.category === "Naabhasa").map((x) => x.name);
    expect(nauka).toEqual(["Nauka yoga", "Veena yoga"]);
    // Jupiter in Cancer in a quadrant: Hamsa.
    expect(E.findYogas(place({ Lagna: 0, Jupiter: 3 })).some((x) => x.name === "Hamsa yoga")).toBe(true);
  });
});
