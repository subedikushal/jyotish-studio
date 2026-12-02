/** Views that involve time or a second chart: panchanga, transits, annual charts, mundane searches, KP, chakras, matching, settings. */
import { Fragment, useMemo, useState } from "react";
import * as E from "../engine";
import { Card, DateField, Field, Seg, Select, VARGA_OPTIONS, VargaChart, ViewHead, chartLabel, fx, grahaName, signName } from "./common";
import { ChartSvg } from "./ChartSvg";
import { TajakaStrengths } from "./views1";
import { fmtDateTime, fmtTime, useApp } from "./store";
import { getLanguage } from "./i18n/lang";
import { tx } from "./i18n/translate";

/** A lunar month by name: in Nepali it is given here, because four of the English names are also names of stars. */
const lunarMonthName = (name: string): string => (getLanguage() === "ne" ? (E.LUNAR_MONTHS_NE[(E.LUNAR_MONTHS as readonly string[]).indexOf(name)] ?? name) : name);

const today = () => new Date().toISOString().slice(0, 10);
const POINTS: [string, string][] = [["Lagna", "Lagna"], ...E.GRAHAS.map((g) => [g, g] as [string, string])];
/** Julian day of local noon (or a given hour) on an ISO date at the chart's offset. */
const jdOfDate = (iso: string, tz: number, hour = 12) => {
  const [y, m, d] = iso.split("-").map(Number);
  return E.julianDay(y || 2000, m || 1, d || 1, hour) - tz / 24;
};

// ---------------------------------------------------------------- panchanga

