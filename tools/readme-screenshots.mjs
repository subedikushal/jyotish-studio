// Takes the screenshots in docs/images that the README's worked example shows. The person is made up: Maya Thapa,
// born 9 March 1992 at 05:45 in Bharatpur, Chitwan. The birth is entered through the form the way a person enters it.
// Usage: npm run build, then npx vite preview --port 4173 --strictPort --host 127.0.0.1, then node tools/readme-screenshots.mjs
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(new URL("../docs/images", import.meta.url));
mkdirSync(OUT, { recursive: true });
process.env.UICHECK_OUT = OUT;
const { faults, finish, launch, sleep } = await import("./uicheck/harness.mjs");

const B = await launch(9361);
const problems = [];
const field = (label) => `[...document.querySelectorAll(".modal label.field")].find(x=>x.querySelector("span")?.innerText.trim().startsWith(${JSON.stringify(label)}))?.querySelector("input,select,textarea")`;
const fill = async (label, text) => { await B.click(field(label)); await B.selectAll(); await B.type(String(text)); };
/** The visible window only, at twice the pixels for a sharp image on any screen. */
const view = async (name, height = 900) => {
  await B.env({ width: 1440, height, dsf: 2, tz: "America/New_York" });
  await B.ev(`document.querySelector(".content")?.scrollTo(0,0)`);
  await sleep(500);
  problems.push(...faults(await B.audit(), name));
  await B.shot(name, { full: false });
};

await B.env({ width: 1440, height: 900, dsf: 2, tz: "America/New_York" });
await B.fresh("");
await B.click(`[...document.querySelectorAll("button")].find(b=>/Enter birth details/.test(b.innerText))`);
await sleep(400);
await B.type("Maya Thapa");
await fill("Year", 1992);
await B.setSelect(field("Month"), 3);
await fill("Day", 9);
await fill("Hour", 5);
await fill("Minute", 45);
await B.setSelect(field("Gender"), "female");
await B.click(field("Search for the place"));
await B.type("Bharatpur");
for (let i = 0; i < 40 && !(await B.ev(`document.querySelectorAll(".suggest button").length`)); i++) await sleep(250);
const pick = await B.ev(`[...document.querySelectorAll(".suggest button")].findIndex(b=>/Bharatpur/.test(b.innerText) && /Chitwan/.test(b.innerText))`);
if (pick < 0) problems.push("Bharatpur, Chitwan is not among the places found");
await B.click(`document.querySelectorAll(".suggest button")[${Math.max(0, pick)}]`);
await sleep(300);
await view("01-birth-form", 900);
await B.click(`[...document.querySelectorAll(".modal-foot button")].find(b=>/Show the kundali/.test(b.innerText))`);
await sleep(900);

const birth = await B.ev(`(()=>{const id=localStorage.getItem("js.current"); return JSON.parse(localStorage.getItem("js.charts")).find(c=>c.id===id);})()`);
if (birth?.name !== "Maya Thapa") problems.push("the kundali entered is not the one shown");

await view("02-kundali", 1172);
await B.nav("Vimsottari dasha");
await view("03-vimsottari-dasha", 655);
await B.nav("Houses");
await view("04-houses", 618);
await B.nav("Divisional charts");
await view("05-divisional-charts", 822);
await B.nav("Cheena");
await sleep(800);
await B.env({ width: 1440, height: 900, dsf: 2, tz: "America/New_York" });
if (!(await B.zoom(`document.querySelector(".cheena-page")`, "06-cheena", 1.5))) problems.push("no cheena page to photograph");
await B.nav("Kundali");
await B.click(`[...document.querySelectorAll(".topbar button")].find(b=>b.innerText.trim()==="ने")`);
await sleep(600);
await view("07-kundali-nepali", 795);

finish(B, { birth }, problems);
