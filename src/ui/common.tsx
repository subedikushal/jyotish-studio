/** Shared UI pieces: cards, labelled fields, name helpers and the varga chart built from a Chart. */
import { ReactNode, useEffect, useState } from "react";
import { ARUDHA_LABELS, BS_FIRST, BS_LAST, BS_MONTHS, Chart, GRAHAS, GRAHA_ABBR, GRAHA_ABBR_NE, GRAHA_SANSKRIT, Graha, SIGNS, SIGN_SANSKRIT, bhavaArudhas, bsDaysInMonth, bsFromCivil, bsToCivil, signIn, vargaName } from "../engine";
import { ChartItem, ChartSvg } from "./ChartSvg";
import { Display, useApp } from "./store";

export function Card({ title, note, children, flush, actions }: { title?: ReactNode; note?: ReactNode; children: ReactNode; flush?: boolean; actions?: ReactNode }) {
  return (
    <section className="card">
      {title || actions ? (
        <div className="card-head">
          <div>
            <h3>{title}</h3>
            {note ? <div className="card-note">{note}</div> : null}
          </div>
          {actions}
        </div>
      ) : null}
      <div className={`card-body${flush ? " flush" : ""}`}>{children}</div>
    </section>
  );
}

export function ViewHead({ title, children, text }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="view-head">
      <div>
        <h2>{title}</h2>
        {text ? <p>{text}</p> : null}
      </div>
      {children ? <div className="toolbar">{children}</div> : null}
    </div>
  );
}

export function Field({ label, children, inline }: { label: string; children: ReactNode; inline?: boolean }) {
  return (
    <label className={`field${inline ? " inline" : ""}`}>
      {inline ? children : <span>{label}</span>}
      {inline ? <span>{label}</span> : children}
    </label>
  );
}

/**
 * Year, month and day of a Bikram Sambat date. The value held outside is the Gregorian date; a B.S.
 * year typed in is applied once it is a year of the table, and the day is kept inside the month.
 */
