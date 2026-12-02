import * as E from "../../src/engine";
import { Report, read } from "./lib";

/** Marriage matching: the ashtakoota total of the chart's Moon against every star and pada, as bride and as bridegroom. */
export function matching(r: Report, dir: string, pin: E.Chart): void {
  const t = read(`${dir}/match.txt`);
  if (!t) return;
  const prob: string[] = [];
  let n = 0;
  const hist: Record<string, number> = {};
  for (const line of t.split("\n")) {
    const m = /^(\d) (\d+) (\d) \|.*= ([\d.]+) \(out of 36\)/.exec(line);
    if (!m) continue;
    n++;
    const partner = Number(m[2]) * E.NAK_SPAN + Number(m[3]) * (E.NAK_SPAN / 4) + E.NAK_SPAN / 8;
    const native = pin.bodies.Moon.lon;
    const mine = m[1] === "0" ? E.gunaScore(partner, native) : E.gunaScore(native, partner);
    const d = mine.score - Number(m[4]);
    hist[d.toFixed(0)] = (hist[d.toFixed(0)] ?? 0) + 1;
    if (d !== 0) prob.push(`${m[1] === "0" ? "bride" : "bridegroom"} in ${E.NAKSHATRAS[Number(m[2])]} pada ${Number(m[3]) + 1}: engine ${mine.score}, program ${m[4]}`);
  }
  r.add("marriage matching score", prob, n, Object.entries(hist).sort((a, b) => Number(a[0]) - Number(b[0])).map(([d, c]) => `${d}: ${c}`).join(", "));
}
