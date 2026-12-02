/** Chart diagrams in three styles: South Indian (fixed signs), North Indian (fixed houses) and East Indian. */
import { SIGN_ABBR } from "../engine";
import { translate } from "./i18n/translate";
import { ChartStyle } from "./store";

export interface ChartItem {
  label: string;
  sign: number;
  /** CSS colour class suffix: graha, lagna, node, outer, point. */
  kind?: "graha" | "lagna" | "node" | "outer" | "point" | "value";
  retro?: boolean;
  title?: string;
}
interface Props {
  items: ChartItem[];
  lagnaSign: number;
  style: ChartStyle;
  title?: string;
  subtitle?: string;
  /** Number shown in each sign (for example ashtakavarga bindus). */
  values?: number[];
  highlight?: number[];
  onSignClick?: (sign: number) => void;
  size?: number;
  /** Rashi numbers in Devanagari numerals and room for Devanagari letters (the labels themselves come with the items). */
  devanagari?: boolean;
}

const SIGN_DEVANAGARI = ["मेष", "वृष", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुम्भ", "मीन"];
const SOUTH: [number, number][] = [[1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0]];
const NORTH_NUMBER: [number, number][] = [[50, 44.4], [25, 19.8], [19.8, 25], [44.4, 50], [19.8, 75], [25, 80.2], [50, 55.6], [75, 80.2], [80.2, 75], [55.6, 50], [80.2, 25], [75, 19.8]];
const NORTH_POLY = ["50,0 75,25 50,50 25,25", "0,0 50,0 25,25", "0,0 25,25 0,50", "25,25 50,50 25,75 0,50", "0,50 25,75 0,100", "25,75 50,100 0,100", "50,50 75,75 50,100 25,75", "75,75 100,100 50,100", "100,50 100,100 75,75", "75,25 100,50 75,75 50,50", "100,0 100,50 75,25", "50,0 100,0 75,25"];
const EAST_CENTRE: [number, number][] = [[50, 17], [24, 10], [10, 24], [17, 50], [10, 76], [24, 90], [50, 83], [76, 90], [90, 76], [83, 50], [90, 24], [76, 10]];
const EAST_POLY = ["33.3,0 66.7,0 66.7,33.3 33.3,33.3", "0,0 33.3,0 33.3,33.3", "0,0 33.3,33.3 0,33.3", "0,33.3 33.3,33.3 33.3,66.7 0,66.7", "0,66.7 33.3,66.7 0,100", "33.3,66.7 33.3,100 0,100", "33.3,66.7 66.7,66.7 66.7,100 33.3,100", "66.7,66.7 100,100 66.7,100", "66.7,66.7 100,66.7 100,100", "66.7,33.3 100,33.3 100,66.7 66.7,66.7", "66.7,33.3 100,0 100,33.3", "66.7,0 100,0 66.7,33.3"];

const DEVANAGARI_DIGITS = "०१२३४५६७८९";
export const devanagariNumber = (n: number): string => String(n).replace(/\d/g, (d) => DEVANAGARI_DIGITS[Number(d)]);
/** Where the houses of the diamond kundali keep their labels: the middle of each house, a little away from the rashi number. */
const NORTH_ANCHOR: [number, number][] = [[50, 23], [25, 8.6], [8.6, 25], [23, 50], [8.6, 75], [25, 91.4], [50, 77], [75, 91.4], [91.4, 75], [77, 50], [91.4, 25], [75, 8.6]];
const pointsOf = (poly: string): [number, number][] => poly.split(" ").map((p) => p.split(",").map(Number) as [number, number]);
/** Left and right ends of a convex polygon on the horizontal line at height y, or null when the line misses it. */
function spanAt(poly: [number, number][], y: number): [number, number] | null {
  const xs: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    if (y1 === y2) {
      if (Math.abs(y - y1) < 1e-9) xs.push(x1, x2);
    } else if ((y - y1) * (y - y2) <= 0) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
  }
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
}
/** Rough width of a label in units of the font size: Latin letters are narrower than Devanagari ones, whose vowel signs take no room of their own. */
const labelWidth = (it: ChartItem): number => {
  const bases = [...it.label].filter((ch) => !/[\u0900-\u0903\u093a-\u094f\u0951-\u0957\u0962\u0963]/.test(ch)).length;
  const devanagari = /[\u0900-\u097f]/.test(it.label);
  return bases * (devanagari ? 0.86 : 0.64) + (it.retro ? 0.72 : 0);
};
/**
 * Labels of one house of the diamond kundali, laid out in rows that stay inside the house whatever its
 * shape: each row is as wide as the house is at that height, less a margin, and the rashi number keeps
 * a clear space around it. The letters shrink until everything fits.
 */
