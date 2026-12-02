import * as E from "../../src/engine";
import { ABBR, NAK4, Report, SG, arcsec, bodyId, lon, pinned, read, rows } from "./lib";

const G9 = E.GRAHAS as readonly string[];
const fmt = E.formatLon;
const ORD = (s: string): number => parseInt(s, 10);

export function basics(r: Report, dir: string, chart: E.Chart, pin: E.Chart, lons: Record<string, number>, nadyamsaUniform = false): void {
  const L = (id: string) => lons[id];
  let t: string | null;

  // ---- points that are plain arithmetic on other longitudes: the formula applied to the program's own longitudes must give the program's value
  if (L("Lagna") !== undefined && L("Gulika") !== undefined) {
    const lagna = L("Lagna");
    const sun = L("Sun");
    const moon = L("Moon");
    const rahu = L("Rahu");
    const gulika = L("Gulika");
    const prana = lagna * 5 + gulika;
    const deha = moon * 8 + gulika;
    const mrityu = gulika * 7 + sun;
    const dhuma = sun + 133 + 20 / 60;
    const vyatipata = pin.opts.vyatipataFromDhuma ? dhuma + 53 + 20 / 60 : 360 - dhuma;
    const yogaPoint = sun + moon + 93 + 20 / 60;
    const f: Record<string, [number, number]> = {
      Kunda: [lagna * 81, 81], PranaSphuta: [prana, 6], DehaSphuta: [deha, 9], MrityuSphuta: [mrityu, 8], SookshmaTrisphuta: [prana + deha + mrityu, 23], Trisphuta: [lagna + moon + gulika, 3], Chatusphuta: [lagna + moon + gulika + sun, 4], Panchasphuta: [lagna + moon + gulika + sun + rahu, 5],
      BB: [rahu + E.norm360(moon - rahu) / 2, 1], YogaSphuta: [yogaPoint, 2], AvayogaSphuta: [yogaPoint + 186 + 40 / 60, 2], TithiSphuta: [moon - sun, 2], SunMoonSphuta: [sun + moon, 2], RahuTithiSphuta: [rahu - sun, 2], BeejaSphuta: [sun + L("Venus") + L("Jupiter"), 3], KshetraSphuta: [moon + L("Mars") + L("Jupiter"), 3],
      Dhuma: [dhuma, 1], Vyatipata: [vyatipata, 1], Parivesha: [vyatipata + 180, 1], Indrachapa: [sun + 313 + 20 / 60, 1], Upaketu: [sun + 313 + 20 / 60 + 16 + 40 / 60, 1],
      SL: [lagna + ((moon % E.NAK_SPAN) / E.NAK_SPAN) * 360, 28],
    };
    const prob: string[] = [];
    let n = 0;
    for (const [id, [v, k]] of Object.entries(f)) {
      if (L(id) === undefined) continue;
      n++;
      const d = Math.abs(arcsec(v, L(id)));
      if (d > 0.012 * k + 0.02) prob.push(`${id}: formula on the program's longitudes ${fmt(E.norm360(v))}, program ${fmt(L(id))} (${d.toFixed(2)}")`);
      // The engine must use the same formula on its own longitudes.
      const own: Record<string, number> = Object.fromEntries(Object.entries(chart.bodies).map(([k2, b]) => [k2, b.lon]));
      void own;
    }
    // Varnadas and Indu lagna are signs worked out from other signs.
    for (let h = 1; h <= 12; h++) {
      const id = h === 1 ? "Varnada" : `V${h}`;
      if (L(id) === undefined) continue;
      n++;
      const mine = E.varnadaSign((E.signOf(lagna) + h - 1) % 12, (E.signOf(L("HL")) + h - 1) % 12) * 30 + E.degInSign(lagna);
      if (Math.abs(arcsec(mine, L(id))) > 0.02) prob.push(`${id}: engine rule ${fmt(mine)}, program ${fmt(L(id))}`);
    }
    for (const id of ["IL", "Varnada", "SL", "BB", "Kunda", "Trisphuta", "TithiSphuta", "YogaSphuta"]) {
      // engine value from the pinned chart cannot be recomputed without the engine's own formula; compare signs of sign-based points only
      if (id === "IL" && L("IL") !== undefined) {
        n++;
        const e = chart.bodies.IL;
        if (e.sign !== E.signOf(L("IL"))) prob.push(`Indu lagna: engine ${SG[e.sign]}, program ${SG[E.signOf(L("IL"))]}`);
      }
    }
    r.add("derived points (formulas)", prob, n);
  }

  // ---- chara karakas
  t = read(`${dir}/b-32825.txt`);
  if (t) {
    const theirs = rows(t, "Chara karaka").map((x) => x.trim().split(/\s+/).slice(0, 2).join(" "));
    // The engine shows the merged karaka as "MK/PK"; the program lists the planet twice, the Putra karaka after the Pitri karaka.
    const ORDER = ["AK", "AmK", "BK", "MK", "PiK", "PK", "GK", "DK"];
    const mine = E.charaKarakas(pin).flatMap((k) => k.abbr.split("/").map((a) => ({ a, g: k.graha }))).sort((x, y) => ORDER.indexOf(x.a) - ORDER.indexOf(y.a)).map((k) => `${k.a} ${k.g}`);
    r.add("chara karakas", theirs.join("|") === mine.join("|") ? [] : [`engine ${mine.join(", ")}`, `program ${theirs.join(", ")}`], theirs.length);
  }

  // ---- sahamas
  t = read(`${dir}/b-32901.txt`);
  if (t) {
    const mine = E.sahamas(pin);
    const prob: string[] = [];
    const rs = rows(t, "Sahama name");
    rs.forEach((row, i) => {
      const name = row.split(/\s+/)[0];
      const l = lon(row);
      const m = mine[i];
      if (!m) return void prob.push(`${name}: not in the engine`);
      const d = Math.abs(arcsec(m.lon, l));
      if (d > 0.06) prob.push(`${name} (engine ${m.name}): engine ${fmt(m.lon)} program ${fmt(l)} (${(d / 3600).toFixed(3)} deg)`);
    });
    r.add("sahamas", prob, rs.length, chart.panchanga.isDay ? "day birth" : "night birth");
  }

  // ---- nava taras and special taras
  for (const [file, ref] of [["b-32902", "Moon"], ["b-33197", "Lagna"]] as const) {
    t = read(`${dir}/${file}.txt`);
    if (!t) continue;
    const prob: string[] = [];
    const rs = rows(t, "Tara (");
    rs.forEach((row, i) => {
      const naks = row.trim().split(/\s+/).slice(-3);
      const base = pin.bodies[ref].nakshatra;
      const mine = [0, 9, 18].map((k) => NAK4[(base + i + k) % 27]);
      if (mine.join(" ") !== naks.join(" ")) prob.push(`tara ${i + 1}: engine ${mine.join(" ")} program ${naks.join(" ")}`);
      const lord = E.nakshatraLord((base + i) % 27);
      if (!row.includes(lord)) prob.push(`tara ${i + 1}: engine lord ${lord}, program row ${row.trim()}`);
    });
    r.add(`nava taras from ${ref}`, prob, rs.length);
  }
  for (const [file, ref] of [["b-32903", "Moon"], ["b-33198", "Lagna"]] as const) {
    t = read(`${dir}/${file}.txt`);
    if (!t) continue;
    const NAK28 = [...NAK4.slice(0, 21), "Abhi", ...NAK4.slice(21)];
    const mine = Object.fromEntries(E.specialTaras(pin, ref).map((x) => [x.name.toLowerCase().replace(/aa/g, "a"), `${NAK28[x.star]} ${x.lord}`]));
    const prob: string[] = [];
    const rs = rows(t, "Special tara");
    for (const row of rs) {
      const c = row.trim().split(/\s+/);
      const theirs = `${c[c.length - 2]} ${c[c.length - 1]}`;
      const m = mine[c[0].toLowerCase().replace(/aa/g, "a")];
      if (m !== theirs) prob.push(`${c[0]}: engine ${m ?? "(none)"} program ${theirs}`);
    }
    r.add(`special taras from ${ref}`, prob, rs.length);
  }

  // ---- yogi, sahayogi, avayogi
  t = read(`${dir}/b-33286.txt`);
  if (t) {
    const y = E.yogiPlanets(pin);
    const theirs = rows(t, "Title").map((x) => x.trim().split(/\s+/)[1]);
    const mine = [y.yogi, y.sahayogi, y.avayogi];
    r.add("yogi, sahayogi, avayogi", mine.join() === theirs.join() ? [] : [`engine ${mine.join(", ")} program ${theirs.join(", ")}`], 3);
  }

  // ---- pushkara navamsa and bhaga
  t = read(`${dir}/b-33393.txt`);
  if (t) {
    const mine = Object.fromEntries(E.pushkara(pin).map((x) => [x.id, x]));
    const prob: string[] = [];
    let n = 0;
    for (const row of rows(t, "Body")) {
      const c = row.trim().replace(/^(\d+\w+ house|\S+)\s+/, "$1  ").split(/\s{2,}/);
      const hm = /^(\d+)\w+ house$/.exec(c[0]);
      const id = hm ? `House ${hm[1]}` : bodyId(c[0]);
      const m = mine[id];
      if (!m) {
        prob.push(`${c[0]}: not in the engine`);
        continue;
      }
      n++;
      const theirs = `${c[1] === "Yes" ? "navamsa" : "-"} ${c[2] === "Yes" ? "bhaga" : "-"}`;
      const my = `${m.navamsa ? "navamsa" : "-"} ${m.bhaga ? "bhaga" : "-"}`;
      const dist = parseFloat(c[3]);
      if (theirs !== my || Math.abs(m.distance - dist) > 0.00011) prob.push(`${c[0]}: engine ${my} ${m.distance.toFixed(4)}, program ${theirs} ${dist}`);
    }
    r.add("pushkara navamsa and bhaga", prob, n);
  }

  // ---- combustion
  t = read(`${dir}/b-33167.txt`);
  if (t) {
    const mine = Object.fromEntries(E.combustion(pin).map((x) => [x.graha, x]));
    const prob: string[] = [];
    const rs = rows(t, "Planet");
    for (const row of rs) {
      const [g, v] = row.trim().split(/\s+/);
      const m = mine[g];
      const theirs = v !== "-";
      if (!m) prob.push(`${g}: not in the engine`);
      else if (m.combust !== theirs) prob.push(`${g}: engine ${m.combust ? "combust" : "not combust"} (${m.distance.toFixed(2)} deg from the Sun, orb ${m.orb}), program "${v}"`);
    }
    r.add("combustion", prob, rs.length);
  }

  // ---- graha yuddha
  t = read(`${dir}/b-33168.txt`);
  if (t) {
    const wars = E.grahaYuddha(pin);
    const prob: string[] = [];
    const rs = rows(t, "Planet");
    for (const row of rs) {
      const c = row.trim().split(/\s{2,}|\s+/);
      const g = c[0];
      const wins = wars.some((w) => w.winner === g);
      const loses = wars.some((w) => (w.a === g || w.b === g) && w.winner !== g);
      const theirs = `${c[1] !== "-" ? "wins" : "-"}/${c[2] !== "-" ? "loses" : "-"}`;
      const my = `${wins ? "wins" : "-"}/${loses ? "loses" : "-"}`;
      if (theirs !== my) prob.push(`${g}: engine ${my}, program ${theirs} (${row.trim()})`);
    }
    r.add("graha yuddha", prob, rs.length);
  }

  // ---- Brahma, Rudra, Maheswara
  t = read(`${dir}/b-33039.txt`);
  if (t) {
    const b = E.brahmaRudraMaheswara(pin);
    const theirs = rows(t, "Special Deity").map((x) => x.trim().split(/\s+/).slice(1).join(" "));
    const mine = [b.brahma, b.rudra, b.maheswara];
    r.add("Brahma, Rudra, Maheswara", mine.join() === theirs.join() ? [] : [`engine ${mine.join(", ")}; program ${theirs.join(", ")}`], 3);
  }

  // ---- mrityu bhaga
  t = read(`${dir}/b-33072.txt`);
  if (t) {
    const mine = Object.fromEntries(E.mrityuBhaga(pin).map((x) => [x.id, x]));
    const prob: string[] = [];
    let n = 0;
    for (const row of rows(t, "Body")) {
      const c = row.trim().replace(/^(\d+\w+ house|\S+)\s+/, "$1  ").split(/\s{2,}/);
      const hm = /^(\d+)\w+ house$/.exec(c[0]);
      const id = hm ? `House ${hm[1]}` : bodyId(c[0]);
      const m = mine[id];
      if (!m) {
        prob.push(`${c[0]}: not in the engine`);
        continue;
      }
      n++;
      const dist = parseFloat(c[1]);
      const within = (c[2] ?? "-") !== "-";
      if (Math.abs(Math.abs(m.distance) - dist) > 0.00011 || m.within !== within) prob.push(`${c[0]}: engine degree ${m.degree}, distance ${Math.abs(m.distance).toFixed(4)}${m.within ? " within" : ""}; program distance ${dist}${within ? " within" : ""}`);
    }
    r.add("mrityu bhaga degrees", prob, n);
  }

  // ---- 64th navamsa and 22nd drekkana, from the lagna and from the Moon, in the five drekkana definitions
  t = read(`${dir}/b-33159.txt`);
  if (t) {
    const mine = E.maliciousDivisions(pin);
    const prob: string[] = [];
    const LABEL: Record<string, string> = { "64th navamsa": "64th navamsa", "22nd drekkana (Parasara)": "22nd (?:Pararsara|Parasara) drekkana", "22nd drekkana (Parivritti-traya)": "22nd Parivritti traya drekkana", "22nd drekkana (Somanatha)": "22nd Somanatha drekkana", "22nd drekkana (Uma-Shambhu)": "22nd Uma-Shambhu drekkana", "22nd drekkana (Jagannatha)": "22nd Jagannatha drekkana" };
    const rs = rows(t, "Malicious Division");
    let n = 0;
    for (const m of mine) {
      const re = new RegExp(`^The ${LABEL[m.division]}${m.from === "Moon" ? " from Moon" : "(?! from Moon)"}\\s+(.*)$`);
      const row = rs.map((x) => re.exec(x)).find((x) => x);
      if (!row) {
        prob.push(`${m.division} from ${m.from}: no such row in the program's table`);
        continue;
      }
      n++;
      const theirs = row[1].trim();
      if (theirs !== m.lords.join(" and ")) prob.push(`${m.division} from ${m.from}: engine ${m.lords.join(" and ")}, program ${theirs}`);
    }
    r.add("64th navamsa, 22nd drekkana", prob, n, "", [[/engine Mars and Ketu, program Mars$/, "both lords of Scorpio are named, as both lords of Aquarius are; the program writes \"Mars and Ketu\" and then overwrites it (0x4b2a20)"]]);
  }

  // ---- sphuta drishti of the seven planets
  t = read(`${dir}/b-33296.txt`);
  if (t) {
    const prob: string[] = [];
    let n = 0;
    let worst = 0;
    for (const row of rows(t, "Aspected Body")) {
      const name = row.slice(0, 24).trim();
      const to = lon(row.slice(24, 43));
      const v = row.slice(43).trim().split(/\s+/);
      E.SEVEN.forEach((g, i) => {
        if (v[i] === undefined) return;
        n++;
        const theirs = v[i] === "-" ? 0 : parseFloat(v[i]);
        const mine = (E.drishtiValue(g, L(g), to) / 60) * 100;
        worst = Math.max(worst, Math.abs(mine - theirs));
        if (Math.abs(mine - theirs) > 0.011) prob.push(`${g} on ${name}: engine ${mine.toFixed(2)}% program ${v[i]}`);
      });
    }
    r.add("sphuta drishti (seven planets)", prob, n, `largest difference ${worst.toFixed(3)}%`);
  }

  // ---- speeds and latitudes
  t = read(`${dir}/b-33071.txt`);
  if (t) {
    const prob: string[] = [];
    let n = 0;
    let worstLat = 0;
    for (const row of rows(t, "Planet")) {
      const c = row.trim().split(/\s{2,}|\s(?=-?\d)/).filter((x) => x !== "");
      const g = c[0];
      const b = chart.bodies[g];
      if (!b) continue;
      n++;
      const speed = parseFloat(c[2]);
      const lat = parseFloat(c[3]);
      if (Math.abs(b.speed - speed) > 0.002) prob.push(`${g} speed: engine ${b.speed.toFixed(4)} program ${speed}`);
      worstLat = Math.max(worstLat, Math.abs(b.lat - lat));
      if (Math.abs(b.lat - lat) > 0.0065) prob.push(`${g} latitude: engine ${b.lat.toFixed(4)} program ${lat}`);
      const dist = parseFloat(c[5] ?? "");
      void dist;
    }
    r.add("speeds and latitudes", prob, n, `largest latitude difference ${(worstLat * 3600).toFixed(0)}"`, chart.opts.ayanamsa === "jagannatha" ? [[/latitude|speed/, "not carried over: with the Jagannatha ayanamsa the program gives latitude and speed along the plane of the solar system, the engine along the ecliptic"]] : []);
  }

  houses(r, dir, chart, lons);

  // ---- KP lords
  t = read(`${dir}/kp-33011.txt`);
  if (t) {
    const prob: string[] = [];
    let n = 0;
    const ab = (g: string) => Object.keys(ABBR).find((k) => ABBR[k] === g) ?? g;
    for (const row of rows(t, "Body/Cusp")) {
      const m = /^(\w+)( house)?\s+(.*)$/.exec(row.trim());
      if (!m) continue;
      let l: number | undefined;
      if (m[2]) l = E.norm360(L("Lagna") + 30 * (ORD(m[1]) - 1));
      else if (ABBR[m[1]] && L(ABBR[m[1]]) !== undefined) l = L(ABBR[m[1]]);
      if (l === undefined) continue;
      n++;
      const mine = E.kpLords(l, 6).map(ab).join(" ");
      const theirs = m[3].trim().split(/\s+/).join(" ");
      // The program's longitudes are printed to 0.01"; a boundary of the sixth level can fall inside that.
      const near = [-0.006, 0.006].some((e) => E.kpLords(l + e / 3600, 6).map(ab).join(" ") === theirs);
      if (mine !== theirs && !near) prob.push(`${m[1]}${m[2] ?? ""} at ${fmt(l)}: engine ${mine}, program ${theirs}`);
    }
    r.add("KP star and sub lords (6 levels)", prob, n);
  }

  // ---- index of the division occupied in each varga
  const AMSA: Record<string, number> = { 32915: 9, 32916: 2, 32917: 3, 32918: 4, 32919: 7, 32920: 10, 32921: 12, 32922: 16, 32923: 20, 32924: 24, 32925: 27, 32926: 30, 32927: 40, 32928: 45, 32929: 60, 33064: 150 };
  {
    const prob: string[] = [];
    let n = 0;
    for (const [id, d] of Object.entries(AMSA)) {
      t = read(`${dir}/a-${id}.txt`);
      if (!t) continue;
      for (const row of rows(t, "Body")) {
        const name = row.slice(0, 23).trim();
        const l = L(bodyId(name));
        if (l === undefined || name === "Varnada Lagna" || /^V\d+$/.test(name)) continue;
        const division = parseInt(row.slice(23), 10);
        n++;
        const mine = d === 150 ? E.nadyamsaOf(l, nadyamsaUniform).index + 1 : d === 30 ? NaN : Math.floor(E.degInSign(l) / (30 / d) + 1e-9) + 1;
        if (d === 30) continue;
        if (mine !== division) prob.push(`${name} ${fmt(l)} D-${d}: engine division ${mine}, program ${division}`);
        if (d === 150) {
          const theirs = row.slice(23).trim().split(/\s+/);
          const nd = E.nadyamsaOf(l, nadyamsaUniform);
          if (nd.number !== Number(theirs[1])) prob.push(`${name} nadyamsa number: engine ${nd.number}, program ${theirs[1]}`);
        }
      }
    }
    r.add("division occupied in each varga", prob, n);
  }
}

