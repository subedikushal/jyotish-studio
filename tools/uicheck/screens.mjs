// The site on the screens people have: laptop windows with the browser's own bars taken off, a browser set to
// Nepal time (B.S., Devanagari and Kathmandu by default), a tablet and a phone. On each: the first visit, a birth
// entered through the form, scrolling, and every view. Usage: node tools/uicheck/screens.mjs [id,id]
import { faults, finish, launch, sleep } from "./harness.mjs";
const B = await launch(9354);
const out = {};
const problems = [];
const field = (label) => `[...document.querySelectorAll(".modal label.field")].find(x=>x.querySelector("span")?.innerText.trim().startsWith(${JSON.stringify(label)}))?.querySelector("input,select,textarea")`;
const ENVS = [
  { id: "mac13", width: 1440, height: 770, tz: "America/New_York" },
  { id: "win1366", width: 1366, height: 650, tz: "America/New_York" },
  { id: "half", width: 960, height: 770, tz: "America/New_York" },
  { id: "np1366", width: 1366, height: 650, tz: "Asia/Kathmandu" },
  { id: "tablet", width: 820, height: 1100, tz: "Asia/Kathmandu", mobile: true, dsf: 2 },
  { id: "phone", width: 390, height: 780, tz: "Asia/Kathmandu", mobile: true, dsf: 3 },
];
const VIEWS = ["Kundali", "Houses", "Vimsottari dasha", "Cheena", "Matching for marriage", "Panchanga", "Summary", "Divisional charts", "Longitudes and factors", "All dasha systems", "Strengths", "Ashtakavarga", "Yogas", "KP and cusps", "Chakras", "Transits", "Annual charts", "Searches", "MCP connector", "Settings"];
const only = process.argv[2];
for (const e of ENVS) {
  if (only && !only.split(",").includes(e.id)) continue;
  const o = (out[e.id] = {});
  const desktop = e.width > 860;
  try {
    await B.env(e);
    await B.fresh("");
    o.landing = await B.audit();
    problems.push(...faults(o.landing, `${e.id} landing`));
    await B.shot(`${e.id}-1-landing-fold`, { full: false });
    await B.shot(`${e.id}-1-landing`);
    await B.zoom(`document.querySelector(".kundali-row")`, `${e.id}-1-charts`, e.dsf ? 1 : 3);
    // the form, filled as a person fills it
    await B.click(`[...document.querySelectorAll("button")].find(b=>/Enter birth details/.test(b.innerText))`);
    await sleep(400);
    o.dialog = await B.ev(`(()=>{const foot=document.querySelector(".modal-foot").getBoundingClientRect(); return {entry: ${field("Date entered in")}?.value, place: document.querySelector(".modal .place-line")?.innerText, searchIn: ${field("Search in")}?.value, footInSight: foot.bottom<=innerHeight}})()`);
    problems.push(...faults(await B.audit(), `${e.id} form`));
    await B.shot(`${e.id}-2-form`, { full: false });
    await B.type("Ram Bahadur Thapa");
    if (o.dialog.entry === "bs") {
      await B.click(`document.querySelector('.modal input[aria-label="B.S. year"]')`); await B.selectAll(); await B.type("2052");
      await B.setSelect(`document.querySelector('.modal select[aria-label="B.S. month"]')`, 5);
      await B.setSelect(`document.querySelector('.modal select[aria-label="B.S. day"]')`, 15);
    } else {
      await B.click(field("Year")); await B.selectAll(); await B.type("1995");
      await B.setSelect(field("Month"), 8);
      await B.click(field("Day")); await B.selectAll(); await B.type("31");
    }
    await B.click(field("Hour")); await B.selectAll(); await B.type("10");
    await B.click(field("Minute")); await B.selectAll(); await B.type("30");
    await B.click(field("Search for the place")); await B.type("biratnagar");
    for (let i = 0; i < 60 && !(await B.ev(`document.querySelectorAll(".suggest button").length`)); i++) await sleep(250);
    o.suggest = await B.ev(`document.querySelector(".suggest button")?.innerText.replace(/\\s+/g," ")`);
    problems.push(...faults(await B.audit(), `${e.id} place search`));
    await B.shot(`${e.id}-3-search`, { full: false });
    await B.click(`document.querySelector(".suggest button")`);
    await B.click(`[...document.querySelectorAll(".modal-foot button")].find(b=>/Show the kundali/.test(b.innerText))`);
    await sleep(900);
    o.after = await B.ev(`({name: document.querySelector(".topbar h1")?.innerText, line: document.querySelector(".topbar-sub")?.innerText, born: document.querySelector(".janma-head p")?.innerText, running: [...document.querySelectorAll(".stat")].pop()?.innerText.replace(/\\n/g," | ")})`);
    if (o.after.name !== "Ram Bahadur Thapa") problems.push(`${e.id}: the kundali entered is not the one shown (${o.after.name})`);
    if (!/ 10:30:00 /.test(o.after.line)) problems.push(`${e.id}: the birth time is not 10:30:00 (${o.after.line})`);
    if (!/Biratnagar, Morang, Nepal/.test(o.after.line) || !/UTC\+5:45/.test(o.after.line)) problems.push(`${e.id}: place or clock not taken from the search (${o.after.line})`);
    // the page scrolls inside the shell: the list of views and Settings stay in sight, and a view opened from a button starts at its top
    o.scroll = await B.ev(`(()=>{const c=document.querySelector(".content"); c.scrollTo(0, 99999); const vis=(el)=>{const r=el.getBoundingClientRect(); return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth;}; const items=[...document.querySelectorAll(".nav-item")]; return {documentScrolls: document.documentElement.scrollHeight > innerHeight + 1, contentScrolled: Math.round(c.scrollTop), settingsInSight: vis(items[items.length-1])}})()`);
    await B.click(`[...document.querySelectorAll(".card-head .btn")].find(b=>/All yogas/.test(b.innerText))`);
    await sleep(500);
    o.scroll.afterButton = await B.ev(`(()=>{const a=document.querySelector(".nav-item.is-active"); const r=a.getBoundingClientRect(); return {view: location.hash, contentTop: Math.round(document.querySelector(".content").scrollTop), entryInSight: r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth}})()`);
    if (o.scroll.documentScrolls) problems.push(`${e.id}: the document scrolls instead of the page inside the shell`);
    if (desktop && !o.scroll.settingsInSight) problems.push(`${e.id}: Settings is out of sight`);
    if (o.scroll.afterButton.contentTop !== 0 || !o.scroll.afterButton.entryInSight) problems.push(`${e.id}: a view opened from a button does not start at its top with its entry in sight`);
    o.notes = {};
    for (const name of VIEWS) {
      await B.nav(name);
      const hash = (await B.ev("location.hash")).slice(1);
      const a = await B.audit();
      problems.push(...faults(a, `${e.id} ${name}`));
      const bad = await B.ev(`(document.querySelector(".content").innerText.match(/NaN|undefined|Invalid Date|\\[object/g)||[]).length`);
      if (bad) problems.push(`${e.id} ${name}: ${bad} broken value(s) in the text`);
      // On a phone every table is wider than the screen; elsewhere a table that scrolls inside its card is worth a look.
      if (desktop && a.sidewaysScrollers) o.notes[name] = a.sidewaysScrollers;
      if (["kundali", "houses", "periods", "cheena", "matching", "panchanga", "mcp", "settings"].includes(hash) || e.mobile) await B.shot(`${e.id}-4-${hash}`);
      if (hash === "kundali") await B.zoom(`document.querySelector(".kundali-row")`, `${e.id}-4-charts`, e.dsf ? 1 : 3);
      if (hash === "periods") await B.zoom(`document.querySelector(".timeline").closest(".card")`, `${e.id}-4-timeline`, e.dsf ? 1 : 2);
    }
  } catch (err) {
    problems.push(`${e.id}: the pass stopped: ${String(err.message).slice(0, 200)}`);
    await B.shot(`${e.id}-STOPPED`, { full: false }).catch(() => {});
  }
}
finish(B, out, problems);