function HouseLabels({ items, poly, anchor, number, base, devanagari }: { items: ChartItem[]; poly: [number, number][]; anchor: [number, number]; number: [number, number]; base: number; devanagari: boolean }) {
  if (!items.length) return null;
  const widths = items.map(labelWidth);
  for (let font = base; font > base * 0.5; font *= 0.93) {
    const rowH = font * (devanagari ? 1.42 : 1.22);
    const gap = font * 0.5;
    for (let count = 1; count <= 5; count++) {
      // Rows centred on the anchor; each offers the width the house has across the height of its letters.
      const rows: { y: number; x0: number; x1: number }[] = [];
      for (let i = 0; i < count; i++) {
        const y = anchor[1] + (i - (count - 1) / 2) * rowH;
        const top = spanAt(poly, y - font * 0.62);
        const bottom = spanAt(poly, y + font * 0.62);
        if (!top || !bottom) break;
        let x0 = Math.max(top[0], bottom[0]) + 1.5;
        let x1 = Math.min(top[1], bottom[1]) - 1.5;
        if (Math.abs(y - number[1]) < font * 0.62 + 2) {
          // Keep clear of the rashi number: take the wider side of it.
          if (number[0] - 2.6 - x0 >= x1 - (number[0] + 2.6)) x1 = Math.min(x1, number[0] - 2.6);
          else x0 = Math.max(x0, number[0] + 2.6);
        }
        if (x1 - x0 < font) break;
        rows.push({ y, x0, x1 });
      }
      if (rows.length < count) break;
      // Fill the rows in reading order, each with as many labels as its width takes.
      const placed: ChartItem[][] = rows.map(() => []);
      let next = 0;
      for (let r = 0; r < rows.length && next < items.length; r++) {
        let used = 0;
        const left = rows.length - 1 - r;
        while (next < items.length) {
          const w = widths[next] * font + (placed[r].length ? gap : 0);
          if (used + w > rows[r].x1 - rows[r].x0) break;
          // Leave something for the rows below so that the block stays balanced.
          if (placed[r].length && items.length - next <= left) break;
          placed[r].push(items[next++]);
          used += w;
        }
      }
      if (next < items.length) continue;
      return (
        <>
          {rows.map((row, r) => (
            <text key={r} x={(row.x0 + row.x1) / 2} y={row.y} textAnchor="middle" dominantBaseline="central" fontSize={font} className="chart-labels">
              {placed[r].map((it, i) => (
                <tspan key={it.label + i} className={`body-${it.kind ?? "graha"}`} dx={i ? gap : 0}>
                  {it.retro ? `(${it.label})` : it.label}
                  {it.title ? <title>{it.title}</title> : null}
                </tspan>
              ))}
            </text>
          ))}
        </>
      );
    }
  }
  return null;
}

/** Break labels into rows and return positioned text spans centred on (cx, cy). */
function Labels({ items, cx, cy, perRow, font: wanted, rowH: wantedRowH, maxWidth }: { items: ChartItem[]; cx: number; cy: number; perRow: number; font: number; rowH: number; maxWidth: number }) {
  const rows: ChartItem[][] = [];
  for (let i = 0; i < items.length; i += perRow) rows.push(items.slice(i, i + perRow));
  // The widest row decides the size of the letters: it must fit the cell with room to spare.
  const widest = Math.max(0, ...rows.map((row) => row.reduce((t, it) => t + labelWidth(it), 0) + 0.45 * (row.length - 1)));
  const font = widest ? Math.min(wanted, maxWidth / widest) : wanted;
  const rowH = wantedRowH * (font / wanted);
  const top = cy - ((rows.length - 1) * rowH) / 2;
  return (
    <>
      {rows.map((row, r) => (
        <text key={r} x={cx} y={top + r * rowH} textAnchor="middle" dominantBaseline="central" fontSize={font} className="chart-labels">
          {row.map((it, i) => (
            <tspan key={it.label + i} className={`body-${it.kind ?? "graha"}`} dx={i ? font * 0.45 : 0}>
              {it.retro ? `(${it.label})` : it.label}
              {it.title ? <title>{it.title}</title> : null}
            </tspan>
          ))}
        </text>
      ))}
    </>
  );
}

