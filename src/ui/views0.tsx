/** The pages an astrologer opens first: the kundali with its birth details, the twelve houses, and the Vimsottari periods. They state the chart; they do not interpret it. */
import { useMemo } from "react";
import * as E from "../engine";
import { Card, ViewHead, chartItems, fx, grahaName, signName } from "./common";
import { ChartSvg } from "./ChartSvg";
import { tx } from "./i18n/translate";
import { Display, SAMPLE_ID, fmtDate, fmtTime, fmtTz, shell, useApp } from "./store";

const nowJd = () => Date.now() / 86400000 + 2440587.5;
const AD_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");
/** The birth date written out in both calendars. */
function birthDateWords(b: E.BirthData): { bs: string | null; ad: string } {
  const bs = b.calendar === "julian" ? null : E.bsFromCivil(b.year, b.month, b.day);
  return { bs: bs ? `${tx("{0} {1} {2} B.S.", bs.day, E.BS_MONTHS[bs.month - 1], bs.year)}${bs.approximate ? "*" : ""}` : null, ad: tx("{0} {1} {2} A.D.", b.day, AD_MONTHS[b.month - 1], b.year) };
}
const LEVEL_NAME = ["", "Mahadasha", "Antardasha", "Pratyantardasha"];
/** The houses a period's lord owns, and for a node the lord of the sign it stands in. */
const lordOf = (f: E.PeriodFacts, d: Display): string => (f.dispositor ? tx("none (dispositor {0})", grahaName(f.dispositor, d)) : f.rules.map((h) => E.ordinal(h)).join(", "));
const placedIn = (f: E.PeriodFacts, d: Display): string => (f.dispositor ? tx("{0} house, {1}", E.ordinal(f.house), signName(f.sign, d)) : tx("{0} house, {1}, {2}", E.ordinal(f.house), signName(f.sign, d), E.DIGNITY_LABEL[f.dignity].toLowerCase()));

function Welcome() {
  const { current } = useApp();
  if (current.id !== SAMPLE_ID) return null;
  return (
    <section className="card hero">
      <div>
        <h2>Make a kundali</h2>
        <p>Enter the date, time and place of birth. Nothing you enter leaves this device.</p>
        <p className="muted">Shown below as a sample: the swearing-in of Nepal's new government at Sheetal Niwas, Kathmandu, on 27 March 2026 (13 Chaitra 2082 B.S.) at 12:34.</p>
      </div>
      <button className="btn primary big" onClick={() => shell({ type: "new" })}>Enter birth details</button>
    </section>
  );
}

function Kundali({ title, sub, n, first }: { title: string; sub: string; n: number; first: number }) {
  const { chart, display } = useApp();
  return (
    <figure className="kundali">
      <ChartSvg items={chartItems(chart, n, display)} lagnaSign={first} style={display.style} devanagari={display.lettering === "devanagari"} title={title} subtitle={sub} size={330} />
      <figcaption><b>{title}</b><span className="muted">{sub}</span></figcaption>
    </figure>
  );
}

