// A laptop outside Nepal (1440 x 900, US Eastern time): the first visit, a birth entered through the form with every
// option opened, then every view and every tab of every view, and a reload. Usage: node tools/uicheck/first-visit.mjs
import { faults, finish, launch, sleep } from "./harness.mjs";
const B = await launch(9353);
const out = {};
const problems = [];
const field = (label) => `[...document.querySelectorAll(".modal label.field")].find(x=>x.querySelector("span")?.innerText.trim().startsWith(${JSON.stringify(label)}))?.querySelector("input,select,textarea")`;
const fill = async (label, text) => { await B.click(field(label)); await B.selectAll(); await B.type(String(text)); };
await B.env({ width: 1440, height: 900, tz: "America/New_York" });
await B.fresh("");
out.first = await B.ev(`({title: document.title, name: document.querySelector(".topbar h1")?.innerText, invitation: document.querySelector(".hero h2")?.innerText, born: document.querySelector(".janma-head p")?.innerText, charts: document.querySelectorAll("svg.chart").length, style: document.querySelector("svg.chart")?.className.baseVal, fonts: [document.fonts.check('16px "Inter Variable"'), document.fonts.check('16px "Fraunces Variable"')]})`);
if (!out.first.invitation) problems.push("a first visit is not invited to enter birth details");
if (out.first.charts !== 3 || !/chart-north/.test(out.first.style)) problems.push("the landing page does not show three diamond kundalis");
if (out.first.fonts.includes(false)) problems.push("a web font did not load");
problems.push(...faults(await B.audit(), "landing"));
await B.shot("first-1-landing");
await B.click(`[...document.querySelectorAll("button")].find(b=>/Enter birth details/.test(b.innerText))`);
await sleep(400);
out.form = await B.ev(`({title: document.querySelector(".modal h2")?.innerText, focus: document.activeElement?.placeholder, fields: [...document.querySelectorAll(".modal-body > .row label.field > span")].map(s=>s.innerText), moreOpen: document.querySelector(".modal details.more").open, showDisabled: [...document.querySelectorAll(".modal-foot button")].find(b=>/Show the kundali/.test(b.innerText)).disabled})`);
if (!out.form.showDisabled) problems.push("the form can be sent without a name");
await B.type("Sita Sharma"); // the name has the focus
await fill("Year", 1995);
await B.setSelect(field("Month"), 8);
await fill("Day", 31);
await fill("Hour", 10);
await fill("Minute", 30);
out.thatIs = await B.ev(`[...document.querySelectorAll(".modal-body > .muted")].map(x=>x.innerText)[0]`);
if (out.thatIs !== "That is 15 Bhadra 2052 B.S.") problems.push(`31 August 1995 is not shown as 15 Bhadra 2052 (${out.thatIs})`);
await B.click(field("Search for the place"));
await B.type("pokhara");
for (let i = 0; i < 40 && !(await B.ev(`document.querySelectorAll(".suggest button").length`)); i++) await sleep(250);
out.suggestions = await B.ev(`[...document.querySelectorAll(".suggest button")].slice(0,3).map(b=>b.innerText.replace(/\\s+/g," "))`);
problems.push(...faults(await B.audit(), "place search"));
await B.shot("first-2-search", { full: false });
await B.click(`document.querySelector(".suggest button")`);
await B.click(`document.querySelector(".modal details.more summary")`);
out.place = await B.ev(`({line: document.querySelector(".modal .place-line")?.innerText, second: ${field("Second")}?.value, lat: ${field("Latitude")}?.value, lon: ${field("Longitude")}?.value, alt: ${field("Altitude")}?.value, zone: ${field("Time zone")}?.value, offset: ${field("UTC offset")}?.value})`);
if (out.place.second !== "0") problems.push(`a new kundali does not start on the whole minute (second ${out.place.second})`);
if (out.place.zone !== "Asia/Kathmandu" || out.place.offset !== "5.75") problems.push("Pokhara did not bring Nepal's clock");
problems.push(...faults(await B.audit(), "form with every option open"));
await B.shot("first-3-options");
await B.click(`[...document.querySelectorAll(".modal-foot button")].find(b=>/Show the kundali/.test(b.innerText))`);
await sleep(900);
out.after = await B.ev(`({form: !!document.querySelector(".modal"), name: document.querySelector(".topbar h1")?.innerText, line: document.querySelector(".topbar-sub")?.innerText, invitation: !!document.querySelector(".hero"), born: document.querySelector(".janma-head p")?.innerText, stats: [...document.querySelectorAll(".stat")].map(s=>s.innerText.replace(/\\n/g," | "))})`);
if (out.after.form || out.after.invitation || out.after.name !== "Sita Sharma") problems.push("the kundali entered is not the one shown");
problems.push(...faults(await B.audit(), "kundali"));
await B.shot("first-4-kundali");
out.views = {};
const names = await B.ev(`[...document.querySelectorAll(".nav-item")].map(b=>b.innerText.trim().replace(/^\\S+\\s*/, ""))`);
const broken = `(document.querySelector(".content").innerText.match(/NaN|undefined|Invalid Date|\\[object/g)||[]).length`;
for (const name of names) {
  await B.nav(name);
  const hash = (await B.ev("location.hash")).slice(1);
  const a = await B.audit();
  problems.push(...faults(a, name));
  const v = { chars: await B.ev(`document.querySelector(".content").innerText.length`) };
  if (v.chars < 400) problems.push(`${name}: the page is nearly empty`);
  if (await B.ev(broken)) problems.push(`${name}: broken value(s) in the text`);
  if (a.sidewaysScrollers) v.tablesWiderThanTheirCard = a.sidewaysScrollers;
  await B.shot("first-5-" + hash);
  const tabs = await B.ev(`[...document.querySelectorAll(".content .seg button")].map(b=>b.innerText.trim())`);
  for (let i = 0; i < tabs.length; i++) {
    await B.click(`[...document.querySelectorAll(".content .seg button")][${i}]`); await sleep(350);
    const a2 = await B.audit();
    problems.push(...faults(a2, `${name} / ${tabs[i]}`));
    if (await B.ev(broken)) problems.push(`${name} / ${tabs[i]}: broken value(s) in the text`);
    if (a2.sidewaysScrollers) (v.tabs ??= {})[tabs[i]] = a2.sidewaysScrollers;
  }
  out.views[name] = v;
}
await B.open("kundali");
if ((await B.ev(`document.querySelector(".topbar h1")?.innerText`)) !== "Sita Sharma") problems.push("the kundali is not kept over a reload");
finish(B, out, problems);
