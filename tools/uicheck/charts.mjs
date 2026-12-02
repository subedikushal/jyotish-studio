// Every chart of the site (every view and tab that draws one), in the three chart styles and both letterings, plain and with
// every optional point switched on: no text may touch a line of the chart or another text. Usage: node tools/uicheck/charts.mjs [north,south,east]
import { finish, launch, sleep } from "./harness.mjs";
const B = await launch(9366);
await B.env({ width: 1440, height: 900, tz: "Asia/Kathmandu" });
await B.fresh("");
const VIEWS = ["kundali", "cheena", "overview", "charts", "ashtakavarga", "chakras", "transits", "annual", "mundane"];
const lines = []; const problems = [];
for (const style of (process.argv[2] ?? "north,south,east").split(",")) for (const lettering of ["latin", "devanagari"]) for (const crowded of [false, true]) {
  await B.ev(`(()=>{const d=JSON.parse(localStorage.getItem("js.display")||"{}"); Object.assign(d, {style:${JSON.stringify(style)}, lettering:${JSON.stringify(lettering)}, language:"en", showArudha:${crowded}, showOuter:${crowded}, showSpecialLagnas:${crowded}, showUpagrahas:${crowded}}); localStorage.setItem("js.display", JSON.stringify(d));})()`);
  const found = new Map(); let charts = 0;
  const look = async (v) => { const a = await B.audit(); charts += await B.ev(`document.querySelectorAll("svg.chart").length`); for (const m of a.chartLettering ?? []) { const k = v + " " + m.replace(/^chart \d+ /, ""); found.set(k, (found.get(k) ?? 0) + 1); } };
  for (const v of VIEWS) {
    await B.open(v); await sleep(250); await look(v);
    const tabs = await B.ev(`document.querySelectorAll(".content .seg button").length`);
    for (let i = 0; i < tabs; i++) { await B.ev(`document.querySelectorAll(".content .seg button")[${i}].click()`); await sleep(300); await look(v + "/" + i); }
  }
  for (const k of found.keys()) problems.push(`${style} ${lettering}${crowded ? " crowded" : ""}: ${k}`);
  lines.push(`${style} ${lettering}${crowded ? " crowded" : ""}: ${charts} charts, ${found.size} faults${found.size ? " e.g. " + [...found.keys()].slice(0, 3).join(" ; ") : ""}`);
  if (found.size) await B.shot(`charts-${style}-${lettering}${crowded ? "-crowded" : ""}`, { full: false });
}
finish(B, lines, problems);