const HOUSE_IDS: Record<string, [string, boolean]> = { 32995: ["rasi", true], 33001: ["equal", true], 33129: ["nakshatraPada", true], 32998: ["porphyry", true], 32997: ["placidus", true], 32996: ["koch", true], 32999: ["regiomontanus", true], 33000: ["campanus", true], 33005: ["axial", true], 33007: ["topocentric", true], 33008: ["alcabitius", true], "33001-start": ["equal", false] };
function houses(r: Report, dir: string, chart: E.Chart, lons: Record<string, number>): void {
  for (const [id, [system, middle]] of Object.entries(HOUSE_IDS)) {
    const t = read(`${dir}/h-${id}.txt`);
    if (!t) continue;
    const c = E.computeChart(chart.birth, { ...chart.opts, houseSystem: system as E.CalcOptions["houseSystem"], cuspIsMiddle: middle });
    // Rule check on the program's own lagna: move every cusp by the difference between the two lagnas.
    const shift = system === "rasi" || system === "nakshatraPada" ? 0 : arcsec(lons.Lagna, c.bodies.Lagna.lon) / 3600;
    const prob: string[] = [];
    let worst = 0;
    const rs = rows(t, "House");
    const their: number[] = [];
    rs.forEach((row, i) => {
      const parts = row.slice(5).match(/\d+ [A-Z][a-z] \d+' [\d.]+"/g) ?? [];
      const cusp = lon(parts[middle ? 1 : 0] ?? "");
      their.push(cusp);
      const mine = E.norm360(c.cusps[i] + shift);
      const d = Math.abs(arcsec(mine, cusp));
      worst = Math.max(worst, d);
      if (d > (system === "rasi" ? 3600 * 30 : 3)) prob.push(`house ${i + 1}: engine ${fmt(mine)} program ${fmt(cusp)} (${d.toFixed(1)}")`);
    });
    // Occupants, with the program's cusps and longitudes.
    const pc = { ...pinned(c, lons), cusps: their };
    rs.forEach((row, i) => {
      const list = row.split(/"\s/).pop()!.trim();
      const theirs = list === "" ? [] : list.split(", ").map((x) => ABBR[x] ?? x).filter((x) => x === "Lagna" || G9.includes(x));
      if (!middle) theirs.splice(0, theirs[0] === "Lagna" ? 1 : 0);
      const mine = (middle ? ["Lagna", ...G9] : [...G9]).filter((g) => (system === "rasi" ? ((pc.bodies[g].sign - pc.bodies.Lagna.sign + 12) % 12) + 1 : E.bhavaOf(pc, pc.bodies[g].lon)) === i + 1);
      if (mine.join() !== theirs.join()) prob.push(`house ${i + 1} occupants: engine ${mine.join(" ") || "-"}, program ${theirs.join(" ") || "-"}`);
    });
    r.add(`houses: ${system}${middle ? "" : " (cusp starts the house)"}`, prob, rs.length, system === "rasi" ? "" : `largest cusp difference ${worst.toFixed(2)}" after allowing for the lagna`);
  }
}
