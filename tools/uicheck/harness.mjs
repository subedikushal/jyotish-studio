// Drives the running site in headless Chromium over the DevTools protocol, the way a person uses it:
// real clicks at the point the pointer would hit, real typing, screenshots, and an audit of what looks broken.
// No dependency beyond Node 22+ and a Chromium binary (CHROME, or the one Playwright keeps in ~/.cache/ms-playwright).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const URL_BASE = (process.env.UICHECK_URL ?? "http://127.0.0.1:4173").replace(/\/$/, "");
export const OUT = process.env.UICHECK_OUT ?? join(tmpdir(), "jyotish-uicheck");
function chromePath() {
  if (process.env.CHROME) return process.env.CHROME;
  const cache = join(homedir(), ".cache/ms-playwright");
  const shell = existsSync(cache) ? readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell-")).sort().pop() : undefined;
  if (shell) return join(cache, shell, "chrome-headless-shell-linux64/chrome-headless-shell");
  return "chromium";
}
export async function launch(port = 9353) {
  mkdirSync(OUT, { recursive: true });
  const proc = spawn(chromePath(), ["--no-sandbox", `--remote-debugging-port=${port}`, "--window-size=1440,900", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
  let targets;
  for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(150); } }
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = new Map(); const logs = []; const net = []; const reqs = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); return; }
    if (d.method === "Runtime.exceptionThrown") logs.push("EXCEPTION " + JSON.stringify(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails).slice(0, 900));
    else if (d.method === "Runtime.consoleAPICalled" && ["error", "warning", "assert"].includes(d.params.type)) logs.push(d.params.type + " " + d.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 400));
    else if (d.method === "Log.entryAdded" && ["error", "warning"].includes(d.params.entry.level)) logs.push("log:" + d.params.entry.level + " " + d.params.entry.text.slice(0, 300) + " " + (d.params.entry.url ?? ""));
    else if (d.method === "Network.requestWillBeSent") reqs.set(d.params.requestId, d.params.request.url);
    else if (d.method === "Network.responseReceived") { if (d.params.response.status >= 400) net.push(`${d.params.response.status} ${d.params.response.url}`); }
    else if (d.method === "Network.loadingFailed") net.push(`FAILED ${reqs.get(d.params.requestId)} ${d.params.errorText}`);
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result.value; };
  await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable"); await send("Log.enable");
  let metrics = { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false };
  const B = {
    send, ev, logs, net,
    async env({ width, height, dsf = 1, mobile = false, tz }) {
      metrics = { width, height, deviceScaleFactor: dsf, mobile };
      await send("Emulation.setDeviceMetricsOverride", metrics);
      await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
      if (tz) await send("Emulation.setTimezoneOverride", { timezoneId: tz });
    },
    async open(hash = "") { await send("Page.navigate", { url: `${URL_BASE}/${hash ? "#" + hash : ""}` }); await sleep(700); await ev("location.reload()").catch(() => {}); await sleep(1400); },
    async fresh(hash = "") { await send("Page.navigate", { url: URL_BASE + "/" }); await sleep(600); await ev("localStorage.clear(); sessionStorage.clear()"); await B.open(hash); },
    async nav(id) { await B.click(`[...document.querySelectorAll(".nav-item")].find(b=>b.innerText.trim().endsWith(${JSON.stringify(id)}))`); await sleep(700); },
    /** A real mouse click at the middle of the element, after checking that the element is what the pointer would hit. */
    async click(expr, { scroll = true } = {}) {
      const p = await ev(`(()=>{const e=${expr}; if(!e) return {missing:true}; ${scroll ? 'e.scrollIntoView({block:"center",inline:"center"});' : ""} const r=e.getBoundingClientRect(); const x=r.x+r.width/2, y=r.y+r.height/2; const hit=document.elementFromPoint(x,y); return {x,y,w:r.width,h:r.height,ok: !!hit && (hit===e || e.contains(hit) || hit.contains(e)), hit: hit ? hit.tagName+"."+hit.className : null, text:(e.innerText||e.value||"").slice(0,40)};})()`);
      if (p.missing) throw new Error("no element: " + expr.slice(0, 120));
      if (!p.ok) throw new Error(`element covered (${p.text}): pointer hits ${p.hit}`);
      for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: type === "mouseMoved" ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1 });
      await sleep(250);
      return p;
    },
    /** Types into the focused element with real key events. */
    async type(text) { for (const ch of text) { await send("Input.insertText", { text: ch }); await sleep(15); } await sleep(150); },
    async key(key, code = key, vk = 0) { for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); await sleep(120); },
    async selectAll() { await ev(`document.activeElement && document.activeElement.select && document.activeElement.select()`); },
    async setSelect(expr, value) { await ev(`(()=>{const s=${expr}; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(s, ${JSON.stringify(String(value))}); s.dispatchEvent(new Event("change",{bubbles:true}));})()`); await sleep(250); },
    /** The whole page: the content scrolls inside the shell, so the viewport is made as tall as it needs. */
    async shot(name, { full = true } = {}) {
      let h = metrics.height;
      if (full) {
        const need = await ev(`(()=>{const c=document.querySelector(".content"); const extra=c? c.scrollHeight-c.clientHeight:0; const m=document.querySelector(".modal-back"); const me=m? m.scrollHeight-m.clientHeight:0; return Math.max(extra, me, document.documentElement.scrollHeight-innerHeight);})()`);
        h = Math.min(9000, metrics.height + Math.max(0, need) + 4);
        await send("Emulation.setDeviceMetricsOverride", { ...metrics, height: h });
        await ev(`document.querySelector(".content")?.scrollTo(0,0)`); await sleep(350);
      }
      const r = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(OUT, `${name}.png`), Buffer.from(r.result.data, "base64"));
      if (full) { await send("Emulation.setDeviceMetricsOverride", metrics); await sleep(150); }
      return h;
    },
    async zoom(expr, name, scale = 3) {
      // Make the viewport tall enough that nothing scrolls, so the sticky bar cannot cover the element.
      const need = await ev(`(()=>{const c=document.querySelector(".content"); return c? c.scrollHeight-c.clientHeight:0;})()`);
      await send("Emulation.setDeviceMetricsOverride", { ...metrics, height: Math.min(9000, metrics.height + Math.max(0, need) + 4) });
      await ev(`document.querySelector(".content")?.scrollTo(0,0)`); await sleep(300);
      const box = await ev(`(()=>{const e=${expr}; if(!e) return null; const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height};})()`);
      if (box) { const r = await send("Page.captureScreenshot", { format: "png", clip: { ...box, scale } }); writeFileSync(join(OUT, `${name}.png`), Buffer.from(r.result.data, "base64")); }
      await send("Emulation.setDeviceMetricsOverride", metrics); await sleep(150);
      return !!box;
    },
    /** What a person would notice as broken: sideways scrolling, clipped cards, cut text, colliding chart labels. */
    audit() {
      return ev(`(()=>{
        const vw = innerWidth; const o = {};
        if (document.documentElement.scrollWidth > vw + 1) o.pageScrollsSideways = document.documentElement.scrollWidth + ">" + vw;
        const cards = [...document.querySelectorAll(".card, figure.kundali, .modal, .chart-card")].filter(c => c.scrollWidth > c.clientWidth + 1).map(c => (c.querySelector("h2,h3,b")?.innerText || c.className).slice(0,50) + " " + c.scrollWidth + ">" + c.clientWidth);
        if (cards.length) o.clipped = cards;
        const scrollX = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if ((s.overflowX === "auto" || s.overflowX === "scroll") && p.scrollWidth > p.clientWidth + 1) return true; } return false; };
        const off = [...document.querySelectorAll(".content *, .topbar *, .modal *")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.right > vw + 1 || r.left < -1) && !scrollX(e); }).slice(0, 6).map(e => e.tagName + "." + String(e.className.baseVal ?? e.className).slice(0,30) + ": " + (e.innerText || "").replace(/\\s+/g," ").slice(0, 40));
        if (off.length) o.offScreen = off;
        const cut = [...document.querySelectorAll("*")].filter(e => { const s = getComputedStyle(e); return s.textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 1; }).map(e => String(e.className).slice(0,30) + ": " + e.innerText.slice(0, 70) + " [" + e.scrollWidth + ">" + e.clientWidth + "]");
        if (cut.length) o.cutWithEllipsis = cut;
        const scrollers = [...document.querySelectorAll(".content *")].filter(e => { const s = getComputedStyle(e); return (s.overflowX === "auto" || s.overflowX === "scroll") && e.scrollWidth > e.clientWidth + 1; }).map(e => String(e.className).slice(0,30) + " " + e.scrollWidth + ">" + e.clientWidth);
        if (scrollers.length) o.sidewaysScrollers = scrollers;
        // chart lettering: every text is measured (in the chart's own units) against every line of the chart and every other text; none may touch
        const bad = [];
        const hit = ([[ax, ay], [bx, by]], r, c) => { let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay; for (const [p, q] of [[-dx, ax - (r.x0 - c)], [dx, r.x1 + c - ax], [-dy, ay - (r.y0 - c)], [dy, r.y1 + c - ay]]) { if (p === 0) { if (q < 0) return false; } else { const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } } return t1 - t0 > 1e-6; };
        document.querySelectorAll("svg.chart").forEach((svg, n) => {
          if (!svg.getBoundingClientRect().width) return;
          const segs = [];
          svg.querySelectorAll("polygon.cell").forEach(p => { const pts = p.getAttribute("points").trim().split(/\\s+/).map(q => q.split(",").map(Number)); pts.forEach((a, i) => segs.push([a, pts[(i + 1) % pts.length]])); });
          svg.querySelectorAll("rect.cell, rect.centre, rect.frame").forEach(r => { const x = +r.getAttribute("x"), y = +r.getAttribute("y"), w = +r.getAttribute("width"), h = +r.getAttribute("height"); segs.push([[x, y], [x + w, y]], [[x + w, y], [x + w, y + h]], [[x + w, y + h], [x, y + h]], [[x, y + h], [x, y]]); });
          const boxes = [...svg.querySelectorAll("text")].map(t => { const b = t.getBBox(); const f = parseFloat(t.getAttribute("font-size")); const own = [...t.childNodes].map(c => c.nodeType === 3 ? c.data : [...c.childNodes].filter(x => x.nodeType === 3).map(x => x.data).join("")).join(" "); const half = (/[\\u0900-\\u097f]/.test(own) ? 0.5 : 0.37) * f; const cy = b.y + b.height / 2; return { t: own.trim().slice(0, 16), x0: b.x, x1: b.x + b.width, y0: cy - half, y1: cy + half }; }).filter(b => b.x1 > b.x0);
          const where = "chart " + n + " (" + (svg.getAttribute("aria-label") || "") + ")";
          for (const b of boxes) if (segs.some(s => hit(s, b, 0.3))) bad.push(where + ": '" + b.t + "' touches a line");
          for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a.x0 < b.x1 + 0.2 && b.x0 < a.x1 + 0.2 && a.y0 < b.y1 + 0.2 && b.y0 < a.y1 + 0.2) bad.push(where + ": '" + a.t + "' touches '" + b.t + "'"); }
        });
        if (bad.length) o.chartLettering = bad.slice(0, 12);
        // letters on the timeline of periods that are wider than the period they stand on
        const lettersCut = [...document.querySelectorAll(".seg-life")].flatMap(seg => { const box = seg.getBoundingClientRect(); return [...seg.children].filter(c => getComputedStyle(c).display !== "none" && (c.getBoundingClientRect().left < box.left - 0.5 || c.getBoundingClientRect().right > box.right + 0.5)).map(c => c.textContent + " in " + Math.round(box.width) + "px"); });
        if (lettersCut.length) o.timelineLettersCut = lettersCut;
        // a page of the cheena whose contents do not fit on it
        const over = [...document.querySelectorAll(".cheena-frame")].filter(f => f.scrollHeight > f.clientHeight + 1 || f.scrollWidth > f.clientWidth + 1).length;
        if (over) o.cheenaPageOverflows = over;
        const small = [...document.querySelectorAll(".content *")].filter(e => e.children.length === 0 && (e.innerText||"").trim() && parseFloat(getComputedStyle(e).fontSize) < 11).length;
        if (small) o.textUnder11px = small;
        return o;
      })()`);
    },
    close() { ws.close(); proc.kill(); },
  };
  return B;
}

/** The findings of an audit that are faults, not notes: a table that scrolls inside its card, a birth line cut with an ellipsis and the small print of the chakras are by design. */
export function faults(audit, where) {
  return ["pageScrollsSideways", "clipped", "offScreen", "chartLettering", "cheenaPageOverflows", "timelineLettersCut"].filter((k) => audit && audit[k]).map((k) => `${where}: ${k} ${JSON.stringify(audit[k]).slice(0, 200)}`);
}
/** Prints the report and the list of faults, and sets the exit code. */
export function finish(B, report, problems) {
  for (const l of B.logs) problems.push("console: " + l);
  for (const n of B.net) problems.push("network: " + n);
  console.log(JSON.stringify(report, null, 1));
  console.log(problems.length ? `\n${problems.length} PROBLEM(S)\n` + problems.map((p) => " - " + p).join("\n") : "\nNo problems found.");
  console.log(`Screenshots in ${OUT}`);
  B.close();
  process.exitCode = problems.length ? 1 : 0;
}