export function KundaliView() {
  const { chart, display, dasa } = useApp();
  const b = chart.birth;
  const tz = b.tz;
  const deva = display.lettering === "devanagari";
  const j = useMemo(() => E.janmaDetails(chart), [chart]);
  const running = useMemo(() => E.runningPeriodFacts(chart, nowJd(), dasa), [chart, dasa]);
  const mangal = useMemo(() => E.mangalDosha(chart), [chart]);
  const sarpa = useMemo(() => E.kaalSarpa(chart), [chart]);
  const saturn = useMemo(() => E.saturnFromMoon(chart, nowJd()), [chart]);
  const nextSade = useMemo(() => E.saturnPeriods(chart, 110).find((p) => p.phase === "Sade Sati" && p.end > nowJd()), [chart]);
  const yogas = useMemo(() => {
    const order = ["Pancha maha purusha", "Raja", "Dhana", "Lunar", "Solar"];
    const rank = (c: string) => { const i = order.indexOf(c); return i < 0 ? order.length : i; };
    const sorted = E.findYogas(chart).map((y, i) => ({ y, i })).sort((a, c) => rank(a.y.category) - rank(c.y.category) || a.i - c.i).map((x) => x.y);
    // A yoga formed several times over (raja yoga by different pairs of lords) is listed once, with the count.
    const groups: { yoga: E.Yoga; count: number }[] = [];
    for (const y of sorted) {
      const g = groups.find((x) => x.yoga.name === y.name);
      if (g) g.count++;
      else groups.push({ yoga: y, count: 1 });
    }
    return { total: sorted.length, groups };
  }, [chart]);
  const combust = useMemo(() => new Set(E.combustion(chart).filter((c) => c.combust).map((c) => c.graha)), [chart]);
  const when = birthDateWords(b);
  const lagna = chart.bodies.Lagna;
  const moon = chart.bodies.Moon;
  const sign = (s: number) => signName(s, display);
  const p = chart.panchanga;
  const mangalFrom = mangal.filter((m) => m.present).map((m) => (m.from === "Lagna" ? "lagna" : m.from));
  return (
    <>
      <Welcome />
      <section className="card janma-head">
        {deva ? <div className="invocation">॥ श्री गणेशाय नमः ॥</div> : null}
        <button className="btn small janma-cheena" onClick={() => shell({ type: "go", view: "cheena" })}>Cheena to print</button>
        <h2>{b.name || "Kundali"}</h2>
<p><span className="muted">Born</span> <b>{display.calendar === "bs" && when.bs ? when.bs : when.ad}</b>{display.calendar === "bs" && when.bs ? ` (${when.ad})` : when.bs ? ` (${when.bs})` : ""} · <b>{`${pad(b.hour)}:${pad(b.minute)}${b.second ? `:${pad(b.second)}` : ""}`}</b>{b.place ? <> · <b>{`${b.place}${b.country ? `, ${b.country}` : ""}`}</b></> : null} <span className="muted">({fmtTz(tz)})</span></p>
        <div className="stats">
          <div className="stat"><span>Lagna</span><b>{sign(j.lagna)}</b><small className="muted">{E.formatDeg(lagna.deg, 0)} · lord {grahaName(j.lagnaLord, display)}</small></div>
          <div className="stat"><span>Rashi</span><b>{sign(j.rashi)}</b><small className="muted">{E.formatDeg(moon.deg, 0)} · lord {grahaName(j.rashiLord, display)}</small></div>
          <div className="stat"><span>Nakshatra</span><b>{E.NAKSHATRAS[j.nakshatra]}</b><small className="muted">{tx("pada {0}", j.pada)} · lord {grahaName(j.nakshatraLord, display)}</small></div>
          <div className="stat"><span>Name syllable</span><b>{j.syllableDevanagari} ({j.syllable})</b><small className="muted">{tx("pada {0}", j.pada)}</small></div>
          <div className="stat"><span>Dasha now</span><b>{running.slice(0, 2).map((n) => grahaName(n.lord, display)).join(" – ") || "—"}</b><small className="muted">{running[1] ? tx("until {0}", fmtDate(running[1].period.end, tz)) : ""}</small></div>
        </div>
      </section>

      <div className="kundali-row">
        <Kundali title={deva ? "लग्न कुण्डली" : "Lagna kundali"} sub="Rasi (D-1) from the lagna" n={1} first={lagna.sign} />
        <Kundali title={deva ? "चन्द्र कुण्डली" : "Chandra kundali"} sub="Rasi (D-1) from the Moon" n={1} first={moon.sign} />
        <Kundali title={deva ? "नवांश कुण्डली" : "Navamsa kundali"} sub="Navamsa (D-9)" n={9} first={E.signIn(chart, "Lagna", 9)} />
      </div>

      <div className="grid two">
        <Card title="Graha positions" flush>
          <table className="data"><thead><tr><th>Graha</th><th>Sign</th><th className="num">House</th><th>Longitude</th><th>Nakshatra</th><th>State</th></tr></thead>
            <tbody>{(["Lagna", ...E.GRAHAS] as string[]).map((id) => {
              const body = chart.bodies[id];
              const g = id as E.Graha;
              const state = id === "Lagna" ? "" : [E.DIGNITY_LABEL[E.dignity(chart, g)], body.retrograde && id !== "Rahu" && id !== "Ketu" ? "retrograde" : "", combust.has(g) ? "combust" : ""].filter(Boolean).join(", ");
              return (<tr key={id}><td><b>{id === "Lagna" ? "Lagna" : grahaName(id, display)}</b></td><td>{sign(body.sign)}</td><td className="num">{id === "Lagna" ? 1 : E.houseOf(chart, id)}</td><td className="mono">{E.formatDeg(body.deg, 0)}</td><td>{E.NAKSHATRAS[body.nakshatra]} {body.pada}</td><td className="muted soft">{state}</td></tr>);
            })}</tbody></table>
        </Card>
        <Card title="Birth panchanga">
          <dl className="kv two-col">
            <dt>Weekday</dt><dd>{j.weekday}</dd>
            <dt>Tithi</dt><dd>{j.tithi.replace(/^(Sukla|Krishna) /, "")} <span className="muted">({j.paksha})</span></dd>
            <dt>Yoga</dt><dd>{j.yoga}</dd>
            <dt>Karana</dt><dd>{j.karana}</dd>
            <dt>Sunrise</dt><dd className="mono">{fmtTime(p.sunrise, tz)}</dd>
            <dt>Sunset</dt><dd className="mono">{fmtTime(p.sunset, tz)}</dd>
            <dt>Birth by</dt><dd>{j.dayBirth ? "day" : "night"}</dd>
            <dt>Sun's sign</dt><dd>{sign(j.sunSign)}</dd>
            <dt>Gana</dt><dd>{j.gana}</dd>
            <dt>Yoni</dt><dd>{j.yoni}</dd>
            <dt>Nadi</dt><dd>{j.nadi}</dd>
            <dt>Varna</dt><dd>{j.varna}</dd>
            <dt>Vashya</dt><dd>{j.vashya}</dd>
            <dt>Gandamoola</dt><dd>{j.gandamoola ? "Yes" : "No"}</dd>
            <dt>Ayanamsa</dt><dd className="mono">{E.formatDeg(chart.ayanamsaMean, 0)}</dd>
            <dt>Hora lord</dt><dd>{p.horaLord ? grahaName(p.horaLord, display) : "—"}</dd>
          </dl>
        </Card>
      </div>

      <div style={{ height: 16 }} />
      <Card title="Vimsottari dasha now" actions={<button className="btn small" onClick={() => shell({ type: "go", view: "periods" })}>All periods</button>} flush>
        {running.length ? (
          <table className="data"><thead><tr><th>Level</th><th>Lord</th><th>From</th><th>To</th><th>Lord of houses</th><th>Placed in</th></tr></thead>
            <tbody>{running.map((n) => (<tr key={n.period.level}><td className="muted">{LEVEL_NAME[n.period.level]}</td><td><span className={`dot graha-${n.lord}`} /><b>{grahaName(n.lord, display)}</b></td><td className="mono">{fmtDate(n.period.start, tz)}</td><td className="mono">{fmtDate(n.period.end, tz)}</td><td className="soft">{lordOf(n, display)}</td><td className="soft">{placedIn(n, display)}</td></tr>))}</tbody></table>
        ) : <p className="muted" style={{ padding: "0 16px" }}>No period is running at this moment.</p>}
      </Card>
      <div className="grid two" style={{ marginTop: 16 }}>
        <Card title="Mangal dosha, Kaal Sarpa, Sade Sati">
          <dl className="kv checks">
            <dt>Mangal dosha</dt>
            <dd><span className={`pill ${mangalFrom.length ? "bad" : "good"}`}>{mangalFrom.length ? tx("From the {0}", mangalFrom.join(", ")) : "Absent"}</span> <span>{tx("Mars is {0} from the lagna, {1} from the Moon, {2} from Venus", E.ordinal(mangal[0].house), E.ordinal(mangal[1].house), E.ordinal(mangal[2].house))}</span> <span className="muted">(counted in the 1st, 2nd, 4th, 7th, 8th, 12th)</span></dd>
            <dt>Kaal Sarpa</dt>
            <dd><span className={`pill ${sarpa.present ? "bad" : "good"}`}>{sarpa.present ? "Present" : "Absent"}</span> <span>{sarpa.present ? (sarpa.side === "from Rahu to Ketu" ? "All seven grahas from Rahu to Ketu" : "All seven grahas from Ketu to Rahu") : "Grahas on both sides of the nodes"}</span></dd>
            <dt>Sade Sati</dt>
            <dd><span className={`pill ${saturn.phase ? "bad" : "good"}`}>{saturn.phase ? (saturn.part ? tx("{0}, {1} part", saturn.phase, saturn.part) : saturn.phase) : "Not running"}</span> <span>{tx("Saturn in {0}, {1} from the Moon", sign(saturn.sign), E.ordinal(saturn.house))}{nextSade && !saturn.phase ? `; ${tx("next {0} to {1}", fmtDate(nextSade.start, tz), fmtDate(nextSade.end, tz))}` : ""}</span></dd>
          </dl>
        </Card>
        <Card title="Yogas" note={tx("{0} found", yogas.total)} actions={<button className="btn small" onClick={() => shell({ type: "go", view: "yogas" })}>All yogas</button>}>
          {yogas.groups.length ? <ul className="yoga-chips">{yogas.groups.map(({ yoga: y, count }, i) => (<li key={i}><b>{y.name}</b> <span className="muted">{y.formedBy}{count > 1 ? ` (+${count - 1})` : ""}</span></li>))}</ul> : <p className="muted">None of the listed combinations is formed.</p>}
        </Card>
      </div>
    </>
  );
}