export function ChartSvg({ items, lagnaSign, style, title, subtitle, values, highlight, onSignClick, size = 320, devanagari = false }: Props) {
  const bySign: ChartItem[][] = Array.from({ length: 12 }, () => []);
  for (const it of items) bySign[((it.sign % 12) + 12) % 12].push(it);
  const fontFor = (n: number, base: number) => (n > 9 ? base * 0.72 : n > 6 ? base * 0.84 : base);
  const hl = (s: number) => (highlight?.includes(s) ? " is-highlight" : "");
  const click = (s: number) => (onSignClick ? { onClick: () => onSignClick(s), style: { cursor: "pointer" } } : {});
  let body;
  if (style === "south") {
    body = (
      <>
        {SOUTH.map(([c, r], s) => {
          const x = c * 25;
          const y = r * 25;
          const list = bySign[s];
          return (
            <g key={s} {...click(s)}>
              <rect x={x} y={y} width={25} height={25} className={`cell${hl(s)}`} />
              {s === lagnaSign ? <path d={`M${x},${y + 6} L${x + 6},${y}`} className="lagna-mark" /> : null}
              <text x={x + 23.6} y={y + 3.4} textAnchor="end" fontSize={2.6} className="sign-name">{devanagari ? SIGN_DEVANAGARI[s] : SIGN_ABBR[s]}</text>
              {values ? <text x={x + 1.6} y={y + 23.4} fontSize={3} className="cell-value">{values[s]}</text> : null}
              <Labels items={list} cx={x + 12.5} cy={y + 13.5} perRow={3} font={fontFor(list.length, 3.9)} rowH={fontFor(list.length, 4.9)} maxWidth={21} />
            </g>
          );
        })}
        <rect x={25} y={25} width={50} height={50} className="centre" />
      </>
    );
  } else if (style === "north") {
    body = (
      <>
        {NORTH_POLY.map((pts, h) => {
          const s = (lagnaSign + h) % 12;
          const list = bySign[s];
          const quad = h % 3 === 0;
          const rashi = devanagari ? devanagariNumber(s + 1) : String(s + 1);
          return (
            <g key={h} {...click(s)}>
              <polygon points={pts} className={`cell${hl(s)}`} />
              <text x={NORTH_NUMBER[h][0]} y={NORTH_NUMBER[h][1]} textAnchor="middle" dominantBaseline="central" fontSize={3.1} className="rashi-number">{rashi}</text>
              <HouseLabels items={values ? [...list, { label: devanagari ? devanagariNumber(values[s]) : String(values[s]), sign: s, kind: "value" as const }] : list} poly={pointsOf(pts)} anchor={NORTH_ANCHOR[h]} number={NORTH_NUMBER[h]} base={quad ? (devanagari ? 4.7 : 4.3) : devanagari ? 4.1 : 3.7} devanagari={devanagari} />
            </g>
          );
        })}
      </>
    );
  } else {
    body = (
      <>
        {EAST_POLY.map((pts, s) => {
          const list = bySign[s];
          const quad = s % 3 === 0;
          return (
            <g key={s} {...click(s)}>
              <polygon points={pts} className={`cell${hl(s)}`} />
              {s === lagnaSign ? <circle cx={EAST_CENTRE[s][0]} cy={EAST_CENTRE[s][1] + (quad ? -12.5 : 0)} r={quad ? 1.1 : 0} className="lagna-dot" /> : null}
              <Labels items={values ? [...list, { label: String(values[s]), sign: s, kind: "point" }] : list} cx={EAST_CENTRE[s][0]} cy={EAST_CENTRE[s][1]} perRow={quad ? 3 : 2} font={fontFor(list.length, quad ? 3.8 : 3.1)} rowH={fontFor(list.length, 4.4)} maxWidth={quad ? 29 : 11.5} />
            </g>
          );
        })}
        <rect x={33.3} y={33.3} width={33.4} height={33.4} className="centre" />
      </>
    );
  }
  const centred = style !== "north";
  const middle = style === "east" ? 29 : 44;
  const fit = (text: string, base: number) => Math.min(base, middle / (Math.max(1, [...text].length) * (/[\u0900-\u097f]/.test(text) ? 0.72 : 0.64)));
  return (
    <svg viewBox="-2.6 -2.6 105.2 105.2" width={size} height={size} className={`chart chart-${style}`} role="img" aria-label={title ?? "Chart"}>
      <rect x={-2} y={-2} width={104} height={104} className="frame-outer" />
      <rect x={0} y={0} width={100} height={100} className="frame" />
      {body}
      {centred && title ? <text x={50} y={subtitle ? 47.5 : 50} textAnchor="middle" dominantBaseline="central" fontSize={fit(translate(title), style === "east" ? 4.2 : 5.2)} className="chart-title">{translate(title)}</text> : null}
      {centred && subtitle ? <text x={50} y={54.5} textAnchor="middle" dominantBaseline="central" fontSize={fit(translate(subtitle), 2.9)} className="chart-subtitle">{translate(subtitle)}</text> : null}
    </svg>
  );
}