export function PanchangaView() {
  const { chart, opts, display } = useApp();
  const [date, setDate] = useState(today);
  const [tab, setTab] = useState<"day" | "month" | "ephemeris" | "movements">("day");
  const place = E.placeOf(chart.birth);
  const tz = chart.birth.tz;
  const [y, m, d] = date.split("-").map(Number);
  const day = useMemo(() => E.dayPanchanga(y, m, d, place, tz, opts), [y, m, d, place.lat, place.lon, tz, opts]); // eslint-disable-line
  // The civil days listed in the monthly tabs: the Gregorian month, or in B.S. mode the Bikram Sambat month of the chosen date.
  const bs = display.calendar === "bs" ? E.bsFromCivil(y, m, d) : null;
  const monthDays = useMemo(() => (bs ? Array.from({ length: E.bsDaysInMonth(bs.year, bs.month) }, (_, i) => ({ label: i + 1, ...E.bsToCivil(bs.year, bs.month, i + 1)! })) : Array.from({ length: E.daysInMonth(y, m) }, (_, i) => ({ label: i + 1, year: y, month: m, day: i + 1 }))), [bs?.year, bs?.month, y, m]); // eslint-disable-line
  const monthTitle = bs ? `${E.BS_MONTHS[bs.month - 1]} ${bs.year} BS${bs.approximate ? "*" : ""}` : date.slice(0, 7);
  const isoOf = (c: { year: number; month: number; day: number }) => `${String(c.year).padStart(4, "0")}-${String(c.month).padStart(2, "0")}-${String(c.day).padStart(2, "0")}`;
  const month = useMemo(() => (tab === "month" ? monthDays.map((c) => E.dayPanchanga(c.year, c.month, c.day, place, tz, opts)) : []), [tab, monthDays, place.lat, place.lon, tz, opts]); // eslint-disable-line
  const eph = useMemo(() => (tab === "ephemeris" ? monthDays.map((c) => E.dayEphemeris(c.year, c.month, c.day, tz, opts)) : []), [tab, monthDays, tz, opts]);
  const moves = useMemo(() => { if (tab !== "movements") return []; const start = E.julianDay(monthDays[0].year, monthDays[0].month, monthDays[0].day, 0) - tz / 24; return E.movementsBetween(start, start + monthDays.length, opts, place); }, [tab, monthDays, tz, opts]); // eslint-disable-line
  const runs = (list: E.Running[]) => list.map((r, i) => (<div key={i}><b>{r.name}</b> <span className="muted">{tx("until {0}", fmtDateTime(r.end, tz, false))}</span></div>));
  const span = (s: [number, number] | null) => (s ? `${fmtTime(s[0], tz)} – ${fmtTime(s[1], tz)}` : "—");
  return (
    <>
      <ViewHead title="Panchanga" text={tx("For {0}, in the chart's time zone. The Vedic day runs from sunrise to sunrise.", chart.birth.place || tx("the chart's place"))}>
        <Field label="Date"><DateField value={date} onChange={setDate} /></Field>
        <Seg value={tab} onChange={setTab} options={[["day", "Day"], ["month", "Month"], ["ephemeris", "Ephemeris"], ["movements", "Movements"]]} />
      </ViewHead>
      {tab === "day" ? (
        <div className="grid two">
          <Card title={`${E.WEEKDAYS[day.weekday]}, ${date}`} note={tx("{0} month (amanta) · Sun in {1}", day.adhika ? tx("Adhika {0}", lunarMonthName(day.lunarMonth)) : lunarMonthName(day.lunarMonth), signName(day.sunSign, display))}>
            <dl className="kv">
              <dt>Tithi</dt><dd>{runs(day.tithis)}</dd>
              <dt>Nakshatra</dt><dd>{runs(day.nakshatras)}</dd>
              <dt>Yoga</dt><dd>{runs(day.yogas)}</dd>
              <dt>Karana</dt><dd>{runs(day.karanas)}</dd>
              <dt>Moon</dt><dd>{signName(day.moonSign, display)}{day.moonSignChange ? <span className="muted"> {tx("until {0}", fmtTime(day.moonSignChange, tz))}</span> : null}</dd>
            </dl>
          </Card>
          <Card title="Sun, Moon and the kalas">
            <dl className="kv">
              <dt>Sunrise · sunset</dt><dd>{fmtTime(day.sunrise, tz)} · {fmtTime(day.sunset, tz)}</dd>
              <dt>Moonrise · moonset</dt><dd>{fmtTime(day.moonrise, tz)} · {fmtTime(day.moonset, tz)}</dd>
              <dt>Rahu kalam</dt><dd>{span(day.rahuKala)}</dd>
              <dt>Gulika kalam</dt><dd>{span(day.gulikaKala)}</dd>
              <dt>Yamagandam</dt><dd>{span(day.yamaganda)}</dd>
            </dl>
          </Card>
          <Card title="Horas" note="Twenty-four planetary hours from sunrise to the next sunrise" flush>
            <table className="data"><thead><tr><th>#</th><th>Lord</th><th>Starts</th><th>#</th><th>Lord</th><th>Starts</th></tr></thead>
              <tbody>{Array.from({ length: 12 }, (_, i) => (<tr key={i}><td>{i + 1}</td><td><b>{grahaName(day.horas[i].lord, display)}</b></td><td className="mono">{fmtTime(day.horas[i].start, tz)}</td><td>{i + 13}</td><td><b>{grahaName(day.horas[i + 12].lord, display)}</b></td><td className="mono">{fmtTime(day.horas[i + 12].start, tz)}</td></tr>))}</tbody></table>
          </Card>
        </div>
      ) : null}
      {tab === "month" ? (
        <Card title={`Panchanga for ${monthTitle}`} note="Element running at sunrise and when it ends" flush>
          <table className="data"><thead><tr><th>Date</th><th>Day</th><th>Sunrise</th><th>Sunset</th><th>Tithi</th><th>Nakshatra</th><th>Yoga</th><th>Karana</th><th>Rahu kalam</th></tr></thead>
            <tbody>{month.map((p, i) => (<tr key={i} className="clickable" onClick={() => { setDate(isoOf(monthDays[i])); setTab("day"); }}><td><b>{monthDays[i]?.label}</b></td><td>{E.WEEKDAYS[p.weekday]}</td><td className="mono">{fmtTime(p.sunrise, tz)}</td><td className="mono">{fmtTime(p.sunset, tz)}</td>{[p.tithis, p.nakshatras, p.yogas, p.karanas].map((l, i) => <td key={i}>{l[0].name} <span className="muted">{fmtTime(l[0].end, tz)}</span></td>)}<td className="mono">{span(p.rahuKala)}</td></tr>))}</tbody></table>
        </Card>
      ) : null}
      {tab === "ephemeris" ? (
        <Card title={`Ephemeris for ${monthTitle}`} note="Sidereal longitudes at local midnight; retrograde positions are marked" flush>
          <table className="data"><thead><tr><th>Day</th>{E.GRAHAS.map((g) => <th key={g}>{grahaName(g, display)}</th>)}</tr></thead>
            <tbody>{eph.map((r, i) => (<tr key={i}><td><b>{monthDays[i]?.label ?? r.day}</b></td>{E.GRAHAS.map((g) => <td key={g} className={`mono${r.retro[g] && g !== "Rahu" && g !== "Ketu" ? " bad" : ""}`}>{E.formatLon(r.lon[g], 0).replace(/ \d+″$/, "")}</td>)}</tr>))}</tbody></table>
        </Card>
      ) : null}
      {tab === "movements" ? (
        <Card title={`Planetary movements in ${monthTitle}`} note="Changes of sign and nakshatra" flush>
          <table className="data"><thead><tr><th>When</th><th>Planet</th><th>Event</th></tr></thead>
            <tbody>{moves.map((r, i) => (<tr key={i}><td className="mono">{fmtDateTime(r.jd, tz, false)}</td><td><b>{grahaName(r.graha, display)}</b></td><td>{r.what}</td></tr>))}</tbody></table>
        </Card>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------- transits

export function TransitView() {
  const { chart, display } = useApp();
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("12:00");
  const [n, setN] = useState(1);
  const tz = chart.birth.tz;
  const [hh, mm] = time.split(":").map(Number);
  const jd = jdOfDate(date, tz, (hh || 0) + (mm || 0) / 60);
  const place = E.placeOf(chart.birth);
  const rows = useMemo(() => E.transitTable(chart, jd, place), [chart, jd]); // eslint-disable-line
  const transit = useMemo(() => E.chartAt(jd, chart.birth, chart.opts, "Transit"), [chart, jd]);
  const natalItems = ["Lagna", ...E.GRAHAS].map((id) => ({ label: chartLabel(id, display), sign: E.signIn(chart, id, n), kind: (id === "Lagna" ? "lagna" : "graha") as "lagna" | "graha" }));
  const transitItems = E.GRAHAS.map((g) => ({ label: `${chartLabel(g, display)}ᵗ`, sign: E.signIn(transit, g, n), kind: "outer" as const, title: `Transit ${g}` }));
  return (
    <>
      <ViewHead title="Transits" text="Positions at a chosen moment judged against the natal chart: houses, tara, ashtakavarga, vedha and murthi.">
        <Field label="Date"><DateField value={date} onChange={setDate} /></Field>
        <Field label="Time"><input type="time" value={time} onChange={(e) => setTime(e.target.value || "12:00")} /></Field>
        <Field label="Chart"><Select value={n} onChange={setN} options={VARGA_OPTIONS(E.VARGAS.map((v) => v.n))} /></Field>
      </ViewHead>
      <div className="grid two">
        <Card title="Natal chart with transits" note="Transit positions carry a small t">
          <div className="card-body centre"><ChartSvg items={[...natalItems, ...transitItems]} lagnaSign={E.signIn(chart, "Lagna", n)} style={display.style} devanagari={display.lettering === "devanagari"} title={n === 1 ? "Rasi" : E.vargaName(n)} subtitle="natal + transit" size={380} /></div>
        </Card>
        <Card title="Transit chart"><VargaChart chart={transit} n={n} size={380} /></Card>
      </div>
      <div style={{ height: 16 }} />
      <Card title="Transit table" flush>
        <table className="data"><thead><tr><th>Planet</th><th>Longitude</th><th>Nakshatra</th><th>Tara</th><th className="num">From lagna</th><th className="num">From Moon</th><th className="num">Own BAV</th><th className="num">SAV</th><th>From the Moon</th><th>Murthi</th></tr></thead>
          <tbody>{rows.map((r) => (<tr key={r.graha}><td><b>{grahaName(r.graha, display)}</b>{r.retrograde && r.graha !== "Rahu" && r.graha !== "Ketu" ? <span className="bad"> R</span> : null}</td><td className="mono">{E.formatLon(r.lon, 0)}</td><td>{E.NAKSHATRAS[r.nakshatra]}</td><td className={[2, 4, 6].includes(r.tara) ? "bad" : "good"}>{E.TARA_NAMES[r.tara]}</td><td className="num">{r.houseFromLagna}</td><td className="num">{r.houseFromMoon}</td><td className="num">{r.bindus ?? "—"}</td><td className="num">{r.sav}</td><td>{r.favourable ? (r.vedhaBy.length ? <span className="pill">{tx("favourable, vedha by {0}", r.vedhaBy.join(", "))}</span> : <span className="pill good">favourable</span>) : <span className="pill bad">unfavourable</span>}</td><td>{r.murthi}</td></tr>))}</tbody></table>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------- annual charts

function PeriodTable({ periods, tz, sub }: { periods: E.Period[]; tz: number; sub?: (p: E.Period) => E.Period[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <table className="data"><thead><tr><th>Lord</th><th>Starts</th><th>Ends</th><th className="num">Days</th></tr></thead>
      <tbody>{periods.map((p, i) => (
        <Fragment key={i}>
          <tr onClick={sub ? () => setOpen(open === i ? null : i) : undefined} style={sub ? { cursor: "pointer" } : undefined} title={sub ? "Show the sub-periods" : undefined}><td><b>{p.lord}</b></td><td className="mono">{fmtDateTime(p.start, tz, false)}</td><td className="mono">{fmtDateTime(p.end, tz, false)}</td><td className="num">{fx(p.end - p.start)}</td></tr>
          {sub && open === i ? sub(p).map((q, j) => (<tr key={`${i}-${j}`} className="muted"><td style={{ paddingLeft: 24 }}>{q.lord}</td><td className="mono">{fmtDateTime(q.start, tz, false)}</td><td className="mono">{fmtDateTime(q.end, tz, false)}</td><td className="num">{fx(q.end - q.start)}</td></tr>)) : null}
        </Fragment>
      ))}</tbody></table>
  );
}

export function AnnualView() {
  const { chart, display } = useApp();
  const tz = chart.birth.tz;
  const [mode, setMode] = useState<"tajaka" | "tithi" | "nakshatra" | "yoga">("tajaka");
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [monthIndex, setMonthIndex] = useState(0);
  const age = Math.max(0, year - chart.birth.year);
  const t = useMemo(() => (mode === "tajaka" ? E.tajaka(chart, age, monthIndex) : null), [chart, mode, age, monthIndex]);
  const pr = useMemo(() => (mode !== "tajaka" ? E.pravesha(chart, age, mode) : null), [chart, mode, age]);
  const result = t?.chart ?? pr?.chart ?? null;
  const jd = t?.jd ?? pr?.jd ?? null;
  return (
    <>
      <ViewHead title="Annual charts" text="Tajaka charts are cast for the Sun's return to its natal sidereal longitude. Pravesha charts are cast, while the Sun is in its natal sign, for the return of the natal tithi, nakshatra or yoga.">
        <Seg value={mode} onChange={setMode} options={[["tajaka", "Tajaka"], ["tithi", "Tithi Pravesha"], ["nakshatra", "Nakshatra Pravesha"], ["yoga", "Yoga Pravesha"]]} />
        <Field label={display.calendar === "bs" ? "Year (A.D.)" : "Year"}><input type="number" style={{ width: 90 }} value={year} onChange={(e) => setYear(Number(e.target.value) || year)} /></Field>
        {mode === "tajaka" ? <Field label="Chart"><Select value={monthIndex} onChange={setMonthIndex} options={[[0, "Annual"], ...Array.from({ length: 11 }, (_, i) => [i + 1, `Month ${i + 2}`] as [number, string])]} /></Field> : null}
      </ViewHead>
      {result && jd !== null ? (
        <>
          <div className="stats" style={{ marginBottom: 16 }}>
            <div className="stat"><span>Cast for</span><b>{fmtDateTime(jd, tz)}</b><small className="muted">{tx("year {0} of life", age + 1)}</small></div>
            <div className="stat"><span>Lagna</span><b>{signName(result.bodies.Lagna.sign, display)}</b><small className="muted">{E.formatLon(result.bodies.Lagna.lon, 0)}</small></div>
            {t ? <div className="stat"><span>Muntha</span><b>{signName(t.muntha, display)}</b><small className="muted">{tx("lord {0}; house {1} of the year", t.munthaLord, E.houseFrom(result.bodies.Lagna.sign, t.muntha))}</small></div> : null}
            <div className="stat"><span>Weekday · tithi</span><b>{E.WEEKDAYS[result.panchanga.weekday]}</b><small className="muted">{E.tithiName(result.panchanga.tithi)}</small></div>
          </div>
          <div className="grid two">
            <Card title="Rasi and navamsa of the return"><div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center" }}><VargaChart chart={result} n={1} size={290} /><VargaChart chart={result} n={9} size={290} /></div></Card>
            <Card title="Positions" flush>
              <table className="data"><thead><tr><th>Body</th><th>Longitude</th><th>Nakshatra</th><th className="num">Natal house</th></tr></thead>
                <tbody>{["Lagna", ...E.GRAHAS].map((id) => (<tr key={id}><td><b>{grahaName(id, display)}</b></td><td className="mono">{E.formatLon(result.bodies[id].lon, 0)}</td><td>{E.NAKSHATRAS[result.bodies[id].nakshatra]}</td><td className="num">{E.houseFrom(chart.bodies.Lagna.sign, result.bodies[id].sign)}</td></tr>))}</tbody></table>
            </Card>
            {t ? (<>
              <div style={{ gridColumn: "1 / -1" }}><TajakaStrengths chart={result} /></div>
              <Card title="Patyayini dasa" note="The lagna and seven planets in order of degrees in their signs, measured by the Sun through the year. Click a period for its sub-periods." flush><PeriodTable periods={E.patyayiniDasa(t)} tz={tz} sub={(p) => E.tajakaSubPeriods(t, p, "patyayini")} /></Card>
              <Card title="Mudda dasa" note="Vimsottari compressed into the year, from the natal Moon moved on one star for each completed year; the first period begins before the return. Click a period for its sub-periods." flush><PeriodTable periods={E.muddaDasa(t)} tz={tz} sub={(p) => E.tajakaSubPeriods(t, p, "mudda")} /></Card>
            </>) : null}
          </div>
        </>
      ) : <div className="notice">No return was found for this year.</div>}
    </>
  );
}

// ---------------------------------------------------------------- mundane searches

interface Found {
  label: string;
  jd: number | null;
}
export function MundaneView() {
  const { chart, opts, display } = useApp();
  const tz = chart.birth.tz;
  const place = E.placeOf(chart.birth);
  const [date, setDate] = useState(today);
  const [dir, setDir] = useState<"1" | "-1">("1");
  const [body, setBody] = useState("Jupiter");
  const [division, setDivision] = useState("sign");
  const [a, setA] = useState("Jupiter");
  const [b, setB] = useState("Saturn");
  const [angle, setAngle] = useState(0);
  const [station, setStation] = useState<E.Graha>("Mercury");
  const [found, setFound] = useState<Found[]>([]);
  const [cast, setCast] = useState<{ jd: number; label: string } | null>(null);
  const start = jdOfDate(date, tz);
  const d = Number(dir) as 1 | -1;
  const word = d === 1 ? "Next" : "Previous";
  const add = (label: string, jd: number | null) => setFound((f) => [{ label, jd }, ...f].slice(0, 30));
  const ecl = useMemo(() => E.eclipsesAround(start, place), [start, place.lat, place.lon]); // eslint-disable-line
  const castChart = useMemo(() => (cast ? E.chartAt(cast.jd, chart.birth, opts, cast.label) : null), [cast, chart.birth, opts]);
  const eclRow = (label: string, e: E.EclipseEvent | null) => (e ? (<tr key={label + e.peak}><td>{label}</td><td><b>{e.kind}</b></td><td className="mono">{fmtDateTime(e.peak, tz, false)}</td><td className="mono">{e.start ? `${fmtTime(e.start, tz)} – ${fmtTime(e.end, tz)}` : "—"}</td><td><button className="btn small" onClick={() => setCast({ jd: e.peak, label: e.kind })}>Cast</button></td></tr>) : null);
  return (
    <>
      <ViewHead title="Mundane and searches" text={tx("Find astronomical events before or after a date and cast a chart for them at {0}.", chart.birth.place || tx("the chart's place"))}>
        <Field label="Reference date"><DateField value={date} onChange={setDate} /></Field>
        <Seg value={dir} onChange={setDir} options={[["-1", "Before"], ["1", "After"]]} />
      </ViewHead>
      <div className="grid two">
        <Card title="Change of sign, nakshatra or division">
          <div className="row">
            <Field label="Body"><Select value={body} onChange={setBody} options={POINTS} /></Field>
            <Field label="Changes its"><Select value={division} onChange={setDivision} options={[["sign", "Rasi"], ["nakshatra", "Nakshatra"], ...E.VARGAS.filter((v) => v.n > 1 && v.n <= 60).map((v) => [String(v.n), `${v.name} (D-${v.n})`] as [string, string])]} /></Field>
            <button className="btn primary" onClick={() => add(`${word} change of ${division === "sign" ? "rasi" : division === "nakshatra" ? "nakshatra" : `D-${division}`} by ${body}`, E.nextIngress(body, start, d, opts, place, division === "sign" || division === "nakshatra" ? division : Number(division)))}>Find</button>
          </div>
        </Card>
        <Card title="Conjunction, opposition and other angles">
          <div className="row">
            <Field label="Body"><Select value={a} onChange={setA} options={POINTS} /></Field>
            <Field label="is"><Select value={angle} onChange={setAngle} options={[[0, "conjunct"], [180, "opposite"], [120, "in the 5th from"], [240, "in the 9th from"], [90, "in the 4th from"], [270, "in the 10th from"], [30, "in the 2nd from"], [60, "in the 3rd from"], [150, "in the 6th from"], [210, "in the 8th from"], [300, "in the 11th from"], [330, "in the 12th from"]]} /></Field>
            <Field label="Body"><Select value={b} onChange={setB} options={POINTS} /></Field>
            <button className="btn primary" disabled={a === b} onClick={() => add(`${word}: ${a} at ${angle}° from ${b}`, E.nextAspect(a, b, angle, start, d, opts, place))}>Find</button>
          </div>
        </Card>
        <Card title="Solar and lunar charts">
          <div className="row">
            <button className="btn" onClick={() => add(`${word} solar new year (Sun enters Aries)`, E.solarIngress(0, start, d, opts))}>Solar new year</button>
            <button className="btn" onClick={() => add(`${word} solar new month`, E.nextIngress("Sun", start, d, opts, place))}>Solar new month</button>
            <button className="btn" onClick={() => add(`${word} new Moon`, E.nextLunation(0, start, d, opts))}>New Moon</button>
            <button className="btn" onClick={() => add(`${word} full Moon`, E.nextLunation(180, start, d, opts))}>Full Moon</button>
            <button className="btn" onClick={() => { const aries = E.solarIngress(0, start, d, opts); add(`Lunar new year (new Moon before the ${word.toLowerCase()} Aries ingress)`, aries === null ? null : E.nextLunation(0, aries, -1, opts)); }}>Lunar new year</button>
            <button className="btn" onClick={() => add(`${word} tithi change`, E.nextChange((jd) => Math.floor(E.norm360(E.grahaLongitude("Moon", jd, opts) - E.grahaLongitude("Sun", jd, opts)) / 12), start, d, 0.1, 3))}>Lunar day</button>
            <button className="btn" onClick={() => add(`${word} Ardra pravesha (Sun enters Ardra)`, E.searchAngle((jd) => E.grahaLongitude("Sun", jd, opts), 5 * E.NAK_SPAN, start, d, 3, 370))}>Ardra pravesha</button>
          </div>
        </Card>
        <Card title="Stations">
          <div className="row">
            <Field label="Planet"><Select value={station} onChange={setStation} options={(["Mercury", "Venus", "Mars", "Jupiter", "Saturn"] as E.Graha[]).map((g) => [g, g])} /></Field>
            <button className="btn primary" onClick={() => { const s = E.nextStation(station, start, d, opts); add(s ? `${word} station of ${station} (turns ${s.turns})` : `${word} station of ${station}`, s?.jd ?? null); }}>Find</button>
          </div>
        </Card>
      </div>
      <div style={{ height: 16 }} />
      <div className="grid two">
        <Card title="Results" note="Most recent first" flush>
          <table className="data"><thead><tr><th>Event</th><th>When</th><th></th></tr></thead>
            <tbody>{found.length ? found.map((f, i) => (<tr key={i}><td className="wrap">{f.label}</td><td className="mono">{f.jd === null ? "not found" : fmtDateTime(f.jd, tz)}</td><td>{f.jd !== null ? <button className="btn small" onClick={() => setCast({ jd: f.jd!, label: f.label })}>Cast chart</button> : null}</td></tr>)) : <tr><td colSpan={3} className="muted">Run a search above.</td></tr>}</tbody></table>
        </Card>
        <Card title="Eclipses around the reference date" flush>
          <table className="data"><thead><tr><th></th><th>Eclipse</th><th>Maximum</th><th>Duration</th><th></th></tr></thead>
            <tbody>{eclRow("Previous", ecl.lunar[0])}{eclRow("Next", ecl.lunar[1])}{eclRow("Previous", ecl.solarGlobal[0])}{eclRow("Next", ecl.solarGlobal[1])}{eclRow("Previous", ecl.solarLocal[0])}{eclRow("Next", ecl.solarLocal[1])}</tbody></table>
        </Card>
      </div>
      {castChart && cast ? (
        <>
          <div style={{ height: 16 }} />
          <Card title={cast.label} note={`${fmtDateTime(cast.jd, tz)} · lagna ${E.formatLon(castChart.bodies.Lagna.lon, 0)}`} actions={<button className="btn small" onClick={() => setCast(null)}>Close</button>}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start", justifyContent: "center" }}>
              <VargaChart chart={castChart} n={1} size={300} /><VargaChart chart={castChart} n={9} size={300} />
              <table className="data" style={{ width: "auto" }}><thead><tr><th>Body</th><th>Longitude</th><th>Nakshatra</th></tr></thead><tbody>{["Lagna", ...E.GRAHAS].map((id) => (<tr key={id}><td><b>{grahaName(id, display)}</b></td><td className="mono">{E.formatLon(castChart.bodies[id].lon, 0)}</td><td>{E.NAKSHATRAS[castChart.bodies[id].nakshatra]}</td></tr>))}</tbody></table>
            </div>
          </Card>
        </>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------- KP and houses

export function KpView() {
  const { chart, display, opts } = useApp();
  const [system, setSystem] = useState<E.HouseSystem>("placidus");
  const [prasna, setPrasna] = useState(1);
  const [scheme, setScheme] = useState<108 | 249 | 1800>(249);
  const place = E.placeOf(chart.birth);
  const cusps = useMemo(() => E.houseCusps(system, chart.jd, place.lat, place.lon).map((c) => E.norm360(c - chart.offset)), [system, chart]); // eslint-disable-line
  const lords = (lon: number) => E.kpLords(lon, 6);
  const rows = ["Lagna", ...E.GRAHAS].map((id) => ({ id, lon: chart.bodies[id].lon }));
  const head = ["Star lord", "Sub", "Prati-sub", "Sookshma", "Prana", "Deha"];
  const occupantsOf = (level: number) => E.GRAHAS.map((g) => ({ g, list: rows.filter((r) => lords(r.lon)[level] === g).map((r) => E.GRAHA_ABBR[r.id]) }));
  const pl = E.prasnaLagna(Math.max(1, Math.min(scheme, prasna)), scheme);
  const cuspHouse = (lon: number) => { for (let i = 0; i < 12; i++) if (E.norm360(lon - cusps[i]) < E.norm360(cusps[(i + 1) % 12] - cusps[i])) return i + 1; return 1; };
  return (
    <>
      <ViewHead title="KP and house cusps" text={tx("Nakshatra lords and five levels of sub lords, with house cusps in the chosen system. The ayanamsa in use is {0}; choose Krishnamurti under Settings for KP work.", E.AYANAMSA_NAMES[opts.ayanamsa])}>
        <Field label="House system"><Select value={system} onChange={setSystem} options={Object.entries(E.HOUSE_SYSTEM_NAMES) as [E.HouseSystem, string][]} /></Field>
      </ViewHead>
      <div className="grid two wide">
        <Card title="Planets" flush>
          <table className="data"><thead><tr><th>Body</th><th>Longitude</th><th className="num">House</th>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => (<tr key={r.id}><td><b>{grahaName(r.id, display)}</b></td><td className="mono">{E.formatLon(r.lon, 0)}</td><td className="num">{r.id === "Lagna" ? "" : cuspHouse(r.lon)}</td>{lords(r.lon).map((l, i) => <td key={i}>{E.GRAHA_ABBR[l]}</td>)}</tr>))}</tbody></table>
        </Card>
        <Card title="House cusps" note={E.HOUSE_SYSTEM_NAMES[system]} flush>
          <table className="data"><thead><tr><th>Cusp</th><th>Longitude</th>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{cusps.map((c, i) => (<tr key={i}><td><b>{i + 1}</b></td><td className="mono">{E.formatLon(c, 0)}</td>{lords(c).map((l, k) => <td key={k}>{E.GRAHA_ABBR[l]}</td>)}</tr>))}</tbody></table>
        </Card>
        <Card title="Occupants of each planet's star and subs" flush>
          <table className="data"><thead><tr><th>Planet</th><th>In its star</th><th>In its sub</th><th>In its prati-sub</th></tr></thead>
            <tbody>{E.GRAHAS.map((g) => (<tr key={g}><td><b>{grahaName(g, display)}</b></td>{[0, 1, 2].map((lv) => <td key={lv}>{occupantsOf(lv).find((x) => x.g === g)!.list.join(" ") || "—"}</td>)}</tr>))}</tbody></table>
        </Card>
        <Card title="Prasna number" note="Find the prasna lagna from a number chosen by the querent">
          <div className="row">
            <Field label="Scheme"><Select value={scheme} onChange={(v) => setScheme(v as 108 | 249 | 1800)} options={[[108, "1–108 (rasi and navamsa)"], [249, "1–249 (KP sub)"], [1800, "1–1800 (all sixteen vargas)"]]} /></Field>
            <Field label="Number"><input type="number" min={1} max={scheme} style={{ width: 100 }} value={prasna} onChange={(e) => setPrasna(Number(e.target.value) || 1)} /></Field>
          </div>
          <dl className="kv" style={{ marginTop: 12 }}>
            <dt>Prasna lagna</dt><dd className="mono">{E.formatLon(pl, 0)} <span className="muted">(middle of the division)</span></dd>
            <dt>Rasi · navamsa</dt><dd>{E.SIGNS[E.signOf(pl)]} · {E.SIGNS[E.varga(pl, 9, opts.varga).sign]}</dd>
            <dt>Star · sub</dt><dd>{E.NAKSHATRAS[E.nakshatraOf(pl)]} · {E.kpLords(pl, 2).join(" / ")}</dd>
          </dl>
        </Card>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- chakras

const SBC_TOP = [2, 3, 4, 5, 6, 7, 8];
const SBC_RIGHT = [9, 10, 11, 12, 13, 14, 15];
const SBC_BOTTOM = [16, 17, 18, 19, 20, -1, 21];
const SBC_LEFT = [22, 23, 24, 25, 26, 0, 1];
/** Outer ring of the Sarvatobhadra chakra: 28 nakshatras (Abhijit = -1) clockwise from the north-east corner. */
function sbcCell(r: number, c: number): number | null {
  if (r === 0 && c >= 1 && c <= 7) return SBC_TOP[c - 1];
  if (c === 8 && r >= 1 && r <= 7) return SBC_RIGHT[r - 1];
  if (r === 8 && c >= 1 && c <= 7) return SBC_BOTTOM[7 - c];
  if (c === 0 && r >= 1 && r <= 7) return SBC_LEFT[7 - r];
  return null;
}
const SBC_SIGNS: Record<string, number> = { "2,3": 1, "2,4": 2, "2,5": 3, "3,6": 4, "4,6": 5, "5,6": 6, "6,5": 7, "6,4": 8, "6,3": 9, "5,2": 10, "4,2": 11, "3,2": 0 };

export function ChakraView() {
  const { chart, display } = useApp();
  const [date, setDate] = useState(today);
  const tz = chart.birth.tz;
  const transit = useMemo(() => E.chartAt(jdOfDate(date, tz), chart.birth, chart.opts, "Transit"), [chart, date, tz]);
  const inNak = (c: E.Chart, nak: number) => E.GRAHAS.filter((g) => c.bodies[g].nakshatra === nak).map((g) => E.GRAHA_ABBR[g]);
  const ring = (ref: string) => ["Lagna", ...E.GRAHAS].map((id) => ({ label: chartLabel(id, display), sign: chart.bodies[id].sign, kind: (id === "Lagna" ? "lagna" : "graha") as "lagna" | "graha", title: ref }));
  return (
    <>
      <ViewHead title="Chakras" text="Sudarsana chakra reads the chart from the lagna, the Moon and the Sun together. Sarvatobhadra chakra places natal and transit planets on the nakshatra ring.">
        <Field label="Transit date"><DateField value={date} onChange={setDate} /></Field>
      </ViewHead>
      <div className="grid two">
        <Card title="Sudarsana chakra" note="The same placements with the lagna, the Moon and the Sun in turn as the first house">
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
            {(["Lagna", "Moon", "Sun"] as const).map((ref) => (<div key={ref} className="chart-card"><ChartSvg items={ring(ref)} lagnaSign={chart.bodies[ref].sign} style={display.style === "east" ? "south" : display.style} devanagari={display.lettering === "devanagari"} title={ref} subtitle="as first house" size={230} highlight={[chart.bodies[ref].sign]} /></div>))}
          </div>
          <table className="data" style={{ marginTop: 8 }}><thead><tr><th>Planet</th><th className="num">From lagna</th><th className="num">From Moon</th><th className="num">From Sun</th></tr></thead>
            <tbody>{E.GRAHAS.map((g) => (<tr key={g}><td><b>{grahaName(g, display)}</b></td>{(["Lagna", "Moon", "Sun"] as const).map((ref) => <td key={ref} className="num">{E.houseFrom(chart.bodies[ref].sign, chart.bodies[g].sign)}</td>)}</tr>))}</tbody></table>
        </Card>
        <Card title="Sarvatobhadra chakra" note="Outer ring of nakshatras and the ring of signs; natal planets in the accent colour, transit planets below them">
          <div className="card-body centre">
            <div className="sbc">
              {Array.from({ length: 81 }, (_, i) => {
                const r = Math.floor(i / 9);
                const c = i % 9;
                const nak = sbcCell(r, c);
                const sign = SBC_SIGNS[`${r},${c}`];
                if (nak !== null) {
                  const natal = nak >= 0 ? inNak(chart, nak) : [];
                  const tr = nak >= 0 ? inNak(transit, nak) : [];
                  return (<div key={i} className={`nak${natal.length || tr.length ? " has" : ""}`}><span>{nak >= 0 ? E.NAKSHATRAS[nak].slice(0, 6) : "Abhijit"}</span><b>{natal.join(" ")}</b><span className="muted">{tr.join(" ")}</span></div>);
                }
                if (sign !== undefined) return (<div key={i}><span className="accent">{E.SIGN_ABBR[sign]}</span><span className="muted">{["Lagna", ...E.GRAHAS].filter((id) => chart.bodies[id].sign === sign).map((id) => E.GRAHA_ABBR[id]).join(" ")}</span></div>);
                return <div key={i} />;
              })}
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- matching

export function MatchingView() {
  const { chart, charts, current, opts, display } = useApp();
  const [otherId, setOtherId] = useState(() => charts.find((c) => c.id !== current.id)?.id ?? "manual");
  const [role, setRole] = useState<"bride" | "groom">(current.gender === "male" ? "groom" : "bride");
  const [nak, setNak] = useState(0);
  const [pada, setPada] = useState(1);
  const other = charts.find((c) => c.id === otherId);
  const otherMoon = useMemo(() => (other ? E.computeChart(other, opts).bodies.Moon.lon : nak * E.NAK_SPAN + (pada - 0.5) * (E.NAK_SPAN / 4)), [other, opts, nak, pada]);
  const mine = chart.bodies.Moon.lon;
  const result = role === "bride" ? E.ashtakoota(mine, otherMoon) : E.ashtakoota(otherMoon, mine);
  const guna = role === "bride" ? E.gunaScore(mine, otherMoon) : E.gunaScore(otherMoon, mine);
  const describe = (lon: number) => tx("{0} pada {1}, {2}", E.NAKSHATRAS[E.nakshatraOf(lon)], E.padaOf(lon), signName(E.signOf(lon), display));
  return (
    <>
      <ViewHead title="Matching" text="Ashtakoota compatibility from the Moon's nakshatra and sign of the two people.">
        <Field label={tx("{0} is the", chart.birth.name)}><Select value={role} onChange={setRole} options={[["bride", "Bride"], ["groom", "Groom"]]} /></Field>
        <Field label="Other person"><Select value={otherId} onChange={setOtherId} options={[...charts.filter((c) => c.id !== current.id).map((c) => [c.id, c.name] as [string, string]), ["manual", "Enter a nakshatra"]]} /></Field>
        {!other ? (<><Field label="Nakshatra"><Select value={nak} onChange={setNak} options={E.NAKSHATRAS.map((x, i) => [i, x] as [number, string])} /></Field><Field label="Pada"><Select value={pada} onChange={setPada} options={[[1, "First"], [2, "Second"], [3, "Third"], [4, "Fourth"]]} /></Field></>) : null}
      </ViewHead>
      <div className="grid two">
        <Card title="Score">
          <div className="stats">
            <div className="stat"><span>Guna score</span><b>{guna.score} / 36</b><small className="muted">customary minimum 18</small></div>
            <div className="stat"><span>{role === "bride" ? "Bride" : "Groom"}</span><b>{chart.birth.name}</b><small className="muted">{describe(mine)}</small></div>
            <div className="stat"><span>{role === "bride" ? "Groom" : "Bride"}</span><b>{other?.name ?? "Entered star"}</b><small className="muted">{describe(otherMoon)}</small></div>
          </div>
        </Card>
        <Card title="The eight kootas" note={tx("Worked out koota by koota they add up to {0}. The guna score is read from the traditional table of the 36 star-and-sign groups, which can differ from this sum by a point or two.", fx(result.total))} flush>
          <table className="data"><thead><tr><th>Koota</th><th className="num">Score</th><th className="num">Out of</th><th style={{ width: "22%" }}></th><th>Basis</th></tr></thead>
            <tbody>{result.kootas.map((k) => (<tr key={k.name}><td><b>{k.name}</b></td><td className="num">{k.score}</td><td className="num">{k.max}</td><td><div className="bar"><i className={k.score === 0 ? "bad" : "good"} style={{ width: `${(k.score / k.max) * 100}%` }} /></div></td><td className="wrap muted">{k.note}</td></tr>))}</tbody></table>
        </Card>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- settings

export function SettingsView() {
  const { opts, setOpts, display, setDisplay, resetOptions } = useApp();
  const v = opts.varga;
  const setV = (patch: Partial<E.VargaOptions>) => setOpts({ varga: { ...v, ...patch } });
  const entries = <T extends string>(o: Record<T, string>) => Object.entries(o) as [T, string][];
  const moments: [number, string][] = [[0, "beginning"], [0.5, "middle"], [1, "end"]];
  return (
    <>
      <ViewHead title="Settings" text="Calculation options apply to every view at once. The defaults follow the reference desktop program's own default set.">
        <button className="btn" onClick={resetOptions}>Restore default calculation options</button>
      </ViewHead>
      <div className="grid two">
        <Card title="Zodiac and positions">
          <div className="row">
            <div className="grow"><Field label="Ayanamsa"><Select value={opts.ayanamsa} onChange={(x) => setOpts({ ayanamsa: x })} options={entries(E.AYANAMSA_NAMES)} /></Field></div>
            <Field label="Correction (degrees)"><input type="number" step="0.0001" style={{ width: 110 }} value={opts.ayanamsaCorrection} onChange={(e) => setOpts({ ayanamsaCorrection: Number(e.target.value) || 0 })} /></Field>
          </div>
          {opts.ayanamsa === "customStar" ? (() => {
            const star = opts.customStar;
            const named = Object.entries(E.STARS).find(([, x]) => x.ra === star.ra && x.dec === star.dec)?.[0] ?? "other";
            const num = (label: string, key: "ra" | "dec" | "pmRa" | "pmDec" | "lon", step: string) => (<Field label={label}><input type="number" step={step} style={{ width: 150 }} value={star[key]} onChange={(e) => setOpts({ customStar: { ...star, [key]: Number(e.target.value) || 0 } })} /></Field>);
            return (
              <div className="row" style={{ marginTop: 10 }}>
                <Field label="Star"><Select value={named} onChange={(x) => { if (x !== "other") setOpts({ customStar: { ...E.STARS[x], lon: star.lon } }); }} options={[...Object.keys(E.STARS).map((k) => [k, k] as [string, string]), ["other", "Other (enter its position)"]]} /></Field>
                {num("Held at sidereal longitude (°)", "lon", "0.0001")}
                {num("Right ascension, J2000 (°)", "ra", "0.000001")}
                {num("Declination, J2000 (°)", "dec", "0.000001")}
                {num("Proper motion in RA (mas/yr)", "pmRa", "0.01")}
                {num("Proper motion in Dec (mas/yr)", "pmDec", "0.01")}
                <Field label="Measured along"><Select value={star.solarPlane ? "plane" : "ecliptic"} onChange={(x) => setOpts({ customStar: { ...star, solarPlane: x === "plane" } })} options={[["ecliptic", "The ecliptic"], ["plane", "The plane of the solar system"]]} /></Field>
              </div>
            );
          })() : null}
          <div className="row" style={{ marginTop: 10 }}>
            <Field label="Positions"><Select value={opts.positions} onChange={(x) => setOpts({ positions: x })} options={[["true", "True (geometric)"], ["apparent", "Apparent (light-time and aberration)"]]} /></Field>
            <Field label="Nodes"><Select value={opts.nodes} onChange={(x) => setOpts({ nodes: x })} options={[["mean", "Mean nodes"], ["true", "True nodes"]]} /></Field>
            <Field label="Chara karakas"><Select value={opts.karakasMixed ? "mixed" : opts.karakas === 8 ? "8" : opts.putraWithMatri ? "7m" : "7"} onChange={(x) => setOpts({ karakas: x === "8" ? 8 : 7, putraWithMatri: x === "7m", karakasMixed: x === "mixed" })} options={[["8", "Eight (with Rahu)"], ["7", "Seven (no Pitri karaka)"], ["7m", "Seven (Putra karaka with Matri karaka)"], ["mixed", "Mixed: seven, or eight when two planets share a degree (Parasara)"]]} /></Field>
            <Field label="Exaltation of the nodes"><Select value={opts.nodesExaltedTaurusScorpio ? "ts" : "gs"} onChange={(x) => setOpts({ nodesExaltedTaurusScorpio: x === "ts" })} options={[["gs", "Rahu in Gemini, Ketu in Sagittarius"], ["ts", "Rahu in Taurus, Ketu in Scorpio"]]} /></Field>
          </div>
        </Card>
        <Card title="Sunrise, upagrahas and houses">
          <div className="row">
            <div className="grow"><Field label="Sunrise is when"><Select value={opts.sunrise} onChange={(x) => setOpts({ sunrise: x })} options={entries(E.RISE_DEFINITION_NAMES)} /></Field></div>
            <Field label="House system"><Select value={opts.houseSystem} onChange={(x) => setOpts({ houseSystem: x })} options={[["rasi", "Each rasi is a house"], ["nakshatraPada", "Equal houses on nakshatra padas"], ...entries(E.HOUSE_SYSTEM_NAMES)] as [E.HouseSystem | "rasi" | "nakshatraPada", string][]} /></Field>
            <Field label="A cusp is the"><Select value={opts.cuspIsMiddle ? "m" : "s"} onChange={(x) => setOpts({ cuspIsMiddle: x === "m" })} options={[["m", "middle of its house"], ["s", "start of its house"]]} /></Field>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <Field label="Gulika rises at the"><Select value={opts.gulikaAt} onChange={(x) => setOpts({ gulikaAt: x as E.UpagrahaMoment })} options={moments} /></Field>
            <Field label="Mandi rises at the"><Select value={opts.mandiAt} onChange={(x) => setOpts({ mandiAt: x as E.UpagrahaMoment })} options={moments} /></Field>
            <Field label="Kala and others rise at the"><Select value={opts.kalaAt} onChange={(x) => setOpts({ kalaAt: x as E.UpagrahaMoment })} options={moments} /></Field>
            <Field label="Gulika and Mandi use"><Select value={opts.gulikaInSaturnPortion ? "s" : "e"} onChange={(x) => setOpts({ gulikaInSaturnPortion: x === "s" })} options={[["s", "Saturn's portion"], ["e", "the eighth portion"]]} /></Field>
            <Field label="Vyatipata"><Select value={opts.vyatipataFromDhuma ? "d" : "c"} onChange={(x) => setOpts({ vyatipataFromDhuma: x === "d" })} options={[["c", "360° − Dhuma"], ["d", "Dhuma + 53°20′"]]} /></Field>
            <Field label="Special lagnas"><Select value={opts.continuousSpecialLagnas ? "c" : "t"} onChange={(x) => setOpts({ continuousSpecialLagnas: x === "c" })} options={[["t", "Traditional (from the Sun at sunrise)"], ["c", "Continuous (from the Sun at birth)"]]} /></Field>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <Field label="Weekday and hora change"><Select value={opts.weekdayAt6amLmt ? "lmt" : "rise"} onChange={(x) => setOpts({ weekdayAt6amLmt: x === "lmt" })} options={[["rise", "At sunrise (a hora is 1/24 of sunrise to sunrise)"], ["lmt", "At 6 a.m. local mean time (a hora is one hour)"]]} /></Field>
            <Field label="Mahakala hora starts at"><Select value={opts.mahakalaFromStandardTime ? "std" : "lmt"} onChange={(x) => setOpts({ mahakalaFromStandardTime: x === "std" })} options={[["lmt", "6 a.m. local mean time"], ["std", "6 a.m. standard time"]]} /></Field>
            <Field label="The sixteen kaalas are"><Select value={opts.kaalaEqualParts ? "16" : "8"} onChange={(x) => setOpts({ kaalaEqualParts: x === "16" })} options={[["8", "Eight parts of the day and eight of the night"], ["16", "Sixteen equal parts of day and night together"]]} /></Field>
          </div>
        </Card>
        <Card title="Combustion, planetary war and special degrees">
          <div className="row">
            <Field label="Combustion orbs"><Select value={opts.combustionOrbs} onChange={(x) => setOpts({ combustionOrbs: x })} options={[["six", "Six degrees for the five star planets"], ["suryaSiddhanta", "Surya Siddhanta (Moon 12°, Mars 17°, Mercury 14°, Jupiter 11°, Venus 10°, Saturn 15°)"]]} /></Field>
            <Field label="Retrograde Mercury and direct Venus"><Select value={opts.combustionRathRule ? "y" : "n"} onChange={(x) => setOpts({ combustionRathRule: x === "y" })} options={[["y", "Are never combust (Sanjay Rath)"], ["n", "Can be combust"]]} /></Field>
            <Field label="Planetary war"><Select value={opts.yuddhaRule} onChange={(x) => setOpts({ yuddhaRule: x })} options={[["longitude", "Any two grahas within 1°; the one ahead in longitude wins"], ["northern", "The five star planets within 1°; the northern one wins"]]} /></Field>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <Field label="Mrityu bhaga of the Moon"><Select value={opts.mrityuBhagaMoon} onChange={(x) => setOpts({ mrityuBhagaMoon: x })} options={[["saravali", "Saravali, Jataka Parijata, Sarvartha Chintamani"], ["phalaDeepika", "Phala Deepika, Brihat Prajapatya"]]} /></Field>
            <Field label="A mrityu bhaga of 19 means"><Select value={opts.mrityuBhagaRegion} onChange={(x) => setOpts({ mrityuBhagaRegion: x })} options={[["before", "The 19th degree: 18° to 19°"], ["around", "18°30′ to 19°30′"], ["after", "19° to 20°"]]} /></Field>
            <Field label="Pushkara bhagas"><Select value={opts.pushkaraBhaga} onChange={(x) => setOpts({ pushkaraBhaga: x })} options={[["jatakaParijata", "Jataka Parijata (one for each sign)"], ["patel", "C.S. Patel (one for each element)"]]} /></Field>
          </div>
        </Card>
        <Card title="Divisional chart definitions">
          <div className="grid" style={{ gap: 10 }}>
            <Field label="Hora (D-2)"><Select value={v.hora} onChange={(x) => setV({ hora: x })} options={entries(E.HORA_VARIANTS)} /></Field>
            <Field label="Drekkana (D-3)"><Select value={v.drekkana} onChange={(x) => setV({ drekkana: x })} options={entries(E.DREKKANA_VARIANTS)} /></Field>
            <div className="row">
              <Field label="Chaturthamsa (D-4)"><Select value={v.chaturthamsa} onChange={(x) => setV({ chaturthamsa: x })} options={[["parasara", "Traditional Parasara"], ["parivritti", "Parivritti (cyclical)"]]} /></Field>
              <Field label="Panchamsa (D-5)"><Select value={v.panchamsa} onChange={(x) => setV({ panchamsa: x })} options={[["parasara", "Standard"], ["parivritti", "Parivritti (cyclical)"]]} /></Field>
              <Field label="Ashtamsa (D-8)"><Select value={v.ashtamsa} onChange={(x) => setV({ ashtamsa: x })} options={[["regular", "Continuous, regular"], ["raman", "Dr. Raman's (tattva based)"]]} /></Field>
              <Field label="D-11"><Select value={v.rudramsa} onChange={(x) => setV({ rudramsa: x })} options={[["rath", "Rudramsa (zodiacal)"], ["raman", "Ekadasamsa (anti-zodiacal)"]]} /></Field>
            </div>
            <div className="row">
              {([["dwadasamsa", "Dwadasamsa (D-12)"], ["shodasamsa", "Shodasamsa (D-16)"], ["vimsamsa", "Vimsamsa (D-20)"], ["nakshatramsa", "Nakshatramsa (D-27)"]] as const).map(([k, label]) => (<Field key={k} label={label}><Select value={v[k]} onChange={(x) => setV({ [k]: x })} options={[["parasara", "Traditional Parasara"], ["evenReversal", "With even-sign reversal"]]} /></Field>))}
            </div>
            <Field label="Shashtyamsa (D-60)"><Select value={v.shashtyamsa} onChange={(x) => setV({ shashtyamsa: x })} options={entries(E.SHASHTYAMSA_VARIANTS)} /></Field>
            <div className="row">
              <Field label="Nava-navamsa (D-81)"><Select value={v.navanavamsa} onChange={(x) => setV({ navanavamsa: x })} options={entries(E.NAVANAVAMSA_VARIANTS)} /></Field>
              <Field label="Ashtottaramsa (D-108)"><Select value={v.ashtottaramsa} onChange={(x) => setV({ ashtottaramsa: x })} options={entries(E.ASHTOTTARAMSA_VARIANTS)} /></Field>
            </div>
            <Field label="Saptamsa (D-7)"><Select value={v.saptamsa} onChange={(x) => setV({ saptamsa: x })} options={entries(E.SAPTAMSA_VARIANTS)} /></Field>
            <Field label="Navamsa (D-9)"><Select value={v.navamsa} onChange={(x) => setV({ navamsa: x })} options={entries(E.NAVAMSA_VARIANTS)} /></Field>
            <Field label="Dasamsa (D-10)"><Select value={v.dasamsa} onChange={(x) => setV({ dasamsa: x })} options={entries(E.DASAMSA_VARIANTS)} /></Field>
            <Field label="Siddhamsa (D-24)"><Select value={v.siddhamsa} onChange={(x) => setV({ siddhamsa: x })} options={entries(E.SIDDHAMSA_VARIANTS)} /></Field>
            <Field label="Trimsamsa (D-30)"><Select value={v.trimsamsa} onChange={(x) => setV({ trimsamsa: x })} options={entries(E.TRIMSAMSA_VARIANTS)} /></Field>
          </div>
        </Card>
        <Card title="Display">
          <div className="row">
            <Field label="Language"><Select value={display.language === "ne" ? "ne" : "en"} onChange={(x) => setDisplay({ language: x })} options={[["en", "English"], ["ne", "नेपाली (देवनागरी)"]]} /></Field>
            <Field label="Chart style"><Select value={display.style} onChange={(x) => setDisplay({ style: x })} options={[["north", "Kundali (diamond, as in Nepal and North India)"], ["south", "South Indian (square of signs)"], ["east", "East Indian"]]} /></Field>
            <Field label="Letters in the charts"><Select value={display.lettering} onChange={(x) => setDisplay({ lettering: x })} options={[["latin", "English (Su, Mo, 1 to 12)"], ["devanagari", "Devanagari (सू, चं, १ to १२)"]]} /></Field>
            <Field label="Theme"><Select value={display.theme} onChange={(x) => setDisplay({ theme: x })} options={[["light", "Light"], ["dark", "Dark"]]} /></Field>
            <Field label="Calendar for dates"><Select value={display.calendar} onChange={(x) => setDisplay({ calendar: x })} options={[["ad", "Gregorian (A.D.)"], ["bs", "Bikram Sambat (B.S.)"]]} /></Field>
            <Field label="Names"><Select value={display.sanskritNames ? "s" : "e"} onChange={(x) => setDisplay({ sanskritNames: x === "s" })} options={[["e", "English (Sun, Aries)"], ["s", "Sanskrit (Surya, Mesha)"]]} /></Field>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <Field label="Arudha padas in charts" inline><input type="checkbox" checked={display.showArudha} onChange={(e) => setDisplay({ showArudha: e.target.checked })} /></Field>
            <Field label="Uranus, Neptune, Pluto" inline><input type="checkbox" checked={display.showOuter} onChange={(e) => setDisplay({ showOuter: e.target.checked })} /></Field>
            <Field label="Hora, ghati, sree and bhava lagnas" inline><input type="checkbox" checked={display.showSpecialLagnas} onChange={(e) => setDisplay({ showSpecialLagnas: e.target.checked })} /></Field>
            <Field label="Gulika and Mandi" inline><input type="checkbox" checked={display.showUpagrahas} onChange={(e) => setDisplay({ showUpagrahas: e.target.checked })} /></Field>
          </div>
          {display.calendar === "bs" ? <div className="muted" style={{ marginTop: 10 }}>{tx("Bikram Sambat dates for B.S. {0} to {1} follow the published calendars. Earlier and later years (back to {2}, on to {3}) are projected, since the official calendar of a year is published shortly before it begins; such dates are marked BS* and can be a day off.", E.BS_VERIFIED[0], E.BS_VERIFIED[1], E.BS_FIRST, E.BS_LAST)}</div> : null}
        </Card>
        <Card title="About the calculations">
          <div className="prose">
            <p>Planetary positions are computed in your browser with the MIT-licensed astronomy-engine library. Against Swiss Ephemeris they agree within about 1.5″ for the Sun, 5″ for the Moon and 5″ to 20″ for the planets over 1800–2030; the ascendant agrees within about 2.5″. After 2030 the difference grows because the future rate of the Earth's rotation is extrapolated differently.</p>
            <p>The atlas is built from GeoNames (CC BY 4.0): the world's cities above 15,000 people, and every populated place of Nepal with its local level, district and province. Time zone offsets, including daylight time, come from your browser's time zone database. Nothing you enter leaves this device.</p>
            <p>This is an independent work and is not affiliated with any other astrology program. Its calculations were compared with the output of Jagannatha Hora 8.0 by P.V.R. Narasimha Rao, whose default options it follows.</p>
          </div>
        </Card>
      </div>
    </>
  );
}
