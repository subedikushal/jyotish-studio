import * as E from "../../src/engine";
import { ABBR, Report, SG, read, rows } from "./lib";

const num = (row: string): number[] => (row.match(/-?\d+\.\d+|-?\d+/g) ?? []).map(Number);
const fold = (a: number, b: number): number => {
  const d = Math.abs(((a - b) % 360 + 540) % 360 - 180);
  return d;
};
const PLANETS = /Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu/g;

export function strengths(r: Report, dir: string, chart: E.Chart, pin: E.Chart, lons: Record<string, number>): void {
  let t: string | null;
  const sb = E.shadbala(pin);
  const of = (g: string) => sb.find((x) => x.graha === g)!;
  const programTotal: Record<string, number> = {};

  // ---- shadbala, part by part
  const direct: [string, string, string[], (keyof E.Shadbala)[]][] = [
    ["s-32907", "Planet  Sthana", ["sthana", "", "uchcha", "saptavargaja", "ojayugma", "kendradi", "drekkana"], []],
    ["s-32908", "Planet  Kaala", ["kala", "", "natonnata", "paksha", "tribhaga", "abda", "masa", "vara", "hora", "ayana", ""], []],
    ["s-32913", "Planet  Shadbala", ["", "sthana", "kala", "dig", "cheshta", "drik", "naisargika"], []],
    ["s-32904", "Planet  Shadbala", ["total", "", "", "ishta", "kashta"], []],
  ];
  // Parts where the engine departs from the program on purpose: the program's own arithmetic is checked instead, on the program's longitudes.
  const sunL = lons.Sun;
  const programWay: Record<string, (g: string) => number> = {
    natonnata: (g) => {
      const x = fold(sunL, lons.Lagna + 90) / 3;
      return g === "Mercury" ? 60 : g === "Sun" || g === "Jupiter" || g === "Venus" ? x : 60 - x;
    },
    ayana: (g) => {
      const KR = [0, 362, 703, 1002, 1238, 1388, 1440];
      const x = E.norm360(lons[g] + 23);
      let bhuja = x > 180 ? 360 - x : x;
      if (bhuja > 90) bhuja = 180 - bhuja;
      const step = Math.min(5, Math.floor(bhuja / 15));
      let k = (KR[step] + ((bhuja - step * 15) * (KR[step + 1] - KR[step])) / 15) / 60;
      if (x >= 180) k = -k;
      if (g === "Moon" || g === "Saturn") k = -k;
      if (g === "Mercury") k = Math.abs(k);
      return (24 + k) * 1.25 * (g === "Sun" ? 2 : 1);
    },
  };
  const byPart: Record<string, { n: number; bad: string[]; worst: number }> = {};
  const note = (part: string, g: string, mine: number, theirs: number, tol: number, how = "engine") => {
    const e = (byPart[part] ??= { n: 0, bad: [], worst: 0 });
    e.n++;
    const d = Math.abs(mine - theirs);
    e.worst = Math.max(e.worst, d);
    if (d > tol) e.bad.push(`${g}: ${how} ${mine.toFixed(2)}, program ${theirs.toFixed(2)}`);
  };
  const program: Record<string, Record<string, number>> = {};
  for (const [file, header, cols] of direct) {
    t = read(`${dir}/${file}.txt`);
    if (!t) continue;
    for (const row of rows(t, header)) {
      const g = row.split(/\s+/)[0];
      if (!E.SEVEN.includes(g as E.Graha)) continue;
      const v = num(row);
      cols.forEach((c, i) => {
        if (c === "" || v[i] === undefined) return;
        (program[c] ??= {})[g] = v[i];
      });
    }
  }
  if (program.total) {
    for (const g of E.SEVEN) {
      const p = (c: string) => program[c]?.[g];
      programTotal[g] = p("total");
      for (const c of ["uchcha", "saptavargaja", "ojayugma", "kendradi", "drekkana", "dig", "paksha", "tribhaga", "abda", "masa", "vara", "hora", "naisargika", "drik"] as const) if (p(c) !== undefined) note(c, g, of(g)[c], p(c), 0.0051);
      if (p("natonnata") !== undefined) note("natonnata (program's arc)", g, programWay.natonnata(g), p("natonnata"), 0.0051, "program's rule");
      if (p("ayana") !== undefined) note("ayana (program's fixed 23 deg)", g, programWay.ayana(g), p("ayana"), 0.0051, "program's rule");
      if (p("cheshta") !== undefined) {
        if (g === "Sun") note("cheshta of the Sun (program's 113 deg)", g, fold(lons.Sun + 113, 0) / 3, p("cheshta"), 0.0051, "program's rule");
        else if (g === "Moon") note("cheshta of the Moon", g, of(g).cheshta, p("cheshta"), 0.0051);
        else note(chart.birth.year >= 1900 ? "cheshta, Mars to Saturn (1900 on)" : "cheshta, Mars to Saturn (before 1900)", g, of(g).cheshta, p("cheshta"), chart.birth.year >= 1900 ? 0.35 : 60);
      }
      // What the engine changed on purpose, for the record.
      if (p("natonnata") !== undefined) note("natonnata: engine's hour angle against the program", g, of(g).natonnata, p("natonnata"), 99);
      if (p("ayana") !== undefined) note("ayana: engine's ayanamsa against the program", g, of(g).ayana, p("ayana"), 99);
      // The program's total is the sum of its parts.
      if (p("sthana") !== undefined) {
        const sum = p("sthana") + p("dig") + p("kala") + (g === "Sun" || g === "Moon" ? 0 : p("cheshta")) + p("naisargika") + p("drik");
        note("program total = sum of its parts", g, sum, p("total"), 0.031, "sum");
        note("ishta from the program's uchcha and cheshta", g, Math.sqrt(p("uchcha") * p("cheshta")), p("ishta"), 0.02, "formula");
        note("kashta from the program's uchcha and cheshta", g, Math.sqrt((60 - p("uchcha")) * (60 - p("cheshta"))), p("kashta"), 0.02, "formula");
      }
    }
    for (const [part, e] of Object.entries(byPart)) {
      if (part.includes("against the program")) r.note(`shadbala ${part}`.slice(0, 60), `(on purpose) largest difference ${e.worst.toFixed(2)} virupas`);
      else r.add(`shadbala: ${part}`, e.bad, e.n, `largest difference ${e.worst.toFixed(3)}`, part === "drekkana" && pin.opts.varga.drekkana !== "parasara" ? [[/./, "by thirds of the sign; the program reads the D-3 sign, which gives other values under the other drekkana definitions"]] : []);
    }
  }

  // ---- bhava bala
  t = read(`${dir}/s-32905.txt`);
  if (t) {
    const bb = E.bhavaBala(pin, sb);
    const prob: string[] = [];
    let worst = 0;
    rows(t, "House").forEach((row, i) => {
      const v = num(row.replace(/^\S+/, ""));
      const [total, , lord, dig, drig] = v;
      const m = bb[i];
      if (Math.abs(m.dig - dig) > 0.0051) prob.push(`house ${i + 1} dig bala: engine ${m.dig.toFixed(2)}, program ${dig}`);
      if (Math.abs(m.drishti - drig) > 0.0051) prob.push(`house ${i + 1} drig bala: engine ${m.drishti.toFixed(2)}, program ${drig}`);
      worst = Math.max(worst, Math.abs(m.drishti - drig));
      if (programTotal[m.lord] !== undefined && Math.abs(lord - programTotal[m.lord]) > 0.0051) prob.push(`house ${i + 1} lord: engine takes ${m.lord} (program total ${programTotal[m.lord]}), program shows ${lord}`);
      if (Math.abs(total - (lord + dig + drig)) > 0.021) prob.push(`house ${i + 1}: program total ${total} is not the sum of its parts`);
    });
    r.add("bhava bala (dig, drig, lord)", prob, 12, `largest drig difference ${worst.toFixed(3)}`);
  }

  // ---- vimsopaka in four schemes (Saptavarga with the program's weights) and vaiseshikamsa counts
  const vs = E.vargaStrengths(pin);
  const keep = E.VARGA_SCHEMES.Saptavarga;
  E.VARGA_SCHEMES.Saptavarga = { 1: 5, 2: 2, 3: 3, 7: 1, 9: 2.5, 12: 4.5, 30: 2 };
  const vsProgram = E.vargaStrengths(pin);
  E.VARGA_SCHEMES.Saptavarga = keep;
  t = read(`${dir}/s-33062.txt`);
  if (t) {
    const prob: string[] = [];
    let n = 0;
    for (const row of rows(t, "Vimsopaka")) {
      const g = row.split(/\s+/)[0];
      const v = num(row.replace(/\([\d.]+%\)/g, ""));
      const m = vs.find((x) => x.graha === g);
      const mp = vsProgram.find((x) => x.graha === g);
      if (!m || !mp) continue;
      [["Dasavarga", m], ["Shodasavarga", m], ["Saptavarga", mp], ["Shadvarga", m]].forEach(([scheme, src], i) => {
        n++;
        const mine = (src as E.VargaStrength).vimsopaka[scheme as string];
        if (Math.abs(mine - v[i]) > 0.0051) prob.push(`${g} ${scheme}: engine ${mine.toFixed(3)}, program ${v[i]}`);
      });
    }
    r.add("vimsopaka (program's Sapta weights)", prob, n);
  }
  t = read(`${dir}/s-32844.txt`);
  if (t) {
    const prob: string[] = [];
    let n = 0;
    const head = t.split("\n")[0];
    const at = ["Dasa Varga", "Shodasa Varga", "Sapta Varga", "Shad Varga"].map((h) => head.indexOf(h));
    for (const row of rows(t, "Vaiseshikamsas")) {
      const g = row.split(/\s+/)[0];
      const m = vs.find((x) => x.graha === g);
      if (!m) continue;
      ["Dasavarga", "Shodasavarga", "Saptavarga", "Shadvarga"].forEach((scheme, i) => {
        n++;
        const cell = row.slice(at[i], at[i + 1] ?? undefined).trim();
        const theirs = cell === "" ? 0 : parseInt(cell, 10);
        const mine = m.vaiseshikamsa[scheme].count;
        if ((theirs === 0 && mine >= 2) || (theirs !== 0 && theirs !== mine)) prob.push(`${g} ${scheme}: engine ${mine}, program ${cell || "(nothing shown)"}`);
      });
    }
    r.add("vaiseshikamsa counts", prob, n);
  }

  // ---- avasthas
  const av = E.avasthas(pin);
  const first = (s: string) => s.split(" ")[0].toLowerCase().replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u");
  const ALIAS: Record<string, string> = { jagrita: "jagrat", sushupta: "sushupti", kumara: "kumara" };
  const key = (s: string) => ALIAS[first(s)] ?? first(s);
  t = read(`${dir}/s-32897.txt`);
  if (t) {
    const prob: string[] = [];
    rows(t, "Planet  Age").forEach((row, i) => {
      const c = row.trim().replace(/^\S+\s+/, "").split(/\s{2,}|(?<=\))\s/);
      const a = av[i];
      const mine = [key(a.age), key(a.alertness), a.moods.map(key).sort().join("+")];
      const moods = c.slice(2).join(" ").split(", ").filter((x) => x !== "").map(key).sort().join("+");
      const theirs = [key(c[0] ?? ""), key(c[1] ?? ""), moods];
      if (mine.join("|") !== theirs.join("|")) prob.push(`${a.graha}: engine ${mine.join(" | ")}; program ${theirs.join(" | ")}`);
    });
    r.add("avasthas: age, alertness, moods", prob, 9);
  }
  t = read(`${dir}/s-32898.txt`);
  if (t) {
    const prob: string[] = [];
    rows(t, "Planet  Activity").forEach((row, i) => {
      const c = row.trim().replace(/^\S+\s+/, "").split(/\s{2,}|(?<=\))\s+/);
      const a = av[i];
      const mine = [key(a.activity), ...a.intensities.map(key)];
      const theirs = c.map(key);
      if (mine.join("|") !== theirs.join("|")) prob.push(`${a.graha}: engine ${mine.join(" ")}; program ${theirs.join(" ")}`);
    });
    r.add("avasthas: activity, five strengths", prob, 9);
  }

  // ---- Tajaka strengths
  const tj = E.tajakaStrengths(pin);
  for (const [file, header, what] of [["s-32932", "Planet  Pancha", "pancha"], ["s-32933", "Planet  Dwadasa", "dwadasa"], ["s-32931", "Planet  Harsha", "harsha"]] as const) {
    t = read(`${dir}/${file}.txt`);
    if (!t) continue;
    const prob: string[] = [];
    for (const row of rows(t, header)) {
      const g = row.split(/\s+/)[0];
      const m = tj.find((x) => x.graha === g);
      if (!m) continue;
      const v = num(row)[0];
      const rest = row.trim().split(/\s{2,}/).slice(2).join(" ").trim();
      const tol = what === "pancha" ? 0.0051 : 0.001;
      const grade = what === "pancha" ? m.panchaGrade : what === "harsha" ? m.harshaGrade : "";
      if (Math.abs(m[what] - v) > tol) prob.push(`${g}: engine ${m[what].toFixed(2)}, program ${v}`);
      else if (grade !== "" && rest !== "" && grade.toLowerCase() !== rest.toLowerCase()) prob.push(`${g}: engine grade "${grade}", program "${rest}"`);
    }
    r.add(`Tajaka: ${what === "pancha" ? "pancha-vargeeya" : what === "dwadasa" ? "dwadasa-vargeeya" : "harsha"} bala`, prob, 7);
  }

  // ---- yogas
  t = read(`${dir}/yogas.txt`);
  if (t) {
    const YOGA_ALIAS: Record<string, string> = { vosi: "vasi", duradhara: "durudhara", damadamini: "dama", ubhayachara: "ubhayachari", bharathi: "bharati" };
    const norm = (s: string) => {
      const k = s.toLowerCase().replace(/atmakaraka and pitrikaraka/, "ak-pik").replace(/atmakaraka and putrakaraka/, "ak-pk").replace(/ghati lagna/, "gl").replace(/hora lagna/, "hl").replace(/yoga/g, "").replace(/[^a-z]/g, "").replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u");
      return YOGA_ALIAS[k] ?? k;
    };
    const head = t.split("\n")[0];
    const c1 = head.indexOf("Varga");
    const c2 = head.indexOf("Yoga givers");
    const c3 = head.indexOf("Results");
    type Y = { name: string; key: string; planets: string; givers: string };
    const theirs: Y[] = rows(t, "Yoga  ").map((row) => {
      const name = row.slice(0, c1).trim();
      const givers = row.slice(c2, c3).trim();
      const planets = /^[A-Z][a-z](, [A-Z][a-z])*$/.test(givers) ? [...new Set(givers.split(", ").map((x) => ABBR[x] ?? x))].sort().join(",") : "";
      return { name, key: norm(name), planets, givers };
    });
    const mine: Y[] = E.findYogas(pin).filter((y) => y.category !== "Additional").map((y) => ({ name: y.name, key: norm(y.name), planets: [...new Set(y.formedBy.match(PLANETS) ?? [])].sort().join(","), givers: y.formedBy }));
    // Longest common subsequence on name and planets; what is left over on either side is reported.
    // The program lists fewer planets for some yogas; its planets must be among the engine's.
    const within = (a: string, b: string) => a.split(",").every((x) => b.split(",").includes(x));
    const same = (a: Y, b: Y) => a.key === b.key && (a.planets === b.planets || a.planets === "" || b.planets === "" || within(b.planets, a.planets));
    const n = mine.length;
    const m = theirs.length;
    const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = same(mine[i], theirs[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const onlyMine: Y[] = [];
    const onlyTheirs: Y[] = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (same(mine[i], theirs[j])) { i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) onlyMine.push(mine[i++]);
      else onlyTheirs.push(theirs[j++]);
    }
    while (i < n) onlyMine.push(mine[i++]);
    while (j < m) onlyTheirs.push(theirs[j++]);
    const prob: string[] = [];
    for (const y of onlyTheirs) {
      const k = onlyMine.findIndex((x) => x.key === y.key);
      if (k >= 0) {
        prob.push(`${y.name}: engine planets ${onlyMine[k].planets} (${onlyMine[k].givers}), program ${y.planets} (${y.givers})`);
        onlyMine.splice(k, 1);
      } else prob.push(`program only: ${y.name} [${y.givers}]`);
    }
    for (const y of onlyMine) prob.push(`engine only: ${y.name} [${y.givers}]`);
    r.add("yogas", prob, theirs.length, `${mine.length} in the engine`, [
      [/Raja Sambandha|Raja sambandha/, "the Amatyakaraka's dispositor is used, as the program's label and BPHS 40.1 say; the program's code takes the lagna lord"],
      [/program only: Koorma/, "malefics must be in own or exaltation signs, as the program's label and its author's textbook say; the code also admits friendly signs"],
    ]);
  }
  void SG;
}
