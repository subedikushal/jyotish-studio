// Checks the contrast of every text colour of the site against the backgrounds it is used on, in both themes,
// reading the colours from src/styles.css. Text needs 4.5 to 1 (WCAG AA); body text is held to 7 to 1.
// Usage: node tools/contrast.mjs   (exits with 1 when a pair falls short)
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const block = (start) => { const a = css.indexOf(start); return css.slice(a, css.indexOf("\n}", a)); };
const vars = (text) => Object.fromEntries([...text.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const light = vars(block(":root {"));
const themes = { light, dark: { ...light, ...vars(block('[data-theme="dark"] {')) } };
const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace("#", "").slice(i, i + 2), 16));
const hexOf = (c) => "#" + c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
/** color-mix(in srgb, a p%, b) */
const mix = (a, p, b) => hexOf(rgb(a).map((x, i) => (x * p + rgb(b)[i] * (100 - p)) / 100));
const lum = (hex) => { const v = rgb(hex).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const DARK_TEXT = "#1c1711";
const WHITE_ON = ["sun", "mars", "saturn", "rahu"];
let failed = 0;
for (const [name, v] of Object.entries(themes)) {
  const pairs = [
    ...["bg", "surface", "surface-2", "kundali-paper", "now"].map((bg) => ["ink", v.ink, bg, v[bg], 7]),
    ...["bg", "surface", "surface-2"].map((bg) => ["ink-2", v["ink-2"], bg, v[bg], 4.5]),
    ...["bg", "bg-2", "surface", "surface-2", "now"].map((bg) => ["ink-3", v["ink-3"], bg, v[bg], 4.5]),
    ...["bg", "bg-2", "surface", "accent-soft"].map((bg) => ["accent", v.accent, bg, v[bg], 4.5]),
    ["accent-ink", v["accent-ink"], "accent", v.accent, 4.5],
    ["good", v.good, "surface", v.surface, 4.5],
    ["good", v.good, "its pill", mix(v.good, 10, v.surface), 4.5],
    ["bad", v.bad, "surface", v.surface, 4.5],
    ["bad", v.bad, "its pill", mix(v.bad, 9, v.surface), 4.5],
    ["graha", v.graha, "kundali-paper", v["kundali-paper"], 7],
    ...["kundali-line", "lagna", "node", "outer", "point", "gold"].map((fg) => [fg, v[fg], "kundali-paper", v["kundali-paper"], 4.5]),
    ["gold", v.gold, "surface", v.surface, 4.5],
    // the letters on the timeline of periods, on each graha's colour (every stop of a gradient)
    ...["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"].flatMap((g) => (v[`g-${g}`].match(/#[0-9a-f]{6}/gi) ?? []).map((fill) => [`letters on ${g}`, WHITE_ON.includes(g) ? "#ffffff" : DARK_TEXT, `g-${g}`, fill, 4.5])),
  ];
  console.log(`== ${name}`);
  for (const [fgName, fg, bgName, bg, min] of pairs) {
    const r = ratio(fg, bg);
    if (r < min) failed++;
    console.log(`${r >= min ? "ok " : "LOW"} ${r.toFixed(2).padStart(5)} (needs ${min})  ${fgName} ${fg} on ${bgName} ${bg}`);
  }
}
// The cheena has its own fixed colours, the same in both themes.
const doc = vars(css.slice(css.indexOf(".cheena-doc {"), css.indexOf("}", css.indexOf(".cheena-doc {"))));
console.log("== cheena");
for (const paper of [doc.paper, "#ffffff"]) for (const [fgName, fg, min] of [["ink", doc.ink, 7], ["ink-soft", doc["ink-soft"], 4.5], ["rule", doc.rule, 4.5]]) {
  for (const [bgName, bg] of [["paper", paper], ["table head", mix(doc.rule, 9, paper)]]) {
    const r = ratio(fg, bg);
    if (r < min) failed++;
    console.log(`${r >= min ? "ok " : "LOW"} ${r.toFixed(2).padStart(5)} (needs ${min})  ${fgName} ${fg} on ${bgName} ${bg}`);
  }
}
console.log(failed ? `\n${failed} pair(s) below the contrast they need.` : "\nEvery pair has the contrast it needs.");
process.exitCode = failed ? 1 : 0;
