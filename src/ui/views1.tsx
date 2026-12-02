/** Views that read the current chart: overview, divisional charts, basic tables, dasas, strengths, ashtakavarga, yogas. */
import { Fragment, useMemo, useState } from "react";
import * as E from "../engine";
import { Card, DateField, Field, Seg, Select, VARGA_OPTIONS, VargaChart, ViewHead, chartLabel, fx, grahaName, signName } from "./common";
import { ChartSvg } from "./ChartSvg";
import { tx } from "./i18n/translate";
import { fmtDate, fmtDateTime, fmtTime, useApp } from "./store";

const ALL_VARGAS = E.VARGAS.map((v) => v.n);
const nowJd = () => Date.now() / 86400000 + 2440587.5;
const SIGN = (s: number) => E.SIGN_ABBR[s];

// ---------------------------------------------------------------- overview

export function OverviewView() {
  const { chart, display, dasa } = useApp();
  const tz = chart.birth.tz;
  const p = chart.panchanga;
  const karakas = useMemo(() => E.charaKarakas(chart), [chart]);
  const combust = useMemo(() => E.combustion(chart), [chart]);
  const running = useMemo(() => E.runningPeriods(chart, E.dasaSystem("vimsottari"), dasa, nowJd(), 3), [chart, dasa]);
  const yogi = E.yogiPlanets(chart);
  const lagna = chart.bodies.Lagna;
  const moon = chart.bodies.Moon;
  return (
    <>
      <div className="stats" style={{ marginBottom: 16 }}>
        <div className="stat"><span>Lagna</span><b>{signName(lagna.sign, display)}</b><small className="muted">{E.formatLon(lagna.lon, 0)}</small></div>
        <div className="stat"><span>Moon</span><b>{signName(moon.sign, display)}</b><small className="muted">{E.NAKSHATRAS[moon.nakshatra]}, pada {moon.pada}</small></div>
        <div className="stat"><span>Tithi</span><b>{E.tithiName(p.tithi)}</b><small className="muted">{fx((1 - p.tithiElapsed) * 100, 0)}% left</small></div>
        <div className="stat"><span>Yoga · Karana</span><b>{E.YOGAS[p.yoga]}</b><small className="muted">{E.karanaName(p.karana)}</small></div>
        <div className="stat"><span>Weekday · Hora</span><b>{E.WEEKDAYS[p.weekday]}</b><small className="muted">{p.horaLord ? `${grahaName(p.horaLord, display)} hora` : "—"}</small></div>
        <div className="stat"><span>Vimsottari now</span><b>{running.map((r) => E.GRAHA_ABBR[r.lord] ?? r.lord).join(" / ") || "—"}</b><small className="muted">{running.length ? `until ${fmtDate(running[running.length - 1].end, tz)}` : ""}</small></div>
      </div>
      <div className="grid two">
        <Card title="Rasi and navamsa">
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center" }}>
            <VargaChart chart={chart} n={1} size={300} />
            <VargaChart chart={chart} n={9} size={300} />
          </div>
        </Card>
        <Card title="Moment">
          <dl className="kv">
            <dt>Sunrise · sunset</dt><dd>{fmtTime(p.sunrise, tz)} · {fmtTime(p.sunset, tz)} <span className="muted">({p.isDay ? "day" : "night"} birth)</span></dd>
            {p.horaLord && p.horaSign !== null ? <><dt>Hora lord</dt><dd>{grahaName(p.horaLord, display)} <span className="muted">(5-minute sign: {signName(p.horaSign, display)})</span></dd></> : null}
            {p.mahakalaHora && p.mahakalaHoraSign !== null ? <><dt>Mahakala hora</dt><dd>{grahaName(p.mahakalaHora, display)} <span className="muted">(5-minute sign: {signName(p.mahakalaHoraSign, display)})</span></dd></> : null}
            {p.kaalaLord ? <><dt>Kaala lord</dt><dd>{grahaName(p.kaalaLord, display)}{p.mahakalaKaalaLord ? <span className="muted"> (Mahakala: {grahaName(p.mahakalaKaalaLord, display)})</span> : null}</dd></> : null}
            {p.choghadiya ? <><dt>Choghadiya</dt><dd>{E.CHOGHADIYA_NAMES[p.choghadiya]} <span className="muted">({grahaName(p.choghadiya, display)})</span></dd></> : null}
            <dt>Ayanamsa</dt><dd>{E.formatDeg(chart.ayanamsaMean, 2)} <span className="muted">{E.AYANAMSA_NAMES[chart.opts.ayanamsa]}</span></dd>
            <dt>Julian day (UT)</dt><dd className="mono">{chart.jd.toFixed(5)}</dd>
            <dt>Nakshatra lord</dt><dd>{grahaName(E.nakshatraLord(moon.nakshatra), display)}</dd>
            <dt>Atmakaraka</dt><dd>{grahaName(karakas[0].graha, display)}</dd>
            <dt>Arudha lagna</dt><dd>{signName(E.bhavaArudhas(chart)[0], display)}</dd>
            <dt>Yogi · sahayogi · avayogi</dt><dd>{grahaName(yogi.yogi, display)} · {grahaName(yogi.sahayogi, display)} · {grahaName(yogi.avayogi, display)}</dd>
            <dt>Hora · ghati · sree lagna</dt><dd>{["HL", "GL", "SL"].map((id) => (chart.bodies[id] ? E.formatLon(chart.bodies[id].lon, 0) : "—")).join(" · ")}</dd>
            {chart.birth.notes ? <><dt>Notes</dt><dd>{chart.birth.notes}</dd></> : null}
          </dl>
        </Card>
      </div>
      <div style={{ height: 16 }} />
      <Card title="Planets" flush>
        <table className="data">
          <thead><tr><th>Body</th><th>Longitude</th><th>Nakshatra</th><th>Star lord</th><th>Navamsa</th><th>House</th><th>Dignity</th><th>Karaka</th><th>State</th></tr></thead>
          <tbody>
            {["Lagna", ...E.GRAHAS].map((id) => {
              const b = chart.bodies[id];
              const g = id as E.Graha;
              const k = karakas.find((x) => x.graha === id);
              const c = combust.find((x) => x.graha === id);
              return (
                <tr key={id}>
                  <td><b>{grahaName(id, display)}</b></td>
                  <td className="mono">{E.formatLon(b.lon)}</td>
                  <td>{E.NAKSHATRAS[b.nakshatra]} {b.pada}</td>
                  <td>{grahaName(E.nakshatraLord(b.nakshatra), display)}</td>
                  <td>{SIGN(E.signIn(chart, id, 9))}</td>
                  <td className="num">{id === "Lagna" ? "" : E.houseOf(chart, id)}</td>
                  <td>{id === "Lagna" ? "" : E.DIGNITY_LABEL[E.dignity(chart, g)]}</td>
                  <td>{k ? k.abbr : ""}</td>
                  <td>{[b.retrograde && id !== "Rahu" && id !== "Ketu" && id !== "Lagna" ? "retrograde" : "", c?.combust ? "combust" : ""].filter(Boolean).join(", ")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------- divisional charts

export function ChartsView() {
  const { chart, display, opts } = useApp();
  const [custom, setCustom] = useState<E.CustomVarga>({ n: 9, cyclical: true, base: "sign", start: "base", reverseEven: false });
  const [sub, setSub] = useState<[number, number]>([9, 12]);
  const [focus, setFocus] = useState<number | null>(null);
  const ids = ["Lagna", ...E.GRAHAS];
  const derived = (f: (lon: number) => number) => ids.map((id) => ({ label: chartLabel(id, display), sign: f(chart.bodies[id].lon), kind: (id === "Lagna" ? "lagna" : id === "Rahu" || id === "Ketu" ? "node" : "graha") as "lagna" | "node" | "graha" }));
  const customItems = derived((lon) => E.customVarga(lon, custom).sign);
  const subItems = derived((lon) => E.subVarga(lon, sub[0], sub[1], opts.varga).sign);
  return (
    <>
      <ViewHead title="Divisional charts" text="The twenty-three vargas of the chart. Click a chart to enlarge it. Variants of each varga are chosen under Settings." />
      {focus !== null ? (
        <Card title={`${E.vargaName(focus)} (D-${focus})`} note={E.VARGAS.find((v) => v.n === focus)?.theme} actions={<button className="btn small" onClick={() => setFocus(null)}>Close</button>}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
            <VargaChart chart={chart} n={focus} size={440} />
            <table className="data" style={{ width: "auto" }}>
              <thead><tr><th>Body</th><th>Sign</th><th>Divisional longitude</th><th>Dignity</th></tr></thead>
              <tbody>{ids.map((id) => (<tr key={id}><td><b>{grahaName(id, display)}</b></td><td>{signName(E.signIn(chart, id, focus), display)}</td><td className="mono">{E.formatLon(E.lonIn(chart, id, focus), 0)}</td><td>{id === "Lagna" ? "" : E.DIGNITY_LABEL[E.dignity(chart, id as E.Graha, focus)]}</td></tr>))}</tbody>
            </table>
          </div>
        </Card>
      ) : null}
      <div style={{ height: focus !== null ? 16 : 0 }} />
      <div className="grid charts">
        {E.VARGAS.map((v) => (
          <div key={v.n} className="card" style={{ cursor: "pointer" }} onClick={() => { setFocus(v.n); document.querySelector(".content")?.scrollTo({ top: 0, behavior: "smooth" }); }}>
            <VargaChart chart={chart} n={v.n} size={250} caption={v.theme} />
          </div>
        ))}
      </div>
      <div style={{ height: 16 }} />
      <div className="grid two">
        <Card title="Custom divisional chart" note="D-n for research, cyclical or with a mapping rule">
          <div className="row" style={{ marginBottom: 10 }}>
            <Field label="Divisions per sign (1–300)"><input type="number" min={1} max={300} style={{ width: 90 }} value={custom.n} onChange={(e) => setCustom({ ...custom, n: Math.max(1, Math.min(300, Number(e.target.value) || 1)) })} /></Field>
            <Field label="Cyclical (parivritti)" inline><input type="checkbox" checked={custom.cyclical} onChange={(e) => setCustom({ ...custom, cyclical: e.target.checked })} /></Field>
            {!custom.cyclical ? (<>
              <Field label="Base"><Select value={custom.base} onChange={(v) => setCustom({ ...custom, base: v })} options={[["aries", "Aries always"], ["sign", "The sign in question"]]} /></Field>
              <Field label="Mapping starts from"><Select value={custom.start} onChange={(v) => setCustom({ ...custom, start: v })} options={Object.entries(E.CUSTOM_START_LABELS) as [E.CustomStart, string][]} /></Field>
              <Field label="Count from the end in even signs" inline><input type="checkbox" checked={custom.reverseEven} onChange={(e) => setCustom({ ...custom, reverseEven: e.target.checked })} /></Field>
            </>) : null}
          </div>
          <div className="card-body centre"><ChartSvg items={customItems} lagnaSign={customItems[0].sign} style={display.style} devanagari={display.lettering === "devanagari"} title={`D-${custom.n}`} subtitle="custom" size={300} /></div>
        </Card>
        <Card title="Sub-divisional chart" note="D-m × n: the D-n of the divisional longitudes in D-m">
          <div className="row" style={{ marginBottom: 10 }}>
            <Field label="D-m"><Select value={sub[0]} onChange={(v) => setSub([v, sub[1]])} options={VARGA_OPTIONS(ALL_VARGAS.filter((n) => n > 1 && n < 81))} /></Field>
            <Field label="D-n"><Select value={sub[1]} onChange={(v) => setSub([sub[0], v])} options={VARGA_OPTIONS(ALL_VARGAS.filter((n) => n > 1 && n < 81))} /></Field>
          </div>
          <div className="card-body centre"><ChartSvg items={subItems} lagnaSign={subItems[0].sign} style={display.style} devanagari={display.lettering === "devanagari"} title={`D-${sub[0]}×${sub[1]}`} subtitle="sub-divisional" size={300} /></div>
        </Card>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- basics

const KIND_LABEL: Record<E.BodyKind, string> = { lagna: "Lagna", graha: "Grahas", outer: "Outer planets", specialLagna: "Special lagnas", upagraha: "Upagrahas", sphuta: "Sensitive points" };
type BasicsTab = "longitudes" | "vargas" | "relations" | "aspects" | "jaimini" | "states" | "taras" | "sahamas";

export function BasicsView() {
  const { chart, display } = useApp();
  const [tab, setTab] = useState<BasicsTab>("longitudes");
  const [n, setN] = useState(1);
  const rel = (v: number) => (v > 0 ? <span className="good">friend</span> : v < 0 ? <span className="bad">enemy</span> : <span className="muted">neutral</span>);
  const comp = (v: number) => <span className={v > 0 ? "good" : v < 0 ? "bad" : "muted"}>{E.DIGNITY_LABEL[E.relationDignity(v)]}</span>;
  const lagnaSign = E.signIn(chart, "Lagna", n);
  return (
    <>
      <ViewHead title="Basics" text="Longitudes and the factors derived directly from them.">
        <Seg value={tab} onChange={setTab} options={[["longitudes", "Longitudes"], ["vargas", "Vargas"], ["relations", "Relationships"], ["aspects", "Aspects"], ["jaimini", "Karakas & arudhas"], ["states", "States"], ["taras", "Taras"], ["sahamas", "Sahamas"]]} />
        {["relations", "aspects", "jaimini", "states"].includes(tab) ? <Field label="Chart"><Select value={n} onChange={setN} options={VARGA_OPTIONS(ALL_VARGAS)} /></Field> : null}
      </ViewHead>
      {tab === "longitudes" ? (
        <div className="grid two">
          {(Object.keys(KIND_LABEL) as E.BodyKind[]).filter((k) => k !== "lagna").map((kind) => (
            <Card key={kind} title={KIND_LABEL[kind]} flush>
              <table className="data">
                <thead><tr><th>Body</th><th>Longitude</th><th>Nakshatra</th>{kind === "graha" || kind === "outer" ? <><th className="num">Latitude</th><th className="num">Speed °/day</th></> : null}</tr></thead>
                <tbody>
                  {(kind === "graha" ? [chart.bodies.Lagna] : []).concat(Object.values(chart.bodies).filter((b) => b.kind === kind)).map((b) => (
                    <tr key={b.id}><td><b>{grahaName(b.name, display)}</b></td><td className="mono">{E.formatLon(b.lon)}</td><td>{E.NAKSHATRAS[b.nakshatra]} {b.pada}</td>{kind === "graha" || kind === "outer" ? <><td className="num">{b.kind === "lagna" ? "" : E.formatDeg(b.lat)}</td><td className={`num${b.speed < 0 ? " bad" : ""}`}>{b.kind === "lagna" ? "" : b.speed.toFixed(4)}</td></> : null}</tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ))}
        </div>
      ) : null}
      {tab === "vargas" ? (
        <Card title="Signs occupied in all vargas" note="Vargottama positions (same sign as in the rasi chart) are marked" flush>
          <table className="data">
            <thead><tr><th>Varga</th>{["Lagna", ...E.GRAHAS].map((id) => <th key={id}>{E.GRAHA_ABBR[id]}</th>)}</tr></thead>
            <tbody>{E.VARGAS.map((v) => (<tr key={v.n}><td><b>D-{v.n}</b> <span className="muted">{v.name}</span></td>{["Lagna", ...E.GRAHAS].map((id) => { const s = E.signIn(chart, id, v.n); return <td key={id} className={v.n > 1 && s === chart.bodies[id].sign ? "accent" : ""}>{SIGN(s)}</td>; })}</tr>))}
              <tr><td><b>D-150</b> <span className="muted">Nadyamsa</span></td>{["Lagna", ...E.GRAHAS].map((id) => { const nd = E.nadyamsaOf(chart.bodies[id].lon); return <td key={id} title={nd.name}>{nd.number}</td>; })}</tr>
            </tbody>
          </table>
        </Card>
      ) : null}
      {tab === "vargas" ? (
        <>
          <div style={{ height: 16 }} />
          <Card title="Nadyamsa (D-150)" note="Non-uniform division of Chandra Kala Nadi; counted forward in movable signs, backward in fixed signs and from the 76th in dual signs" flush>
            <table className="data">
              <thead><tr><th>Body</th><th className="num">Number</th><th>Name (Deva Keralam)</th><th>Name (C.G. Rajan)</th><th>Half</th><th className="num">Uniform division</th></tr></thead>
              <tbody>{["Lagna", ...E.GRAHAS].map((id) => { const lon = chart.bodies[id].lon; const nd = E.nadyamsaOf(lon); const u = E.nadyamsaOf(lon, true); return (<tr key={id}><td><b>{grahaName(id, display)}</b></td><td className="num">{nd.number}</td><td>{nd.name}</td><td>{E.nadyamsaOf(lon, false, true).name}</td><td>{nd.secondHalf ? "second" : "first"}</td><td className="num">{u.number} <span className="muted">{u.name}</span></td></tr>); })}</tbody>
            </table>
          </Card>
        </>
      ) : null}
      {tab === "relations" ? (
        <div className="grid two wide">
          <Card title="Compound relationships" note="Row planet's attitude towards the column planet" flush>
            <table className="data"><thead><tr><th></th>{E.SEVEN.map((g) => <th key={g}>{E.GRAHA_ABBR[g]}</th>)}</tr></thead>
              <tbody>{E.SEVEN.map((g) => { const rows = E.relationships(chart, g, n); return (<tr key={g}><td><b>{grahaName(g, display)}</b></td>{E.SEVEN.map((o) => <td key={o}>{o === g ? "·" : comp(rows.find((r) => r.graha === o)!.compound)}</td>)}</tr>); })}</tbody></table>
          </Card>
          <Card title="Natural and temporary" flush>
            <table className="data"><thead><tr><th>Planet</th><th>Towards</th><th>Natural</th><th>Temporary</th></tr></thead>
              <tbody>{E.SEVEN.flatMap((g) => E.relationships(chart, g, n).map((r, i) => (<tr key={g + r.graha}><td>{i === 0 ? <b>{grahaName(g, display)}</b> : ""}</td><td>{grahaName(r.graha, display)}</td><td>{rel(r.natural)}</td><td>{rel(r.temporary)}</td></tr>)))}</tbody></table>
          </Card>
          <Card title="Dignity and marana karaka sthana" flush>
            <table className="data"><thead><tr><th>Planet</th><th>Sign</th><th>Dignity</th><th>Houses owned</th><th></th></tr></thead>
              <tbody>{E.GRAHAS.map((g) => { const mk = E.maranaKarakaSthana(chart, n).find((m) => m.graha === g); return (<tr key={g}><td><b>{grahaName(g, display)}</b></td><td>{signName(E.signIn(chart, g, n), display)}</td><td>{E.DIGNITY_LABEL[E.dignity(chart, g, n)]}</td><td>{E.ownSigns(g).map((s) => E.houseFrom(lagnaSign, s)).join(", ")}</td><td>{mk ? <span className="pill bad">{tx("marana karaka sthana (house {0})", mk.house)}</span> : ""}</td></tr>); })}</tbody></table>
          </Card>
        </div>
      ) : null}
      {tab === "aspects" ? (
        <div className="grid two">
          <Card title="Planetary aspect evaluation" note="Parasara's sphuta drishti in virupas; 60 is a full aspect" flush>
            <table className="data"><thead><tr><th>From ↓ on →</th>{["Lagna", ...E.GRAHAS].map((id) => <th key={id} className="num">{E.GRAHA_ABBR[id]}</th>)}</tr></thead>
              <tbody>{E.aspectTable(chart, n).map((r) => (<tr key={r.from}><td><b>{grahaName(r.from, display)}</b></td>{["Lagna", ...E.GRAHAS].map((id) => <td key={id} className="num" style={{ opacity: r.values[id] ? 0.35 + (r.values[id] / 60) * 0.65 : 0.25 }}>{id === r.from ? "·" : fx(r.values[id], 0)}</td>)}</tr>))}</tbody></table>
          </Card>
          <Card title="Graha and rasi drishti" flush>
            <table className="data"><thead><tr><th>Planet</th><th>In</th><th>Graha drishti on</th><th>Rasi drishti on</th></tr></thead>
              <tbody>{E.GRAHAS.map((g) => (<tr key={g}><td><b>{grahaName(g, display)}</b></td><td>{SIGN(E.signIn(chart, g, n))}</td><td>{E.grahaDrishtiSigns(chart, g, n).map(SIGN).join(" ")}</td><td>{E.rasiDrishti(E.signIn(chart, g, n)).map(SIGN).join(" ")}</td></tr>))}</tbody></table>
          </Card>
          <Card title="Argala on each house" note="Intervention from the 2nd, 4th, 11th and 5th; obstruction from the 12th, 10th, 3rd and 9th" flush>
            <table className="data"><thead><tr><th>House</th><th>Sign</th><th>Argala</th><th>Virodha argala</th></tr></thead>
              <tbody>{Array.from({ length: 12 }, (_, i) => { const s = (lagnaSign + i) % 12; const a = E.argalas(chart, s, n); return (<tr key={i}><td>{i + 1}</td><td>{SIGN(s)}</td><td className="wrap">{a.filter((x) => x.planets.length).map((x) => `${E.ordinal(x.house)}: ${x.planets.map((p) => E.GRAHA_ABBR[p]).join(" ")}${x.effective ? "" : " (obstructed)"}`).join("; ") || "—"}</td><td className="wrap">{a.filter((x) => x.obstructing.length).map((x) => `on ${E.ordinal(x.house)}: ${x.obstructing.map((p) => E.GRAHA_ABBR[p]).join(" ")}`).join("; ") || "—"}</td></tr>); })}</tbody></table>
          </Card>
        </div>
      ) : null}
      {tab === "jaimini" ? (
        <div className="grid two">
          <Card title="Chara karakas" note={`${chart.opts.karakas}-karaka scheme; the nodes are measured from the end of the sign`} flush>
            <table className="data"><thead><tr><th>Karaka</th><th>Planet</th><th className="num">Degrees advanced</th></tr></thead>
              <tbody>{E.charaKarakas(chart).map((k) => (<tr key={k.abbr}><td><b>{k.abbr}</b> <span className="muted">{k.karaka} karaka</span></td><td>{grahaName(k.graha, display)}</td><td className="num">{E.formatDeg(k.advancement)}</td></tr>))}</tbody></table>
          </Card>
          <Card title="Arudha padas of houses" note="With Parasara's exceptions (pada in the house or the 7th from it)" flush>
            <table className="data"><thead><tr><th>House</th><th>From lagna</th><th>From Moon</th><th>From Sun</th><th>Varnada</th></tr></thead>
              <tbody>{(() => { const a = E.bhavaArudhas(chart, n); const m = E.bhavaArudhas(chart, n, E.signIn(chart, "Moon", n)); const s = E.bhavaArudhas(chart, n, E.signIn(chart, "Sun", n)); const v = E.varnadas(chart); return a.map((x, i) => (<tr key={i}><td><b>{E.ARUDHA_LABELS[i]}</b> <span className="muted">house {i + 1}</span></td><td>{signName(x, display)}</td><td>{SIGN(m[i])}</td><td>{SIGN(s[i])}</td><td>{v.length ? SIGN(v[i]) : "—"}</td></tr>)); })()}</tbody></table>
          </Card>
          <Card title="Graha arudhas" note="The image of each planet for each sign it owns; for a planet with two signs the one from the stronger sign is the principal arudha" flush>
            <table className="data"><thead><tr><th>Planet</th><th>Owned sign</th><th>Arudha</th></tr></thead>
              <tbody>{E.grahaArudhas(chart, n).map((r, i) => (<tr key={i}><td><b>{grahaName(r.graha, display)}</b></td><td>{SIGN(r.own)}</td><td>{r.principal ? <b>{signName(r.pada, display)}</b> : <span className="muted">{signName(r.pada, display)}</span>}</td></tr>))}</tbody></table>
          </Card>
          <Card title="Brahma, Rudra and Maheswara" note="On the rasi chart">
            <dl className="kv">{(() => { const r = E.brahmaRudraMaheswara(chart); return (<><dt>Brahma</dt><dd>{grahaName(r.brahma, display)}</dd><dt>Rudra</dt><dd>{grahaName(r.rudra, display)}</dd><dt>Maheswara</dt><dd>{grahaName(r.maheswara, display)}</dd></>); })()}</dl>
          </Card>
        </div>
      ) : null}
      {tab === "states" ? (
        <div className="grid two">
          <div style={{ gridColumn: "1 / -1" }}><Card title="Avasthas" note="Age and activity are read in the rasi chart, alertness and mood in the chart chosen above. A planet can be in several moods at once. The strength of the activity depends on the first syllable of the native's name, so it is given for each of the five sound groups." flush>
            <table className="data"><thead><tr><th>Planet</th><th>Age</th><th>Alertness</th><th>Mood</th><th>Activity</th><th>Strength for sounds 1 to 5</th></tr></thead>
              <tbody>{E.avasthas(chart, n).map((a) => (<tr key={a.graha}><td><b>{grahaName(a.graha, display)}</b></td><td>{a.age}</td><td>{a.alertness}</td><td className="wrap">{a.moods.join(", ") || "—"}</td><td>{a.activity}</td><td className="muted">{a.intensities.map((x) => x.split(" ")[0]).join(" · ")}</td></tr>))}</tbody></table>
          </Card></div>
          <Card title="Combustion and planetary war" note={`${chart.opts.combustionOrbs === "suryaSiddhanta" ? "Orbs of the Surya Siddhanta" : "One orb of six degrees for the five star planets"}${chart.opts.combustionRathRule ? "; a retrograde Mercury and a direct Venus are not combust" : ""}. War: ${chart.opts.yuddhaRule === "northern" ? "the five star planets within a degree, the northern one wins" : "any two grahas within a degree, the one ahead in longitude wins"}. Both rules can be changed in Settings.`} flush>
            <table className="data"><thead><tr><th>Planet</th><th className="num">From the Sun</th><th className="num">Orb</th><th></th></tr></thead>
              <tbody>{E.combustion(chart).map((c) => (<tr key={c.graha}><td><b>{grahaName(c.graha, display)}</b></td><td className="num">{E.formatDeg(c.distance)}</td><td className="num">{c.orb}°</td><td>{c.combust ? <span className="pill bad">combust</span> : ""}</td></tr>))}
                {E.grahaYuddha(chart).map((w, i) => (<tr key={`w${i}`}><td colSpan={4}>War between {w.a} and {w.b} ({E.formatDeg(w.separation)} apart): <b>{w.winner}</b> wins</td></tr>))}</tbody></table>
          </Card>
          <Card title="Mrityu bhaga" note="Distance from the centre of the fatal degree of the occupied sign; the houses use the lagna's degrees" flush>
            <table className="data"><thead><tr><th>Body</th><th className="num">Fatal degree</th><th className="num">Distance</th><th></th></tr></thead>
              <tbody>{E.mrityuBhaga(chart).map((m) => (<tr key={m.id}><td><b>{m.id}</b></td><td className="num">{m.degree}°</td><td className="num">{E.formatDeg(Math.abs(m.distance))}</td><td>{m.within ? <span className="pill bad">within</span> : ""}</td></tr>))}</tbody></table>
          </Card>
          <Card title="Pushkara and fatal divisions" note="Distance from the centre of the pushkara bhaga of the occupied sign" flush>
            <table className="data"><thead><tr><th>Body</th><th>Pushkara navamsa</th><th>Pushkara bhaga</th><th className="num">Distance</th></tr></thead>
              <tbody>{E.pushkara(chart).map((x) => (<tr key={x.id}><td><b>{x.id}</b></td><td>{x.navamsa ? <span className="pill good">yes</span> : ""}</td><td>{x.bhaga ? <span className="pill good">yes</span> : ""}</td><td className="num">{E.formatDeg(x.distance)}</td></tr>))}
</tbody></table>
          </Card>
          <Card title="64th navamsa and 22nd drekkana" note="Counted from the lagna and from the Moon; the drekkana in each of its definitions" flush>
            <table className="data"><thead><tr><th>From</th><th>Division</th><th>Sign</th><th>Lord</th></tr></thead>
              <tbody>{E.maliciousDivisions(chart).map((x) => (<tr key={x.from + x.division}><td>{x.from === "Lagna" ? "Lagna" : "Moon"}</td><td>{x.division}</td><td><b>{signName(x.sign, display)}</b></td><td>{x.lords.map((g) => grahaName(g, display)).join(" and ")}</td></tr>))}</tbody></table>
          </Card>
        </div>
      ) : null}
      {tab === "taras" ? (
        <div className="grid two">
          {(["Moon", "Lagna"] as const).map((ref) => (
            <Card key={ref} title={`Nava taras from the ${ref === "Moon" ? "Moon" : "lagna"}`} flush>
              <table className="data"><thead><tr><th>Planet</th><th>Nakshatra</th><th>Tara</th></tr></thead>
                <tbody>{E.GRAHAS.map((g) => { const t = E.taraOf(chart.bodies[g].nakshatra, chart.bodies[ref].nakshatra); return (<tr key={g}><td><b>{grahaName(g, display)}</b></td><td>{E.NAKSHATRAS[chart.bodies[g].nakshatra]}</td><td className={[2, 4, 6].includes(t) ? "bad" : "good"}>{E.TARA_NAMES[t]}</td></tr>); })}</tbody></table>
            </Card>
          ))}
          {(["Moon", "Lagna"] as const).map((ref) => (
            <Card key={`s${ref}`} title={`Special nakshatras from the ${ref === "Moon" ? "Moon" : "lagna"}`} note="Counted on 28 stars, Abhijit included" flush>
              <table className="data"><thead><tr><th>Tara</th><th>Of</th><th>Nakshatra</th><th>Lord</th><th>Occupied by</th></tr></thead>
                <tbody>{E.specialTaras(chart, ref).map((t) => (<tr key={t.name}><td><b>{t.name}</b></td><td className="muted">{t.meaning}</td><td>{t.starName}</td><td>{grahaName(t.lord, display)}</td><td>{t.occupants.join(", ")}</td></tr>))}</tbody></table>
            </Card>
          ))}
        </div>
      ) : null}
      {tab === "sahamas" ? (
        <Card title="Sahamas" note="The thirty-six Tajaka sensitive points; formulas are reversed for night births where tradition says so" flush>
          <table className="data"><thead><tr><th>Sahama</th><th>Signifies</th><th>Longitude</th><th>Nakshatra</th></tr></thead>
            <tbody>{E.sahamas(chart).map((s) => (<tr key={s.name}><td><b>{s.name}</b></td><td>{s.meaning}</td><td className="mono">{E.formatLon(s.lon, 0)}</td><td>{E.NAKSHATRAS[E.nakshatraOf(s.lon)]}</td></tr>))}</tbody></table>
        </Card>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------- dasas

function PeriodRows({ system, parent, depth, open, toggle, now, tz }: { system: E.DasaSystem; parent: E.Period[]; depth: number; open: Set<string>; toggle: (k: string) => void; now: number; tz: number }) {
  const { chart, dasa } = useApp();
  return (
    <>
      {parent.map((p) => {
        const key = `${p.path.join(">")}@${p.start.toFixed(3)}`;
        const isOpen = open.has(key);
        const current = now >= p.start && now < p.end;
        const days = p.end - p.start;
        return (
          <Fragment key={key}>
            <tr className={`clickable${current ? " is-current" : ""}`} onClick={() => depth < 5 && toggle(key)}>
              <td style={{ paddingLeft: 10 + depth * 20 }}>
                <span className="tree-toggle">{depth < 5 ? (isOpen ? "▾" : "▸") : ""}</span> <b>{p.lord}</b> <span className="muted">{depth > 0 ? p.path.slice(0, -1).map((x) => E.GRAHA_ABBR[x] ?? x.slice(0, 3)).join("/") : ""}</span>
              </td>
              <td className="mono">{fmtDateTime(p.start, tz, false)}</td>
              <td className="mono">{fmtDateTime(p.end, tz, false)}</td>
              <td className="num">{days >= 365 ? `${(days / 365.2422).toFixed(2)} y` : days >= 2 ? `${days.toFixed(1)} d` : `${(days * 24).toFixed(1)} h`}</td>
            </tr>
            {isOpen ? <PeriodRows system={system} parent={system.sub(chart, p, dasa)} depth={depth + 1} open={open} toggle={toggle} now={now} tz={tz} /> : null}
          </Fragment>
        );
      })}
    </>
  );
}

export function DasaView() {
  const { chart, dasa, setDasa, display } = useApp();
  const [id, setId] = useState("vimsottari");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [when, setWhen] = useState(() => new Date().toISOString().slice(0, 10));
  const system = E.dasaSystem(id);
  const tz = chart.birth.tz;
  const periods = useMemo(() => system.periods(chart, dasa), [system, chart, dasa]);
  const [y, m, d] = when.split("-").map(Number);
  const target = E.julianDay(y || 2000, m || 1, d || 1, 12) - tz / 24;
  const running = useMemo(() => E.runningPeriods(chart, system, dasa, target, 6), [chart, system, dasa, target]);
  const toggle = (k: string) => setOpen((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  return (
    <>
      <ViewHead title="Dasas" text={system.note}>
        <Field label="Dasa system"><select value={id} onChange={(e) => { setId(e.target.value); setOpen(new Set()); }}>{(["Nakshatra", "Rasi", "Other"] as const).map((g) => (<optgroup key={g} label={`${g} dasas`}>{E.DASA_SYSTEMS.filter((s) => s.group === g).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>))}</select></Field>
        <Field label="Definition of a year"><Select value={dasa.year} onChange={(v) => setDasa({ year: v })} options={Object.entries(E.YEAR_TYPE_NAMES) as [E.YearType, string][]} /></Field>
        {dasa.year === "custom" ? <Field label="Days in a year"><input type="number" step="0.0001" style={{ width: 100 }} value={dasa.customYearDays} onChange={(e) => setDasa({ customYearDays: Number(e.target.value) || 360 })} /></Field> : null}
        {system.group === "Nakshatra" || id === "rasiBhuktaVimsottari" ? <Field label="Starting point"><Select value={dasa.seed} onChange={(v) => setDasa({ seed: v })} options={E.DASA_SEEDS.filter(([k]) => chart.bodies[k] || ["Utpanna", "Kshema", "Aadhana"].includes(k))} /></Field> : null}
        {id === "kalachakra" ? (<><Field label="Method"><Select value={dasa.kalachakraMethod} onChange={(v) => setDasa({ kalachakraMethod: v })} options={E.KALACHAKRA_METHODS} /></Field><Field label="Rohini's 4th quarter"><Select value={dasa.kalachakraRohini4Leo ? "leo" : "cancer"} onChange={(v) => setDasa({ kalachakraRohini4Leo: v === "leo" })} options={[["leo", "Leo navamsa"], ["cancer", "Cancer navamsa"]]} /></Field></>) : null}
        {system.group === "Nakshatra" && !["kalachakra", "yogini", "shattrimsa"].includes(id) ? <Field label="Tribhagi" inline><input type="checkbox" checked={dasa.tribhagi} onChange={(e) => setDasa({ tribhagi: e.target.checked })} /></Field> : null}
        {(system.group === "Rasi" && !["chara", "sudasa", "shoola", "niryanaShoola", "sthira", "brahma", "mandooka", "mandookaRao", "navamsaDasa", "varnada", "chakra"].includes(id)) || ["sudarsana", "akKendradiGraha", "buddhiGati", "rasiBhuktaVimsottari"].includes(id) ? <Field label="Chart"><Select value={dasa.varga} onChange={(v) => setDasa({ varga: v })} options={VARGA_OPTIONS(ALL_VARGAS)} /></Field> : null}
        {["chara", "charaParasara", "charaRangacharya", "sudasa", "niryanaShoola", "lagnamsaka", "padanaathaamsa", "lagnaKendradi", "akKendradi", "yogardha", "paryaya", "sthira", "brahma", "navamsaDasa", "mandookaRao"].includes(id) ? <Field label="Start from"><Select value={dasa.rasiStart} onChange={(v) => setDasa({ rasiStart: v })} options={[[-1, "Use the default"], ...E.SIGNS.map((x, i) => [i, x] as [number, string])]} /></Field> : null}
        {id === "narayana" ? (<><Field label="Kind"><Select value={dasa.narayanaKind} onChange={(v) => setDasa({ narayanaKind: v })} options={[["normal", "Normal Narayana dasa"], ["paka", "Paka Narayana dasa"], ["sama", "Sama Narayana dasa"]]} /></Field><Field label="Start from"><Select value={dasa.rasiStart} onChange={(v) => setDasa({ rasiStart: v })} options={[[-1, "Use the default"], ...E.SIGNS.map((x, i) => [i, x] as [number, string])]} /></Field></>) : null}
        {id === "moola" ? (<><Field label="Start from the strongest of"><Select value={dasa.moolaSeeds} onChange={(v) => setDasa({ moolaSeeds: v })} options={[["LMS", "Lagna, Moon and Sun"], ["LM", "Lagna and Moon"], ["LS", "Lagna and Sun"], ["MS", "Moon and Sun"], ["L", "Lagna"], ["M", "Moon"], ["S", "Sun"]]} /></Field><Field label="Planet in moolatrikona"><Select value={dasa.moolaFullInMoolatrikona ? "full" : "less"} onChange={(v) => setDasa({ moolaFullInMoolatrikona: v === "full" })} options={[["less", "Twelve years deducted"], ["full", "Full years, no correction"]]} /></Field></>) : null}
        {id === "tara" ? (<><Field label="Form"><Select value={dasa.taraParasara ? "parasara" : "kendradi"} onChange={(v) => setDasa({ taraParasara: v === "parasara" })} options={[["kendradi", "Planets by quadrants from the lagna"], ["parasara", "Parasara: Vimsottari order from the strongest planet in a quadrant"]]} /></Field><Field label="Direction"><Select value={dasa.taraDirectionFromStar ? "star" : "lagna"} onChange={(v) => setDasa({ taraDirectionFromStar: v === "star" })} options={[["lagna", "From the lagna sign"], ["star", "From the star of the strongest planet in a quadrant"]]} /></Field><Field label="Balance at birth"><Select value={!dasa.taraUseSesham ? "none" : dasa.taraReverseSesham ? "rev" : "std"} onChange={(v) => setDasa({ taraUseSesham: v !== "none", taraReverseSesham: v === "rev" })} options={[["std", "Part of the star remaining"], ["rev", "Reversed in the stars counted backward"], ["none", "None (first period starts at birth)"]]} /></Field></>) : null}
        {id === "naisargika" ? (<><Field label="Dasa lord's own sub-period"><Select value={dasa.naisargikaNoLordSub ? "no" : "yes"} onChange={(v) => setDasa({ naisargikaNoLordSub: v === "no" })} options={[["no", "None"], ["yes", "Full share"]]} /></Field><Field label="Planets in the 3rd and 10th"><Select value={dasa.naisargikaNo3rd10th ? "no" : "yes"} onChange={(v) => setDasa({ naisargikaNo3rd10th: v === "no" })} options={[["yes", "Full share"], ["no", "No sub-period"]]} /></Field><Field label="Planets in the 2nd, 6th, 11th, 12th"><Select value={dasa.naisargikaNoOthers ? "no" : "yes"} onChange={(v) => setDasa({ naisargikaNoOthers: v === "no" })} options={[["yes", "Full share"], ["no", "No sub-period"]]} /></Field></>) : null}
        {id === "sudarsana" ? <Field label="Sub-periods start from"><Select value={dasa.sudarsanaFromLord ? "lord" : "sign"} onChange={(v) => setDasa({ sudarsanaFromLord: v === "lord" })} options={[["lord", "The sign holding the dasa sign's lord"], ["sign", "The dasa sign"]]} /></Field> : null}
        {id === "saptarshi" ? <Field label="Starting point"><Select value={dasa.saptarshiSeed} onChange={(v) => setDasa({ saptarshiSeed: v })} options={E.DASA_SEEDS.filter(([k]) => chart.bodies[k] || ["Utpanna", "Kshema", "Aadhana"].includes(k))} /></Field> : null}
        {id === "drig" ? <Field label="Form"><Select value={dasa.drigParasara ? "p" : "n"} onChange={(v) => setDasa({ drigParasara: v === "p" })} options={[["p", "Parasara (7, 8 and 9 years)"], ["n", "Years counted to the lord"]]} /></Field> : null}
        {id === "shoola" ? <Field label="House"><Select value={dasa.shoolaHouse} onChange={(v) => setDasa({ shoolaHouse: v })} options={["1st (self)", "2nd", "3rd (siblings)", "4th (mother)", "5th (children)", "6th", "7th (spouse)", "8th", "9th (father)", "10th", "11th", "12th"].map((l, i) => [i + 1, l] as [number, string])} /></Field> : null}
      </ViewHead>
      <Card title="Locate a date" note="The periods running on a given day, down to six levels">
        <div className="row">
          <Field label="Date"><DateField value={when} onChange={setWhen} /></Field>
          <div className="grow">{running.length ? running.map((p, i) => (<span key={i} className={`pill${i === 0 ? " accent" : ""}`} style={{ marginRight: 6 }} title={`${fmtDateTime(p.start, tz, false)} to ${fmtDateTime(p.end, tz, false)}`}>{E.LEVEL_NAMES[i]}: <b>{p.lord}</b></span>)) : <span className="muted">Outside the computed span.</span>}</div>
        </div>
      </Card>
      <div style={{ height: 16 }} />
      {id === "kalachakra" ? (() => { const k = E.kalachakraSummary(chart, dasa); return (<Card title="Cycle"><dl className="kv"><dt>Order</dt><dd>{k.savya ? "Savya (forward)" : "Apasavya (backward)"}</dd><dt>Deha</dt><dd>{signName(k.deha, display)}</dd><dt>Jeeva</dt><dd>{signName(k.jeeva, display)}</dd><dt>Paramayush</dt><dd>{k.paramayush} years</dd></dl></Card>); })() : null}
      <Card title={id === "paryaya" ? `${E.paryayaKind(chart, dasa).name} Paryaya dasa of D-${E.paryayaKind(chart, dasa).n}` : system.name} note="Click a period to open its sub-periods; the row running on the chosen date is tinted" flush>
        <table className="data"><thead><tr><th>Period</th><th>Starts</th><th>Ends</th><th className="num">Length</th></tr></thead>
          <tbody><PeriodRows system={system} parent={periods} depth={0} open={open} toggle={toggle} now={target} tz={tz} /></tbody></table>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------- strengths

export function StrengthView() {
  const { chart, display } = useApp();
  const [tab, setTab] = useState<"shadbala" | "bhava" | "varga" | "tajaka">("shadbala");
  const sb = useMemo(() => E.shadbala(chart), [chart]);
  const bb = useMemo(() => E.bhavaBala(chart, sb), [chart, sb]);
  const vs = useMemo(() => E.vargaStrengths(chart), [chart]);
  const comps: [keyof E.Shadbala, string][] = [["uchcha", "Uchcha"], ["saptavargaja", "Saptavargaja"], ["ojayugma", "Ojayugma"], ["kendradi", "Kendradi"], ["drekkana", "Drekkana"], ["sthana", "Sthana bala"], ["dig", "Dig bala"], ["natonnata", "Natonnata"], ["paksha", "Paksha"], ["tribhaga", "Tribhaga"], ["abda", "Abda"], ["masa", "Masa"], ["vara", "Vara"], ["hora", "Hora"], ["ayana", "Ayana"], ["kala", "Kala bala"], ["cheshta", "Cheshta bala"], ["naisargika", "Naisargika bala"], ["drik", "Drik bala"], ["total", "Total (virupas)"]];
  const bold = new Set(["sthana", "dig", "kala", "cheshta", "naisargika", "drik", "total"]);
  const maxBhava = Math.max(...bb.map((b) => b.total));
  return (
    <>
      <ViewHead title="Strengths" text="Shadbala after Parasara, bhava bala, and strength across the divisional charts.">
        <Seg value={tab} onChange={setTab} options={[["shadbala", "Shadbala"], ["bhava", "Bhava bala"], ["varga", "Vimsopaka & vaiseshikamsa"], ["tajaka", "Tajaka strengths"]]} />
      </ViewHead>
      {tab === "shadbala" ? (
        <div className="grid">
          <Card title="Summary" flush>
            <table className="data"><thead><tr><th>Planet</th><th className="num">Rupas</th><th className="num">Required</th><th className="num">Ratio</th><th style={{ width: "30%" }}></th><th className="num">Ishta phala</th><th className="num">Kashta phala</th></tr></thead>
              <tbody>{sb.map((r) => (<tr key={r.graha}><td><b>{grahaName(r.graha, display)}</b></td><td className="num">{fx(r.rupas, 2)}</td><td className="num">{fx(r.required, 1)}</td><td className={`num ${r.ratio >= 1 ? "good" : "bad"}`}>{fx(r.ratio, 2)}</td><td><div className="bar"><i className={r.ratio >= 1 ? "good" : "bad"} style={{ width: `${Math.min(100, r.ratio * 60)}%` }} /></div></td><td className="num">{fx(r.ishta)}</td><td className="num">{fx(r.kashta)}</td></tr>))}</tbody></table>
          </Card>
          <Card title="Break-up" note="Virupas; 60 virupas make one rupa. The cheshta bala of the Sun and the Moon is shown but not counted in their totals." flush>
            <table className="data"><thead><tr><th>Component</th>{sb.map((r) => <th key={r.graha} className="num">{E.GRAHA_ABBR[r.graha]}</th>)}</tr></thead>
              <tbody>{comps.map(([k, label]) => (<tr key={k}><td>{bold.has(k) ? <b>{label}</b> : <span style={{ paddingLeft: 14 }} className="muted">{label}</span>}</td>{sb.map((r) => <td key={r.graha} className="num">{bold.has(k) ? <b>{fx(r[k] as number)}</b> : fx(r[k] as number)}</td>)}</tr>))}</tbody></table>
          </Card>
        </div>
      ) : null}
      {tab === "bhava" ? (
        <Card title="Bhava bala" note="Strength of the lord, directional strength of the house and aspects on its middle; equal houses from the lagna degree" flush>
          <table className="data"><thead><tr><th>House</th><th>Sign</th><th>Lord</th><th className="num">Lord's bala</th><th className="num">Dig bala</th><th className="num">Drishti bala</th><th className="num">Total (rupas)</th><th style={{ width: "25%" }}></th></tr></thead>
            <tbody>{bb.map((b) => (<tr key={b.house}><td><b>{b.house}</b></td><td>{signName(b.sign, display)}</td><td>{grahaName(b.lord, display)}</td><td className="num">{fx(b.lordBala)}</td><td className="num">{fx(b.dig)}</td><td className="num">{fx(b.drishti)}</td><td className="num"><b>{fx(b.total / 60, 2)}</b></td><td><div className="bar"><i style={{ width: `${(b.total / maxBhava) * 100}%` }} /></div></td></tr>))}</tbody></table>
        </Card>
      ) : null}
      {tab === "varga" ? (
        <div className="grid two">
          <Card title="Vimsopaka bala" note="Out of 20, in the four varga schemes" flush>
            <table className="data"><thead><tr><th>Planet</th>{Object.keys(E.VARGA_SCHEMES).map((s) => <th key={s} className="num">{s}</th>)}</tr></thead>
              <tbody>{vs.map((r) => (<tr key={r.graha}><td><b>{grahaName(r.graha, display)}</b></td>{Object.keys(E.VARGA_SCHEMES).map((s) => <td key={s} className="num">{fx(r.vimsopaka[s], 2)}</td>)}</tr>))}</tbody></table>
          </Card>
          <Card title="Vaiseshikamsa" note="Number of vargas in own, moolatrikona or exaltation sign, and the name of that distinction" flush>
            <table className="data"><thead><tr><th>Planet</th>{Object.keys(E.VARGA_SCHEMES).map((s) => <th key={s}>{s}</th>)}</tr></thead>
              <tbody>{vs.map((r) => (<tr key={r.graha}><td><b>{grahaName(r.graha, display)}</b></td>{Object.keys(E.VARGA_SCHEMES).map((s) => <td key={s}>{r.vaiseshikamsa[s].count} <span className="muted">{r.vaiseshikamsa[s].name}</span></td>)}</tr>))}</tbody></table>
          </Card>
        </div>
      ) : null}
      {tab === "tajaka" ? <TajakaStrengths chart={chart} /> : null}
    </>
  );
}

/** The three strengths of the Tajaka system for the seven planets of a chart. */
export function TajakaStrengths({ chart }: { chart: E.Chart }) {
  const { display } = useApp();
  const rows = useMemo(() => E.tajakaStrengths(chart), [chart]);
  return (
    <div className="grid">
      <Card title="Pancha-vargeeya bala" note="A quarter of the sum of five strengths: by sign (30 own, 15 a friend's, 7.5 an enemy's), exaltation (up to 20), hadda (15, 7.5, 3.75), drekkana (10, 5, 2.5) and navamsa (5, 2.5, 1.25), with the Tajaka friendships. Below 5 a planet is weak." flush>
        <table className="data"><thead><tr><th>Planet</th><th className="num">Sign</th><th className="num">Exaltation</th><th className="num">Hadda</th><th>Hadda lord</th><th className="num">Drekkana</th><th className="num">Navamsa</th><th className="num">Strength</th><th style={{ width: "18%" }}></th><th>Class</th></tr></thead>
          <tbody>{rows.map((r) => (<tr key={r.graha}><td><b>{grahaName(r.graha, display)}</b></td><td className="num">{fx(r.kshetra, 2)}</td><td className="num">{fx(r.uchcha, 2)}</td><td className="num">{fx(r.hadda, 2)}</td><td>{grahaName(r.haddaLord, display)}</td><td className="num">{fx(r.drekkana, 2)}</td><td className="num">{fx(r.navamsa, 2)}</td><td className="num"><b>{fx(r.pancha, 2)}</b></td><td><div className="bar"><i className={r.pancha >= 5 ? "good" : "bad"} style={{ width: `${Math.min(100, r.pancha * 5)}%` }} /></div></td><td>{r.panchaGrade}</td></tr>))}</tbody></table>
      </Card>
      <div className="grid two">
        <Card title="Harsha bala" note="Five units each for: the planet's own house of joy (Sun 9th, Moon 3rd, Mars 6th, Mercury 1st, Jupiter 11th, Venus 5th, Saturn 12th); an own or exaltation sign; a house of its own gender (4 to 6 and 10 to 12 are masculine; the Sun, Mars and Jupiter are male); the right time (day for male planets, night for the others)." flush>
          <table className="data"><thead><tr><th>Planet</th><th>House</th><th>Dignity</th><th>Gender</th><th>Time</th><th className="num">Harsha bala</th><th>Strength</th></tr></thead>
            <tbody>{rows.map((r) => (<tr key={r.graha}><td><b>{grahaName(r.graha, display)}</b></td>{r.harshaParts.map((on, i) => <td key={i} className={on ? "good" : "muted"}>{on ? "5" : "—"}</td>)}<td className="num"><b>{r.harsha}</b></td><td>{r.harshaGrade}</td></tr>))}</tbody></table>
        </Card>
        <Card title="Dwadasa-vargeeya bala" note="In how many of the twelve charts D-1 to D-12 the planet stands in its own sign, a friend's sign or its exaltation (a sign of debilitation never counts)" flush>
          <table className="data"><thead><tr><th>Planet</th><th className="num">Good charts</th><th style={{ width: "50%" }}></th></tr></thead>
            <tbody>{rows.map((r) => (<tr key={r.graha}><td><b>{grahaName(r.graha, display)}</b></td><td className="num">{r.dwadasa} of 12</td><td><div className="bar"><i className={r.dwadasa >= 6 ? "good" : "bad"} style={{ width: `${(r.dwadasa / 12) * 100}%` }} /></div></td></tr>))}</tbody></table>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- ashtakavarga

export function AshtakavargaView() {
  const { chart, display } = useApp();
  const [n, setN] = useState(1);
  const [varaha, setVaraha] = useState(false);
  const [owner, setOwner] = useState<string>("SAV");
  const [altLagna, setAltLagna] = useState(-1);
  const av = useMemo(() => E.ashtakavarga(chart, n, varaha, altLagna < 0 ? undefined : altLagna), [chart, n, varaha, altLagna]);
  const values = owner === "SAV" ? av.sav : av.bav[owner];
  const order = Array.from({ length: 12 }, (_, i) => i);
  return (
    <>
      <ViewHead title="Ashtakavarga" text="Benefic points contributed by the seven planets and the lagna, by Parasara's rules unless Varahamihira's are chosen.">
        <Field label="Chart"><Select value={n} onChange={setN} options={VARGA_OPTIONS(ALL_VARGAS)} /></Field>
        <Field label="Take as lagna"><Select value={altLagna} onChange={setAltLagna} options={[[-1, "The actual lagna"], ...order.map((s) => [s, E.SIGNS[s]] as [number, string])]} /></Field>
        <Field label="Varahamihira's definitions" inline><input type="checkbox" checked={varaha} onChange={(e) => setVaraha(e.target.checked)} /></Field>
      </ViewHead>
      <div className="grid two">
        <Card title={owner === "SAV" ? "Sarvashtakavarga" : `Ashtakavarga of ${owner}`} actions={<Select value={owner} onChange={setOwner} options={[["SAV", "SAV (seven planets)"], ...E.AV_REFERENCES.map((r) => [r, r] as [string, string])]} />}>
          <div className="card-body centre"><ChartSvg items={["Lagna", ...E.SEVEN].map((id) => ({ label: chartLabel(id, display), sign: id === "Lagna" && altLagna >= 0 ? altLagna : E.signIn(chart, id, n), kind: id === "Lagna" ? "lagna" as const : "graha" as const }))} lagnaSign={altLagna >= 0 ? altLagna : E.signIn(chart, "Lagna", n)} style={display.style} devanagari={display.lettering === "devanagari"} values={values} title={owner === "SAV" ? "SAV" : E.GRAHA_ABBR[owner]} subtitle={`${values.reduce((a, b) => a + b, 0)} points`} size={340} /></div>
        </Card>
        <Card title="Bhinna ashtakavargas" flush>
          <table className="data"><thead><tr><th></th>{order.map((s) => <th key={s} className="num">{SIGN(s)}</th>)}<th className="num">Σ</th></tr></thead>
            <tbody>{E.AV_REFERENCES.map((g) => (<tr key={g} className="clickable" onClick={() => setOwner(g)}><td><b>{grahaName(g, display)}</b></td>{av.bav[g].map((v, i) => <td key={i} className={`num${v >= 5 ? " good" : v <= 2 ? " bad" : ""}`}>{v}</td>)}<td className="num"><b>{av.bav[g].reduce((a, b) => a + b, 0)}</b></td></tr>))}
              <tr><td><b>SAV</b></td>{av.sav.map((v, i) => <td key={i} className={`num${v >= 30 ? " good" : v < 25 ? " bad" : ""}`}><b>{v}</b></td>)}<td className="num"><b>{av.sav.reduce((a, b) => a + b, 0)}</b></td></tr></tbody></table>
        </Card>
        {owner !== "SAV" ? (
          <Card title={`Prastara ashtakavarga of ${owner}`} note="Which reference gives a point in which sign" flush>
            <table className="data"><thead><tr><th>From</th>{order.map((s) => <th key={s} className="num">{SIGN(s)}</th>)}</tr></thead>
              <tbody>{E.AV_REFERENCES.map((r) => (<tr key={r}><td><b>{r}</b></td>{av.pav[owner][r].map((v, i) => <td key={i} className="num">{v ? "●" : <span className="muted">·</span>}</td>)}</tr>))}</tbody></table>
          </Card>
        ) : null}
        <div style={{ gridColumn: "1 / -1" }}><Card title="Sodhita ashtakavargas and sodhya pindas" note="After trikona and ekadhipatya reductions" flush>
          <table className="data"><thead><tr><th></th>{order.map((s) => <th key={s} className="num">{SIGN(s)}</th>)}<th className="num">Rasi pinda</th><th className="num">Graha pinda</th><th className="num">Sodhya pinda</th></tr></thead>
            <tbody>{E.SEVEN.map((g) => (<tr key={g}><td><b>{grahaName(g, display)}</b></td>{av.sodhita[g].map((v, i) => <td key={i} className="num">{v || <span className="muted">0</span>}</td>)}<td className="num">{av.pinda[g].rasi}</td><td className="num">{av.pinda[g].graha}</td><td className="num"><b>{av.pinda[g].sodhya}</b></td></tr>))}</tbody></table>
        </Card></div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- yogas

export function YogasView() {
  const { chart } = useApp();
  const [n, setN] = useState(1);
  const [cat, setCat] = useState<string>("All");
  const yogas = useMemo(() => E.findYogas(chart, n), [chart, n]);
  const shown = yogas.filter((y) => cat === "All" || y.category === cat);
  return (
    <>
      <ViewHead title="Yogas" text="Combinations found in the chart, in the same groups as the reference program and by its rules, except where a rule of its code departed from Parasara's text. Every entry states the rule that was applied, so it can be checked against the chart. Houses are whole signs from the lagna, and a link between planets is a shared sign or rasi drishti.">
        <Field label="Chart"><Select value={n} onChange={setN} options={VARGA_OPTIONS(ALL_VARGAS)} /></Field>
        <Field label="Category"><Select value={cat} onChange={setCat} options={[["All", `All (${yogas.length})`], ...E.YOGA_CATEGORIES.map((c) => [c, `${c} (${yogas.filter((y) => y.category === c).length})`] as [string, string])]} /></Field>
      </ViewHead>
      <Card flush>
        <table className="data"><thead><tr><th>Yoga</th><th>Category</th><th>Formed by</th><th>Definition</th></tr></thead>
          <tbody>{shown.length ? shown.map((y, i) => (<tr key={i}><td><b>{y.name}</b></td><td><span className="pill">{y.category}</span></td><td className="wrap">{y.formedBy}</td><td className="wrap muted">{y.definition}</td></tr>)) : <tr><td colSpan={4} className="muted">No yoga of this category was found.</td></tr>}</tbody></table>
      </Card>
    </>
  );
}