export function HousesView() {
  const { chart, display } = useApp();
  const rows = useMemo(() => E.houseTable(chart), [chart]);
  const names = (list: E.Graha[]) => list.map((g) => grahaName(g, display)).join(", ") || "—";
  return (
    <>
      <ViewHead title="Houses" />
      <Card title="The twelve houses from the lagna" note="Whole-sign houses; aspects are the full graha drishti; SAV is the sign's sarvashtakavarga" flush>
        <table className="data"><thead><tr><th className="num">House</th><th>Bhava</th><th>Sign</th><th>Lord</th><th>Lord placed in</th><th>Lord's dignity</th><th>Occupants</th><th>Aspected by</th><th className="num">SAV</th></tr></thead>
          <tbody>{rows.map((r) => (<tr key={r.house}><td className="num"><b>{r.house}</b></td><td>{r.name}</td><td>{signName(r.sign, display)}</td><td><b>{grahaName(r.lord, display)}</b></td><td>{E.ordinal(r.lordHouse)}, {signName(r.lordSign, display)}</td><td>{E.DIGNITY_LABEL[r.lordDignity]}</td><td className="soft">{names(r.occupants)}</td><td className="soft">{names(r.aspectedBy)}</td><td className="num">{r.points}</td></tr>))}</tbody></table>
      </Card>
    </>
  );
}

