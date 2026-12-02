/** Birth data entry with a searchable atlas, and the saved-chart manager. */
import { useEffect, useMemo, useRef, useState } from "react";
import { BsDateInputs, Field, Select } from "./common";
import { BS_FIRST, BS_LAST, BS_MONTHS, bsFromCivil } from "../engine";
import { tx } from "./i18n/translate";
import { SavedChart, browserZone, chartFromJson, download, fmtBirth, fmtTz, nowChart, parseJhd, toJhd, useApp } from "./store";
import { Atlas, NepalAtlas, searchPlaces } from "../places/search";
import { zoneOffsetHours } from "../places/zone";

let atlasPromise: Promise<Atlas> | null = null;
const loadAtlas = (): Promise<Atlas> => (atlasPromise ??= fetch("./atlas.json").then((r) => r.json()));

let nepalPromise: Promise<NepalAtlas> | null = null;
const loadNepal = (): Promise<NepalAtlas> => (nepalPromise ??= fetch("./atlas-np.json").then((r) => r.json()));

function Modal({ title, onClose, children, foot }: { title: string; onClose: () => void; children: React.ReactNode; foot?: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn ghost" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal-body">{children}</div>
        {foot ? <div className="modal-foot">{foot}</div> : null}
      </div>
    </div>
  );
}

const num = (v: string, fallback = 0) => (v.trim() === "" || Number.isNaN(Number(v)) ? fallback : Number(v));

