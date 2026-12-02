// What a person does after the first look, on a laptop outside Nepal: B.S. dates and Devanagari letters from Settings,
// the form that follows them, editing, the saved list, the dark theme and printing. Usage: node tools/uicheck/after.mjs
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT, faults, finish, launch, sleep } from "./harness.mjs";
const B = await launch(9356);
const out = {};
const problems = [];
const field = (label, root = ".modal") => `[...document.querySelectorAll(${JSON.stringify(root + " label.field")})].find(x=>x.querySelector("span")?.innerText.trim().startsWith(${JSON.stringify(label)}))?.querySelector("input,select,textarea")`;
const topButton = (word) => `[...document.querySelectorAll(".topbar-actions button")].find(b=>new RegExp(${JSON.stringify(word)}).test(b.innerText))`;
const escape = async () => { await B.key("Escape", "Escape", 27); await sleep(300); };
await B.env({ width: 1440, height: 770, tz: "America/New_York" });
await B.fresh("");
await B.nav("Settings");
await B.setSelect(field("Calendar for dates", ".content"), "bs");
await B.setSelect(field("Letters in the charts", ".content"), "devanagari");
problems.push(...faults(await B.audit(), "settings"));
await B.shot("after-1-settings");
await B.nav("Kundali");
out.switched = await B.ev(`({born: document.querySelector(".janma-head p")?.innerText, invocation: document.querySelector(".invocation")?.innerText, line: document.querySelector(".topbar-sub")?.innerText, captions: [...document.querySelectorAll("figure.kundali figcaption b")].map(b=>b.innerText)})`);
if (!/13 Chaitra 2082 B\.S\./.test(out.switched.born) || !out.switched.invocation) problems.push("B.S. dates and Devanagari letters chosen in Settings do not reach the kundali");
problems.push(...faults(await B.audit(), "kundali in Devanagari"));
await B.zoom(`document.querySelector(".kundali-row")`, "after-2-charts", 3);
await B.click(topButton("New")); await sleep(400);
out.newForm = await B.ev(`({entry: ${field("Date entered in")}?.value, place: document.querySelector(".modal .place-line")?.innerText, searchIn: ${field("Search in")}?.value})`);
if (out.newForm.entry !== "bs" || !String(out.newForm.place).startsWith("Kathmandu, Nepal") || out.newForm.searchIn !== "np") problems.push("with B.S. chosen the form does not start in B.S., in Kathmandu, searching Nepal");
await escape();
if (await B.ev(`!!document.querySelector(".modal")`)) problems.push("Escape does not close the form");
await B.ev(`(()=>{const l=JSON.parse(localStorage.getItem("js.charts")); l[0].second=1; localStorage.setItem("js.charts", JSON.stringify(l));})()`);
await B.open("kundali");
await B.click(topButton("Edit")); await sleep(400);
out.edit = await B.ev(`({title: document.querySelector(".modal h2").innerText, moreOpen: document.querySelector(".modal details.more").open, second: ${field("Second")}?.value})`);
if (!out.edit.moreOpen || out.edit.second !== "1") problems.push("editing a kundali with seconds on its clock does not show them");
await B.shot("after-3-edit", { full: false });
await escape();
await B.click(topButton("Saved")); await sleep(400);
out.saved = await B.ev(`({title: document.querySelector(".modal h2").innerText, items: [...document.querySelectorAll(".modal .list-item")].map(i=>i.innerText.replace(/\\s+/g," ").slice(0,80)), buttons: [...document.querySelectorAll(".modal-foot button")].map(b=>b.innerText)})`);
problems.push(...faults(await B.audit(), "saved list"));
await B.shot("after-4-saved", { full: false });
await escape();
await B.click(`document.querySelector('.topbar-actions button[aria-label="Switch theme"]')`); await sleep(400);
if ((await B.ev(`document.documentElement.dataset.theme`)) !== "dark") problems.push("the theme button does not switch to the dark theme");
for (const name of ["Kundali", "Houses", "Vimsottari dasha", "MCP connector"]) {
  await B.nav(name);
  problems.push(...faults(await B.audit(), `dark ${name}`));
  await B.shot("after-5-dark-" + (await B.ev("location.hash")).slice(1));
}
await B.click(`document.querySelector('.topbar-actions button[aria-label="Switch theme"]')`); await sleep(300);
// 6. the cheena: the details asked in the form are written on it, and it prints as exactly its own pages
await B.nav("Cheena"); await sleep(600);
const inForm = (label) => field(label, ".cheena-form");
await B.click(inForm("Father")); await B.type("राम प्रसाद शर्मा");
await B.click(inForm("Gotra")); await B.type("कौशिक");
await B.click(inForm("Astrologer")); await B.type("पं. कृष्ण प्रसाद"); await sleep(400);
const cheenaState = () => B.ev(`({pages: document.querySelectorAll(".cheena-page").length, statement: document.querySelector(".cheena-statement").innerText, signed: document.querySelector(".cheena-sign").innerText, font: document.fonts.check('12px "Noto Serif Devanagari Variable"', "क")})`);
const pdfPages = async (name) => { const r = await B.send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true }); const data = Buffer.from(r.result.data, "base64"); writeFileSync(join(OUT, name), data); return (data.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length; };
out.cheena = await cheenaState();
out.cheena.printed = await pdfPages("after-6-cheena.pdf");
if (!/कौशिक गोत्रका श्री राम प्रसाद शर्माको घरमा/.test(out.cheena.statement) || !/पं. कृष्ण प्रसाद/.test(out.cheena.signed)) problems.push("what is typed in the cheena's form is not written on the cheena");
if (!out.cheena.font) problems.push("the Devanagari face of the cheena did not load");
if (out.cheena.pages !== 3 || out.cheena.printed !== 3) problems.push(`the cheena has ${out.cheena.pages} pages on the screen and prints ${out.cheena.printed}; three were expected`);
problems.push(...faults(await B.audit(), "cheena"));
await B.shot("after-6-cheena");
await B.click(`[...document.querySelectorAll(".cheena-form label.field.inline")].find(l=>/Antardashas/.test(l.innerText)).querySelector("input")`); await sleep(500);
out.cheenaShort = { pages: (await cheenaState()).pages, printed: await pdfPages("after-6-cheena-short.pdf") };
if (out.cheenaShort.pages !== 2 || out.cheenaShort.printed !== 2) problems.push(`without antardashas the cheena has ${out.cheenaShort.pages} pages and prints ${out.cheenaShort.printed}; two were expected`);
problems.push(...faults(await B.audit(), "cheena without antardashas"));
// 7. the language: Nepali with the button of the top bar, the first pages in it, and back
await B.nav("Kundali");
await B.click(`document.querySelector(".lang-toggle")`); await sleep(500);
out.nepali = await B.ev(`({lang: document.documentElement.lang, views: [...document.querySelectorAll(".nav-item")].slice(0, 4).map(b=>b.innerText.trim().replace(/^\\S+\\s*/, "")), heading: document.querySelector(".card-head h3")?.innerText, letters: document.querySelector("svg.chart .chart-labels")?.textContent.replace(/[A-Za-z ]+/g, " ").trim(), kept: JSON.parse(localStorage.getItem("js.display")).language})`);
if (out.nepali.lang !== "ne" || out.nepali.views[0] !== "कुण्डली" || out.nepali.heading !== "ग्रह स्पष्ट" || out.nepali.kept !== "ne") problems.push("the language button does not put the interface in Nepali");
const NAV_INDEX = { kundali: 0, houses: 1, periods: 2, cheena: 3, matching: 4, panchanga: 5, mcp: 18, settings: 19 };
for (const hash of ["kundali", "houses", "periods", "cheena", "matching", "panchanga", "mcp", "settings"]) {
  await B.ev(`[...document.querySelectorAll(".nav-item")][${NAV_INDEX[hash]}].click()`); await sleep(600);
  problems.push(...faults(await B.audit(), `Nepali ${hash}`));
  await B.shot("after-8-ne-" + hash);
}
// Texts the Nepali dictionary does not have land in __i18nMissing; those of Settings are the baseline,
// and the MCP connector page must add none of its own.
await B.ev("__i18nMissing.clear()");
await B.ev(`[...document.querySelectorAll(".nav-item")][19].click()`); await sleep(600);
const base = new Set(await B.ev("[...__i18nMissing]"));
await B.ev("__i18nMissing.clear()");
await B.ev(`[...document.querySelectorAll(".nav-item")][18].click()`); await sleep(600);
const left = (await B.ev("[...__i18nMissing]")).filter((t) => !base.has(t));
if (left.length) problems.push(`MCP connector: ${left.length} text(s) have no Nepali: ${JSON.stringify(left).slice(0, 300)}`);
await B.click(`document.querySelector(".lang-toggle")`); await sleep(400);
out.english = await B.ev(`[document.documentElement.lang, document.querySelector(".nav-item").innerText.trim().replace(/^\\S+\\s*/, "")].join(" ")`);
if (out.english !== "en Kundali") problems.push("the language button does not bring English back");
// printing must give the whole kundali, not the first screen of it
await B.nav("Kundali");
const pdf = await B.send("Page.printToPDF", { printBackground: true, paperWidth: 8.27, paperHeight: 11.69 });
const buf = Buffer.from(pdf.result.data, "base64");
writeFileSync(join(OUT, "after-7-kundali.pdf"), buf);
out.printedPages = (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
if (out.printedPages < 2) problems.push(`printing gives ${out.printedPages} page: the page is cut at the first screen`);
// 9. a mahadasha that begins a few months before age 100, and one that ends days after birth, are slivers on the timeline: no letters may be cut on them
out.slivers = {};
for (const [kind, day] of [["late", 1], ["early", 4]]) for (const [width, mobile] of [[1440, false], [390, true]]) for (const language of ["en", "ne"]) {
  await B.env({ width, height: 800, tz: "Asia/Kathmandu", mobile, dsf: mobile ? 2 : 1 });
  await B.ev(`(()=>{const c=${JSON.stringify({ id: "sliver", name: "Sliver", year: 1990, month: 9, hour: 10, minute: 30, second: 0, tz: 5.75, lat: 27.7017, lon: 85.3206, alt: 1317, place: "Kathmandu", country: "Nepal", zone: "Asia/Kathmandu", gender: "unknown", calendar: "gregorian" })}; c.day=${day}; localStorage.setItem("js.charts", JSON.stringify([c])); localStorage.setItem("js.current", c.id); const d=JSON.parse(localStorage.getItem("js.display")||"{}"); d.language=${JSON.stringify(language)}; localStorage.setItem("js.display", JSON.stringify(d));})()`);
  await B.open("periods"); await sleep(400);
  const widths = await B.ev(`[...document.querySelectorAll(".seg-life")].map(s=>Math.round(s.getBoundingClientRect().width))`);
  if (!mobile && language === "en") out.slivers[kind] = widths;
  if (Math.min(...widths) > 12) problems.push(`the ${kind} birth has no sliver on its timeline (${widths.join(", ")}): the check checks nothing`);
  problems.push(...faults(await B.audit(), `timeline with a ${kind} sliver, ${width} wide, ${language}`));
  if (!mobile) await B.zoom(`document.querySelector(".timeline").closest(".card")`, `after-9-sliver-${kind}-${language}`, 2);
}
finish(B, out, problems);