export function LifePeriodsView() {
  const { chart, display, dasa } = useApp();
  const tz = chart.birth.tz;
  const now = nowJd();
  const life = useMemo(() => E.lifePeriods(chart, dasa).filter((p) => p.ageFrom < 100), [chart, dasa]);
  const current = life.find((p) => p.period.start <= now && now < p.period.end);
  const subs = useMemo(() => (current ? E.dasaSystem("vimsottari").sub(chart, current.period, dasa) : []), [chart, dasa, current?.period.start]); // eslint-disable-line
  const saturn = useMemo(() => E.saturnPeriods(chart, 100), [chart]);
  const transits = useMemo(() => E.transitTable(chart, now, E.placeOf(chart.birth)).filter((r) => ["Jupiter", "Saturn", "Rahu", "Ketu"].includes(r.graha)), [chart]); // eslint-disable-line
  const span = Math.min(100, life.length ? life[life.length - 1].ageTo : 100);
  const age = (now - chart.jd) / 365.2564;
  const years = (jd: number) => Math.max(0, (jd - chart.jd) / 365.2564);
  return (
    <>
      <ViewHead title="Vimsottari dasha" />
      <Card title="Mahadashas by age" note={age >= 0 && age <= span ? tx("Age {0} today, marked by the two arrowheads", fx(age, 1)) : undefined}>
        <div className="timeline" role="img" aria-label="Mahadashas by age">
          {life.map((p) => (<div key={p.period.start} className={`seg-life graha-${p.period.lord}${p === current ? " is-now" : ""}`} style={{ flex: Math.min(p.ageTo, span) - p.ageFrom }} title={tx("{0}: age {1} to {2}", p.period.lord, fx(p.ageFrom, 1), fx(p.ageTo, 1))}><b className="full">{grahaName(p.period.lord, display)}</b><b className="abbr">{E.GRAHA_ABBR[p.period.lord]}</b><small>{Math.round(p.ageFrom)}–{Math.round(Math.min(p.ageTo, span))}</small></div>))}
          {age >= 0 && age <= span ? <i className="now-mark" style={{ left: `${(age / span) * 100}%` }} /> : null}
        </div>
        <div className="timeline-axis"><span>birth</span><span>{tx("age {0}", Math.round(span / 4))}</span><span>{tx("age {0}", Math.round(span / 2))}</span><span>{tx("age {0}", Math.round((3 * span) / 4))}</span><span>{tx("age {0}", Math.round(span))}</span></div>
      </Card>
      <div style={{ height: 16 }} />
      <Card title="Mahadashas" flush>
        <table className="data periods"><thead><tr><th>Mahadasha</th><th>From</th><th>To</th><th>Age</th><th>Lord of houses</th><th>Placed in</th></tr></thead>
          <tbody>{life.map((p) => (<tr key={p.period.start} className={p === current ? "is-now" : ""}><td><span className={`dot graha-${p.period.lord}`} /><b>{grahaName(p.period.lord, display)}</b>{p === current ? <span className="pill accent" style={{ marginLeft: 8 }}>now</span> : null}</td><td className="mono">{fmtDate(Math.max(p.period.start, chart.jd), tz)}</td><td className="mono">{fmtDate(p.period.end, tz)}</td><td className="mono">{fx(p.ageFrom, 1)} – {fx(p.ageTo, 1)}</td><td>{p.facts ? lordOf(p.facts, display) : ""}</td><td>{p.facts ? placedIn(p.facts, display) : ""}</td></tr>))}</tbody></table>
      </Card>
      <div className="grid two" style={{ marginTop: 16 }}>
        <Card title={current ? tx("Antardashas of {0}", grahaName(current.period.lord, display)) : "Antardashas"} flush>
          <table className="data"><thead><tr><th>Antardasha</th><th>From</th><th>To</th><th>Age</th></tr></thead>
            <tbody>{subs.map((s) => (<tr key={s.start} className={s.start <= now && now < s.end ? "is-now" : ""}><td><span className={`dot graha-${s.lord}`} /><b>{grahaName(s.lord, display)}</b>{s.start <= now && now < s.end ? <span className="pill accent" style={{ marginLeft: 8 }}>now</span> : null}</td><td className="mono">{fmtDate(s.start, tz)}</td><td className="mono">{fmtDate(s.end, tz)}</td><td className="mono">{fx(years(s.start), 1)} – {fx(years(s.end), 1)}</td></tr>))}</tbody></table>
        </Card>
        <div className="grid" style={{ alignContent: "start" }}>
          <Card title="Sade Sati and dhaiya" note="Saturn in the 12th, 1st and 2nd from the Moon; dhaiya in the 4th and 8th" flush>
            <table className="data"><thead><tr><th>Phase</th><th>From</th><th>To</th><th>Age</th></tr></thead>
              <tbody>{saturn.map((s) => (<tr key={s.start} className={s.start <= now && now < s.end ? "is-now" : ""}><td><b>{s.phase}</b>{s.start <= now && now < s.end ? <span className="pill accent" style={{ marginLeft: 8 }}>now</span> : null}</td><td className="mono">{fmtDate(s.start, tz)}</td><td className="mono">{fmtDate(s.end, tz)}</td><td className="mono">{fx(years(s.start), 0)} – {fx(years(s.end), 0)}</td></tr>))}</tbody></table>
          </Card>
          <Card title="Gochara of the slow grahas today" note="Counted from the natal Moon" flush>
            <table className="data"><thead><tr><th>Graha</th><th>Now in</th><th className="num">From the Moon</th><th>By gochara</th></tr></thead>
              <tbody>{transits.map((r) => (<tr key={r.graha}><td><b>{grahaName(r.graha, display)}</b></td><td>{signName(E.signOf(r.lon), display)}</td><td className="num">{E.ordinal(r.houseFromMoon)}</td><td>{r.favourable ? (r.vedhaBy.length ? <span className="pill">{tx("favourable, vedha by {0}", r.vedhaBy.join(", "))}</span> : <span className="pill good">favourable</span>) : <span className="pill bad">unfavourable</span>}</td></tr>))}</tbody></table>
          </Card>
        </div>
      </div>
    </>
  );
}