export function BirthDialog({ initial, onClose }: { initial: SavedChart | null; onClose: () => void }) {
  const { saveChart, display } = useApp();
  // The date is stored as a Gregorian (or Julian) date whichever calendar it is typed in.
  const [entry, setEntry] = useState<"ad" | "bs">(() => (display.calendar === "bs" && (!initial || (initial.calendar !== "julian" && bsFromCivil(initial.year, initial.month, initial.day))) ? "bs" : "ad"));
  // A new kundali starts on the whole minute: the seconds on the clock when the form was opened are no part of a birth time.
  const [f, setF] = useState<SavedChart>(() => initial ?? { ...(display.calendar === "bs" ? { ...nowChart(27.7017, 85.3206, "Asia/Kathmandu", "Kathmandu", "Nepal"), alt: 1317 } : nowChart(28.6139, 77.209, "Asia/Kolkata", "New Delhi", "India")), second: 0, id: `c-${Date.now()}`, name: "" });
  const [manualTz, setManualTz] = useState(!f.zone);
  // The further options start open when the kundali being edited uses one of them, so that nothing in force is hidden.
  const [moreOpen] = useState(() => !!initial && (initial.second !== 0 || initial.calendar === "julian" || !initial.zone));
  const [query, setQuery] = useState("");
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [nepal, setNepal] = useState<NepalAtlas | null>(null);
  const [nepalOnly, setNepalOnly] = useState(display.calendar === "bs");
  const set = (patch: Partial<SavedChart>) => setF((x) => ({ ...x, ...patch }));

  useEffect(() => {
    if (query.length < 2) return;
    if (!nepal) loadNepal().then(setNepal).catch(() => undefined);
    if (!atlas && !nepalOnly) loadAtlas().then(setAtlas).catch(() => undefined);
  }, [query, atlas, nepal, nepalOnly]);
  const matches = useMemo(() => searchPlaces(atlas, nepal, query, nepalOnly), [atlas, nepal, query, nepalOnly]);

  // Keep the UTC offset in step with the zone and the local date unless it is set by hand.
  useEffect(() => {
    if (manualTz || !f.zone) return;
    const tz = zoneOffsetHours(f.zone, f.year, f.month, f.day, f.hour, f.minute);
    if (Math.abs(tz - f.tz) > 1e-9) set({ tz });
  }, [manualTz, f.zone, f.year, f.month, f.day, f.hour, f.minute]); // eslint-disable-line

  const zones = useMemo(() => {
    try {
      return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone");
    } catch {
      return [browserZone()];
    }
  }, []);
  const valid = f.name.trim() !== "" && f.month >= 1 && f.month <= 12 && f.day >= 1 && f.day <= 31 && Math.abs(f.lat) <= 90 && Math.abs(f.lon) <= 180;

  return (
    <Modal title={initial ? "Edit birth details" : "Birth details"} onClose={onClose} foot={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!valid} onClick={() => { saveChart({ ...f, name: f.name.trim() }); onClose(); }}>Show the kundali</button></>}>
      <div className="row">
        <div className="grow"><Field label="Name"><input value={f.name} autoFocus onChange={(e) => set({ name: e.target.value })} placeholder="Whose kundali is this?" /></Field></div>
        <Field label="Gender"><Select value={f.gender ?? "unknown"} onChange={(v) => set({ gender: v })} options={[["unknown", "Unknown"], ["male", "Male"], ["female", "Female"]]} /></Field>
      </div>
      <div className="row">
        <Field label="Date entered in"><Select value={entry} onChange={(v) => { setEntry(v); if (v === "bs") set({ calendar: "gregorian" }); }} options={[["ad", "A.D."], ["bs", "B.S. (Bikram Sambat)"]]} /></Field>
        {entry === "bs" ? (
          <Field label="Year, month and day (B.S.)"><BsDateInputs year={f.year} month={f.month} day={f.day} onChange={(year, month, day) => set({ year, month, day, calendar: "gregorian" })} /></Field>
        ) : (
          <>
            <Field label="Year"><input type="number" style={{ width: 86 }} value={f.year} onChange={(e) => set({ year: num(e.target.value, f.year) })} /></Field>
            <Field label="Month"><Select value={f.month} onChange={(v) => set({ month: v })} options={["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((m, i) => [i + 1, m] as [number, string])} /></Field>
            <Field label="Day"><input type="number" min={1} max={31} style={{ width: 64 }} value={f.day} onChange={(e) => set({ day: num(e.target.value, f.day) })} /></Field>
          </>
        )}
        <Field label="Hour (0–23)"><input type="number" min={0} max={23} style={{ width: 70 }} value={f.hour} onChange={(e) => set({ hour: num(e.target.value) })} /></Field>
        <Field label="Minute"><input type="number" min={0} max={59} style={{ width: 70 }} value={f.minute} onChange={(e) => set({ minute: num(e.target.value) })} /></Field>
      </div>
      <div className="muted">{(() => {
        const bs = bsFromCivil(f.year, f.month, f.day, f.calendar !== "julian");
        const ad = tx("{0} {1} {2} A.D.", f.day, ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][f.month - 1] ?? "", f.year);
        if (entry === "bs") return tx("That is {0}", ad);
        return bs ? `${tx("That is {0}", tx("{0} {1} {2} B.S.", bs.day, BS_MONTHS[bs.month - 1], bs.year))}${bs.approximate ? tx(" (a projected B.S. year: the day can be one off)") : ""}` : tx("Bikram Sambat dates are available for B.S. {0} to {1}.", BS_FIRST, BS_LAST);
      })()}</div>
      <div className="row">
        <div className="grow">
          <Field label="Search for the place (every town and village of Nepal, and 34,000 cities of the world)">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={'For example "Pokhara", or with the district: "Chainpur, Bajhang"'} />
          </Field>
        </div>
        <Field label="Search in"><Select value={nepalOnly ? "np" : "all"} onChange={(v) => setNepalOnly(v === "np")} options={[["all", "All places"], ["np", "Nepal only"]]} /></Field>
      </div>
      {matches.length ? (
        <div className="suggest">
          {matches.map((c, i) => (
            <button key={i} type="button" onClick={() => { set({ place: c.place, country: c.country, lat: c.lat, lon: c.lon, alt: c.alt, zone: c.zone }); setManualTz(false); setQuery(""); }}>
              <span><b>{c.name}</b>{c.detail}</span>
              <span className="muted">{c.right}</span>
            </button>
          ))}
        </div>
      ) : query.trim().length >= 2 && (nepal || atlas) ? <div className="muted">No place found. Check the spelling, or enter the latitude and longitude below.</div> : null}
      <div className="place-line"><b>{f.place ? `${f.place}${f.country ? `, ${f.country}` : ""}` : "No place chosen"}</b> <span className="muted">· {Math.abs(f.lat).toFixed(3)}° {f.lat >= 0 ? "N" : "S"}, {Math.abs(f.lon).toFixed(3)}° {f.lon >= 0 ? "E" : "W"} · clock {fmtTz(f.tz)}{f.zone ? ` (${f.zone})` : ""}</span></div>
      <details className="more" open={moreOpen || undefined}>
        <summary>More options: seconds, coordinates, time zone, notes</summary>
      <div className="row">
        <Field label="Seconds"><input type="number" min={0} max={59} style={{ width: 70 }} value={f.second} onChange={(e) => set({ second: num(e.target.value) })} /></Field>
        {entry === "ad" ? <Field label="Calendar of the date"><Select value={f.calendar ?? "gregorian"} onChange={(v) => set({ calendar: v })} options={[["gregorian", "Gregorian"], ["julian", "Julian (old style)"]]} /></Field> : null}
      </div>
      <div className="row">
        <div className="grow"><Field label="Place"><input value={f.place ?? ""} onChange={(e) => set({ place: e.target.value })} /></Field></div>
        <div className="grow"><Field label="Country"><input value={f.country ?? ""} onChange={(e) => set({ country: e.target.value })} /></Field></div>
      </div>
      <div className="row">
        <Field label="Latitude (north +)"><input type="number" step="0.0001" style={{ width: 120 }} value={f.lat} onChange={(e) => set({ lat: num(e.target.value) })} /></Field>
        <Field label="Longitude (east +)"><input type="number" step="0.0001" style={{ width: 120 }} value={f.lon} onChange={(e) => set({ lon: num(e.target.value) })} /></Field>
        <Field label="Altitude (m)"><input type="number" style={{ width: 90 }} value={f.alt ?? 0} onChange={(e) => set({ alt: num(e.target.value) })} /></Field>
      </div>
      <div className="row">
        <div className="grow"><Field label="Time zone (daylight time is applied automatically)"><select value={f.zone ?? ""} disabled={manualTz} onChange={(e) => set({ zone: e.target.value })}><option value="">—</option>{f.zone && !zones.includes(f.zone) ? <option value={f.zone}>{f.zone}</option> : null}{zones.map((z) => <option key={z} value={z}>{z}</option>)}</select></Field></div>
        <Field label="UTC offset (hours, east +)"><input type="number" step="0.25" style={{ width: 110 }} value={f.tz} disabled={!manualTz} onChange={(e) => set({ tz: num(e.target.value) })} /></Field>
        <Field label="Set the offset by hand" inline><input type="checkbox" checked={manualTz} onChange={(e) => setManualTz(e.target.checked)} /></Field>
        <button type="button" className="btn small" onClick={() => { setManualTz(true); set({ tz: Math.round((f.lon / 15) * 10000) / 10000 }); }}>Use local mean time</button>
      </div>
      <div className="muted">{tx("Offset in force: {0}.", fmtTz(f.tz))} {f.zone === "Asia/Kathmandu" || f.zone === "Asia/Katmandu" ? "Nepal's clocks: local mean time of Kathmandu (UTC+5:41:16) until 1919, UTC+5:30 from 1920 to 1985, UTC+5:45 from 1986. If the recorded time was local time of the birthplace, set the offset by hand." : "For dates before standard time was adopted, check the offset or use local mean time."}</div>
      <Field label="Notes"><textarea rows={2} value={f.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </details>
    </Modal>
  );
}

export function ChartsDialog({ onClose, onNew, onEdit }: { onClose: () => void; onNew: () => void; onEdit: (c: SavedChart) => void }) {
  const { charts, current, setCurrent, deleteChart, saveChart } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const importFiles = async (list: FileList | null) => {
    setError("");
    for (const fl of Array.from(list ?? [])) {
      const text = await fl.text();
      if (fl.name.toLowerCase().endsWith(".json")) {
        try {
          const data: unknown = JSON.parse(text);
          const found = (Array.isArray(data) ? data : [data]).map(chartFromJson).filter((c): c is SavedChart => c !== null);
          for (const c of found) saveChart(c);
          if (!found.length) setError(tx("{0} holds no kundali that could be read.", fl.name));
        } catch {
          setError(tx("{0} is not valid JSON.", fl.name));
        }
      } else {
        const c = parseJhd(text, fl.name.replace(/\.jhd$/i, ""));
        if (c) saveChart(c);
        else setError(tx("{0} could not be read as a .jhd chart.", fl.name));
      }
    }
  };
  return (
    <Modal title="Saved kundalis" onClose={onClose} foot={<><button className="btn" onClick={() => file.current?.click()}>Import .jhd or .json</button><button className="btn" onClick={() => download("charts.json", JSON.stringify(charts, null, 1), "application/json")}>Export all</button><button className="btn" onClick={() => { const z = browserZone(); setCurrent(nowChart(current.lat, current.lon, current.zone ?? z, current.place ?? "", current.country)); onClose(); }}>Kundali of this moment</button><button className="btn primary" onClick={onNew}>New kundali</button></>}>
      <input ref={file} type="file" accept=".jhd,.json" multiple hidden onChange={(e) => importFiles(e.target.files)} />
      {error ? <div className="notice">{error}</div> : null}
      {charts.map((c) => (
        <div key={c.id} className={`list-item${c.id === current.id ? " is-active" : ""}`}>
          <div style={{ minWidth: 0, cursor: "pointer", flex: 1 }} onClick={() => { setCurrent(c); onClose(); }}>
            <b>{c.name}</b>
            <div className="muted">{fmtBirth(c)} {fmtTz(c.tz)} · {c.place || `${c.lat.toFixed(2)}, ${c.lon.toFixed(2)}`}</div>
          </div>
          <div className="row">
            <button className="btn small" onClick={() => onEdit(c)}>Edit</button>
            <button className="btn small" onClick={() => download(`${c.name || "chart"}.jhd`, toJhd(c))}>.jhd</button>
            <button className="btn small" disabled={charts.length < 2} onClick={() => deleteChart(c.id)}>Delete</button>
          </div>
        </div>
      ))}
      <div className="muted">Kundalis are kept in this browser only. Export them to keep a copy or to move them to another device.</div>
    </Modal>
  );
}