export function BsDateInputs({ year, month, day, onChange }: { year: number; month: number; day: number; onChange: (year: number, month: number, day: number) => void }) {
  const bs = bsFromCivil(year, month, day);
  const [draft, setDraft] = useState(bs ? String(bs.year) : "");
  useEffect(() => setDraft(bs ? String(bs.year) : ""), [bs?.year]); // eslint-disable-line
  if (!bs) return <span className="muted">Outside the B.S. table ({BS_FIRST} to {BS_LAST})</span>;
  const put = (y: number, m: number, d: number) => {
    const c = bsToCivil(y, m, Math.min(d, bsDaysInMonth(y, m)));
    if (c) onChange(c.year, c.month, c.day);
  };
  return (
    <span className="bs-date">
      <input type="number" aria-label="B.S. year" min={BS_FIRST} max={BS_LAST} style={{ width: 82 }} value={draft} onChange={(e) => { setDraft(e.target.value); const y = Number(e.target.value); if (Number.isInteger(y) && y >= BS_FIRST && y <= BS_LAST) put(y, bs.month, bs.day); }} onBlur={() => setDraft(String(bs.year))} />
      <select aria-label="B.S. month" value={bs.month} onChange={(e) => put(bs.year, Number(e.target.value), bs.day)}>{BS_MONTHS.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}</select>
      <select aria-label="B.S. day" value={bs.day} onChange={(e) => put(bs.year, bs.month, Number(e.target.value))}>{Array.from({ length: bsDaysInMonth(bs.year, bs.month) }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
    </span>
  );
}
/** A date picker in the calendar in force. The value is always an ISO Gregorian date ("2026-11-22"). */
export function DateField({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const { display } = useApp();
  const [y, m, d] = value.split("-").map(Number);
  if (display.calendar !== "bs" || !bsFromCivil(y, m, d)) return <input type="date" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />;
  return <BsDateInputs year={y} month={m} day={d} onChange={(yy, mm, dd) => onChange(`${String(yy).padStart(4, "0")}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`)} />;
}

export function Select<T extends string | number>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <select value={String(value)} onChange={(e) => onChange((typeof value === "number" ? Number(e.target.value) : e.target.value) as T)}>
      {options.map(([v, label]) => (
        <option key={String(v)} value={String(v)}>
          {label}
        </option>
      ))}
    </select>
  );
}

export function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="seg" role="tablist">
      {options.map(([v, label]) => (
        <button key={v} type="button" className={v === value ? "is-active" : ""} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export const grahaName = (g: string, d: Display): string => (d.sanskritNames && g in GRAHA_SANSKRIT ? GRAHA_SANSKRIT[g as Graha] : g);
export const signName = (s: number, d: Display): string => (d.sanskritNames ? SIGN_SANSKRIT[s] : SIGNS[s]);
export const VARGA_OPTIONS = (list: number[]): [number, string][] => list.map((n) => [n, n === 1 ? "Rasi (D-1)" : `${vargaName(n)} (D-${n})`]);

const SHORT: Record<string, string> = { BL: "BL", HL: "HL", GL: "GL", VL: "ViL", SL: "SL", IL: "IL", PP: "PP", Varnada: "VaL", Gulika: "Gk", Mandi: "Md", BB: "BB", Dhuma: "Dh", Vyatipata: "Vy", Parivesha: "Pv", Indrachapa: "Ic", Upaketu: "Uk", Kala: "Kl", Mrityu: "Mr", Ardhaprahara: "Ap", Yamaghantaka: "Yg" };
export const shortName = (id: string): string => GRAHA_ABBR[id] ?? SHORT[id] ?? id;
/** Abbreviations of the grahas and the lagna as they are written in a kundali. */
const DEVANAGARI_ABBR: Record<string, string> = { Lagna: "ल", ...GRAHA_ABBR_NE, Uranus: "यू", Neptune: "ने", Pluto: "प्लू" };
export const chartLabel = (id: string, d: Display): string => (d.lettering === "devanagari" && DEVANAGARI_ABBR[id]) || shortName(id);

/** Items to draw for a chart in D-n according to the display preferences. */
export function chartItems(chart: Chart, n: number, d: Display, extra: string[] = []): ChartItem[] {
  const items: ChartItem[] = [];
  const push = (id: string, kind: ChartItem["kind"]) => {
    const b = chart.bodies[id];
    if (!b) return;
    items.push({ label: chartLabel(id, d), sign: signIn(chart, id, n), kind, retro: b.retrograde && kind !== "node" && kind !== "point" && kind !== "lagna", title: `${b.name} in ${SIGNS[signIn(chart, id, n)]}` });
  };
  push("Lagna", "lagna");
  for (const g of GRAHAS) push(g, g === "Rahu" || g === "Ketu" ? "node" : "graha");
  if (d.showOuter) for (const g of ["Uranus", "Neptune", "Pluto"]) push(g, "outer");
  if (d.showSpecialLagnas) for (const id of ["HL", "GL", "SL", "BL"]) push(id, "point");
  if (d.showUpagrahas) for (const id of ["Gulika", "Mandi"]) push(id, "point");
  for (const id of extra) push(id, "point");
  if (d.showArudha) bhavaArudhas(chart, n).forEach((sign, i) => items.push({ label: ARUDHA_LABELS[i], sign, kind: "point", title: `Arudha pada of house ${i + 1}` }));
  return items;
}

export function VargaChart({ chart, n, size, caption, extra, values, highlight, onSignClick }: { chart: Chart; n: number; size?: number; caption?: string; extra?: string[]; values?: number[]; highlight?: number[]; onSignClick?: (s: number) => void }) {
  const { display } = useApp();
  return (
    <div className="chart-card">
      <ChartSvg items={chartItems(chart, n, display, extra)} lagnaSign={signIn(chart, "Lagna", n)} style={display.style} devanagari={display.lettering === "devanagari"} title={n === 1 ? "Rasi" : vargaName(n)} subtitle={`D-${n}`} size={size} values={values} highlight={highlight} onSignClick={onSignClick} />
      {caption ? <div className="caption">{caption}</div> : null}
    </div>
  );
}

export const fx = (v: number, digits = 1): string => v.toFixed(digits);
