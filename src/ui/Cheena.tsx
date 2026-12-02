/**
 * The cheena (चिना): the janma patrika as it is written in Nepal, in Devanagari, on pages to print or save
 * as PDF. It records the birth (the eras, the panchanga, the time from sunrise in ghatis), the three
 * kundalis, the graha positions and the Vimsottari dasha with its balance at birth. What the calculation
 * cannot know (the parents, the gotra, the name given at the nwaran, who prepared it) is asked in a form.
 */
import { ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as E from "../engine";
import { Card, Field, Select, ViewHead, chartItems } from "./common";
import { ChartSvg } from "./ChartSvg";
import { tx } from "./i18n/translate";
import { SavedChart, useApp } from "./store";

/** What is written on a cheena about the person, kept with the kundali it belongs to. */
interface Person {
  name: string;
  nwaran: string;
  father: string;
  mother: string;
  grandfather: string;
  gotra: string;
  place: string;
  remarks: string;
}
/** Who prepares the cheenas and how they are laid out, kept once for all kundalis. */
interface Maker {
  astrologer: string;
  address: string;
  verses: boolean;
  antardashas: boolean;
  paper: "yellow" | "white";
}
const NO_PERSON: Person = { name: "", nwaran: "", father: "", mother: "", grandfather: "", gotra: "", place: "", remarks: "" };
const DEFAULT_MAKER: Maker = { astrologer: "", address: "", verses: true, antardashas: true, paper: "yellow" };
function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

// ---------------------------------------------------------------- Nepali wording

const nd = E.toDevanagari;
const two = (n: number) => String(n).padStart(2, "0");
const ORDINALS = ["पहिलो", "दोस्रो", "तेस्रो", "चौथो"];
/** Ghatis and palas as they are written: १५।४०. */
const gp = (g: E.GhatiPala | null): string => (g ? `${nd(g.ghati)}।${nd(two(g.pala))}` : "—");
const partOfDay = (hour: number): string => (hour < 4 ? "राति" : hour < 12 ? "बिहान" : hour < 17 ? "दिउँसो" : hour < 20 ? "साँझ" : "राति");
const clockNe = (hour: number, minute: number): string => `${partOfDay(hour)} ${nd(hour % 12 || 12)}:${nd(two(minute))} बजे`;
/** Local civil date and clock of a moment. */
function localOf(jd: number, tz: number): { year: number; month: number; day: number; hour: number; minute: number } {
  const d = E.fromJulianDay(jd + tz / 24 + 30 / 86400);
  const hour = Math.floor(d.hour);
  return { year: d.year, month: d.month, day: d.day, hour, minute: Math.floor((d.hour - hour) * 60) };
}
/** A civil date in Bikram Sambat (२०५२ भदौ १५), or in A.D. outside the B.S. table. */
function dateNe(year: number, month: number, day: number, gregorian = true): { text: string; projected: boolean } {
  const bs = gregorian ? E.bsFromCivil(year, month, day) : null;
  return bs ? { text: `${nd(bs.year)} ${E.BS_MONTHS_NE[bs.month - 1]} ${nd(bs.day)}`, projected: bs.approximate } : { text: `सन् ${nd(year)} ${E.AD_MONTHS_NE[month - 1]} ${nd(day)}`, projected: false };
}
const dateOf = (jd: number, tz: number) => { const l = localOf(jd, tz); return dateNe(l.year, l.month, l.day); };
/** The day of a civil date as it is said: भदौ १५ गते, or जुन १ तारिख outside the B.S. table. */
function dayNe(year: number, month: number, day: number, gregorian = true): string {
  const bs = gregorian ? E.bsFromCivil(year, month, day) : null;
  return bs ? `${E.BS_MONTHS_NE[bs.month - 1]} ${nd(bs.day)} गते` : `${E.AD_MONTHS_NE[month - 1]} ${nd(day)} तारिख`;
}
const degNe = (deg: number): string => { const p = E.dms(deg, 0); return `${nd(p.d)}°${nd(two(p.m))}′${nd(two(Math.round(p.s)))}″`; };
const geoNe = (value: number, pos: string, neg: string): string => { const p = E.dms(Math.abs(value), 0); return `${nd(p.d)}°${nd(two(p.m))}′ ${value >= 0 ? pos : neg}`; };
function tzNe(tz: number): string {
  const a = Math.abs(tz);
  const h = Math.floor(a + 1e-9);
  return `UTC ${tz < 0 ? "−" : "+"}${nd(h)}:${nd(two(Math.round((a - h) * 60)))}`;
}
/** A Nepali postposition joined to a word: directly after Devanagari, after a space otherwise. */
const withParticle = (word: string, particle: string): string => (/[\u0900-\u097f]$/.test(word.trim()) ? `${word.trim()}${particle}` : `${word.trim()} ${particle}`);
const ymdNe = (x: { years: number; months: number; days: number }): string => `${nd(x.years)} वर्ष ${nd(x.months)} महिना ${nd(x.days)} दिन`;

// ---------------------------------------------------------------- the document

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (<><dt>{label}</dt><dd>{children}</dd></>);
}

function CheenaPages({ person, maker, saved, onPages }: { person: Person; maker: Maker; saved: SavedChart; onPages: (n: number) => void }) {
  const { chart, display, dasa } = useApp();
  const c = useMemo(() => E.cheena(chart, dasa), [chart, dasa]);
  const houses = useMemo(() => E.houseTable(chart), [chart]);
  // The closing lines stand at the foot of the last page; when a long remark leaves them no room there, they take a page of their own.
  const last = useRef<HTMLDivElement>(null);
  const [fonts, setFonts] = useState(0);
  useEffect(() => { document.fonts?.ready.then(() => setFonts(1)).catch(() => undefined); }, []);
  // One token for each state of what is written: the pages are measured once for it, and again only when it changes.
  const written = JSON.stringify([person, maker, fonts]);
  const state = useMemo(() => ({}), [chart, dasa, written]); // eslint-disable-line
  const [spillFor, setSpillFor] = useState<object | null>(null);
  const spill = spillFor === state;
  // Runs after every render on purpose: it measures the last page, and sets state only once per `state`, so it cannot loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!spill && last.current && last.current.scrollHeight > last.current.clientHeight + 1) setSpillFor(state);
  });
  const pages = 2 + (maker.antardashas ? 1 : 0) + (spill ? 1 : 0);
  useEffect(() => onPages(pages), [pages]); // eslint-disable-line
  const j = useMemo(() => E.janmaDetails(chart), [chart]);
  const b = chart.birth;
  const tz = b.tz;
  const gregorian = b.calendar !== "julian";
  const born = dateNe(b.year, b.month, b.day, gregorian);
  const civilWeekday = E.weekdayOfJd(E.julianDay(b.year, b.month, b.day, 12, gregorian));
  const name = person.name.trim() || b.name || "";
  const place = person.place.trim() || [b.place, b.country].filter(Boolean).join(", ");
  const gender = saved.gender === "male" ? "पुरुष" : saved.gender === "female" ? "महिला" : "";
  const child = saved.gender === "male" ? "पुत्र" : saved.gender === "female" ? "पुत्री" : "सन्तान";
  const month = `${c.adhika ? "अधिक " : ""}${E.LUNAR_MONTHS_NE[c.lunarMonth]}`;
  const lagna = c.grahas[0];
  /** When a limb of the panchanga ends: ghatis from sunrise, and the clock time. */
  const until = (end: number | null): string => {
    if (end === null || c.sunrise === null) return "";
    const l = localOf(end, tz);
    const sameDay = l.day === b.day && l.month === b.month;
    return `घ. ${gp(E.ghatiPala(end - c.sunrise))} (${sameDay ? "" : `${dayNe(l.year, l.month, l.day)} `}${nd(two(l.hour))}:${nd(two(l.minute))} सम्म)`;
  };
  const rise = c.sunrise === null ? null : localOf(c.sunrise, tz);
  const set = c.sunset === null ? null : localOf(c.sunset, tz);
  const parents = [person.father.trim() ? `श्री ${person.father.trim()}` : "", person.mother.trim() ? `श्रीमती ${person.mother.trim()}` : ""].filter(Boolean).join(" तथा ");
  const statement = [
    `श्री विक्रम संवत् ${nd(c.vikram)}, शाके ${nd(c.shaka)}, नेपाल संवत् ${nd(c.nepalSambat)};`,
    `${E.AYANAS_NE[c.ayana]}, ${E.RITUS_NE[c.ritu]} ऋतु;`,
    `${dayNe(b.year, b.month, b.day, gregorian)} ${E.WEEKDAYS_NE[civilWeekday]}, ${clockNe(b.hour, b.minute)};`,
    `${month} ${E.PAKSHA_NE[c.paksha]} पक्ष, ${E.tithiNe(c.tithi)} तिथि, ${E.NAKSHATRAS_NE[c.nakshatra]} नक्षत्रको ${ORDINALS[c.pada - 1]} चरण, ${E.YOGAS_NE[c.yoga]} योग, ${E.karanaNe(c.karana)} करण;`,
    `${c.ishta ? `सूर्योदयदेखि इष्ट घटी ${nd(c.ishta.ghati)} पला ${nd(c.ishta.pala)} मा, ` : ""}${E.SIGNS_NE[lagna.sign]} लग्नको उदयमा`,
    parents ? `${person.gotra.trim() ? `${person.gotra.trim()} गोत्रका ` : ""}${withParticle(parents, "को")} घरमा ${child}को जन्म भयो।` : `${name ? `${withParticle(name, "को")} ` : ""}जन्म भयो।`,
  ].join(" ");
  const projected = c.dasha.mahadashas.some((p) => dateOf(p.end, tz).projected);
  const chartOf = (n: number, first: number, title: string) => (
    <figure>
      <ChartSvg items={chartItems(chart, n, { ...display, lettering: "devanagari", showOuter: false, showArudha: false, showSpecialLagnas: false, showUpagrahas: false })} lagnaSign={first} style="north" devanagari title={title} size={240} />
      <figcaption>{title}</figcaption>
    </figure>
  );
  const short = (list: E.Graha[]) => list.map((g) => E.GRAHA_ABBR_NE[g]).join(" ") || "—";
  const footer = (
    <footer className="cheena-foot">
      {person.remarks.trim() ? <p className="cheena-remarks"><b>कैफियत:</b> {person.remarks.trim()}</p> : null}
      {projected ? <p className="cheena-small">वि.सं. २०८३ पछिका मिति प्रक्षेपित हुन्: प्रकाशित पात्रोसँग एक दिन तलमाथि पर्न सक्छ।</p> : null}
      <div className="cheena-sign">
        <span>चिना तयार गर्ने: {maker.astrologer.trim() || "................................"}{maker.address.trim() ? `, ${maker.address.trim()}` : ""}</span>
        <span>मिति: {(() => { const now = new Date(); return dateNe(now.getFullYear(), now.getMonth() + 1, now.getDate()).text; })()}</span>
      </div>
      {maker.verses ? <p className="cheena-verse">वंशो विस्तारतां यातु कीर्तिर्यातु दिगन्तरे । आयुर्विपुलतां यातु यस्यैषा जन्मपत्रिका ॥</p> : null}
      <p className="cheena-shubham">॥ शुभम् ॥</p>
    </footer>
  );
  return (
    <>
      <section className="cheena-page">
        <div className="cheena-frame">
          <p className="cheena-invocation">॥ श्री गणेशाय नमः ॥</p>
          {maker.verses ? (<>
            <p className="cheena-verse">जननी जन्मसौख्यानां वर्धिनी कुलसम्पदाम् । पदवी पूर्वपुण्यानां लिख्यते जन्मपत्रिका ॥</p>
            <p className="cheena-verse">आदित्यादिग्रहाः सर्वे सनक्षत्राः सराशयः । दीर्घमायुः प्रयच्छन्तु यस्यैषा जन्मपत्रिका ॥</p>
          </>) : null}
          <h2 className="cheena-title">जन्म कुण्डली</h2>
          {name ? <p className="cheena-name">{name}</p> : null}
          <p className="cheena-statement">{statement}</p>
          <div className="cheena-blocks">
            <div>
              <h3>जन्म विवरण</h3>
              <dl>
                <Row label="नाम">{name || "—"}</Row>
                {person.nwaran.trim() ? <Row label="न्वारानको नाम">{person.nwaran.trim()}</Row> : null}
                {gender ? <Row label="लिङ्ग">{gender}</Row> : null}
                {person.father.trim() ? <Row label="बाबुको नाम">{person.father.trim()}</Row> : null}
                {person.mother.trim() ? <Row label="आमाको नाम">{person.mother.trim()}</Row> : null}
                {person.grandfather.trim() ? <Row label="बाजेको नाम">{person.grandfather.trim()}</Row> : null}
                {person.gotra.trim() ? <Row label="गोत्र">{person.gotra.trim()}</Row> : null}
                <Row label="जन्म मिति">{c.bs ? `वि.सं. ${born.text}${born.projected ? "*" : ""}` : born.text}</Row>
                <Row label="ई.सं.">{`${nd(b.year)} ${E.AD_MONTHS_NE[b.month - 1]} ${nd(b.day)}${gregorian ? "" : " (जुलियन)"}`}</Row>
                <Row label="बार">{E.WEEKDAYS_NE[civilWeekday]}</Row>
                <Row label="जन्म समय">{`${clockNe(b.hour, b.minute)}${b.second ? ` ${nd(b.second)} सेकेन्ड` : ""}`}</Row>
                {place ? <Row label="जन्म स्थान">{place}</Row> : null}
                <Row label="अक्षांश">{geoNe(b.lat, "उत्तर", "दक्षिण")}</Row>
                <Row label="देशान्तर">{geoNe(b.lon, "पूर्व", "पश्चिम")}</Row>
                <Row label="समय क्षेत्र">{tzNe(tz)}</Row>
              </dl>
            </div>
            <div>
              <h3>पञ्चाङ्ग</h3>
              <dl>
                <Row label="विक्रम संवत्">{nd(c.vikram)}</Row>
                <Row label="शाके">{nd(c.shaka)}</Row>
                <Row label="नेपाल संवत्">{nd(c.nepalSambat)}</Row>
                <Row label="अयन">{E.AYANAS_NE[c.ayana]}</Row>
                <Row label="ऋतु">{E.RITUS_NE[c.ritu]}</Row>
                <Row label="मास">{month}</Row>
                <Row label="पक्ष">{E.PAKSHA_NE[c.paksha]}</Row>
                <Row label="तिथि">{E.tithiNe(c.tithi)} <small>{until(c.ends.tithi)}</small></Row>
                <Row label={c.weekday === civilWeekday ? "बार" : "बार (सूर्योदयदेखि)"}>{E.WEEKDAYS_NE[c.weekday]}</Row>
                <Row label="नक्षत्र">{E.NAKSHATRAS_NE[c.nakshatra]} <small>{until(c.ends.nakshatra)}</small></Row>
                <Row label="योग">{E.YOGAS_NE[c.yoga]} <small>{until(c.ends.yoga)}</small></Row>
                <Row label="करण">{E.karanaNe(c.karana)} <small>{until(c.ends.karana)}</small></Row>
                <Row label="सूर्योदय">{rise ? `${nd(two(rise.hour))}:${nd(two(rise.minute))}` : "—"}</Row>
                <Row label="सूर्यास्त">{set ? `${nd(two(set.hour))}:${nd(two(set.minute))}` : "—"}</Row>
                <Row label="दिनमान">{`घ. ${gp(c.dinamana)}`}</Row>
                <Row label="इष्टकाल">{`घ. ${gp(c.ishta)}`}</Row>
                <Row label="भयात / भभोग">{`घ. ${gp(c.bhayat)} / ${gp(c.bhabhoga)}`}</Row>
                <Row label="अयनांश">{degNe(chart.ayanamsaMean)}</Row>
              </dl>
            </div>
            <div>
              <h3>अवकहडा चक्र</h3>
              <dl>
                <Row label="लग्न">{`${E.SIGNS_NE[lagna.sign]} ${degNe(lagna.deg)}`}</Row>
                <Row label="लग्नेश">{E.GRAHAS_NE[j.lagnaLord]}</Row>
                <Row label="राशि">{E.SIGNS_NE[j.rashi]}</Row>
                <Row label="राशीश">{E.GRAHAS_NE[j.rashiLord]}</Row>
                <Row label="नक्षत्र">{`${E.NAKSHATRAS_NE[j.nakshatra]}, चरण ${nd(j.pada)}`}</Row>
                <Row label="नक्षत्र स्वामी">{E.GRAHAS_NE[j.nakshatraLord]}</Row>
                <Row label="नामाक्षर">{j.syllableDevanagari}</Row>
                <Row label="वर्ण">{E.VARNA_NE[j.varna] ?? j.varna}</Row>
                <Row label="वश्य">{E.VASHYA_NE[j.vashya] ?? j.vashya}</Row>
                <Row label="योनि">{E.YONI_NE[j.yoni] ?? j.yoni}</Row>
                <Row label="गण">{E.GANA_NE[j.gana] ?? j.gana}</Row>
                <Row label="नाडी">{E.NADI_NE[j.nadi] ?? j.nadi}</Row>
              </dl>
            </div>
          </div>
          <div className="cheena-charts">
            {chartOf(1, lagna.sign, "लग्न कुण्डली")}
            {chartOf(1, chart.bodies.Moon.sign, "चन्द्र कुण्डली")}
            {chartOf(9, lagna.navamsa, "नवांश कुण्डली")}
          </div>
        </div>
      </section>

      <section className="cheena-page">
        <div className="cheena-frame" ref={maker.antardashas ? undefined : last}>
          <h3 className="cheena-heading">ग्रह स्पष्ट</h3>
          <table className="cheena-table">
            <thead><tr><th>ग्रह</th><th>राशि</th><th>अंश</th><th>कला</th><th>विकला</th><th>नक्षत्र</th><th>चरण</th><th>गति</th><th>नवांश</th></tr></thead>
            <tbody>{c.grahas.map((g) => { const p = E.dms(g.deg, 0); return (<tr key={g.id}><th>{E.GRAHAS_NE[g.id]}</th><td>{E.SIGNS_NE[g.sign]}</td><td>{nd(p.d)}</td><td>{nd(two(p.m))}</td><td>{nd(two(Math.round(p.s)))}</td><td>{E.NAKSHATRAS_NE[g.nakshatra]}</td><td>{nd(g.pada)}</td><td>{g.id === "Lagna" ? "" : `${g.retrograde ? "वक्री" : "मार्गी"}${g.combust ? ", अस्त" : ""}`}</td><td>{E.SIGNS_NE[g.navamsa]}</td></tr>); })}</tbody>
          </table>

          <h3 className="cheena-heading">द्वादश भाव</h3>
          <table className="cheena-table">
            <thead><tr><th>भाव</th><th>राशि</th><th>भावेश</th><th>भावेश रहेको भाव</th><th>भावमा रहेका ग्रह</th><th>दृष्टि दिने ग्रह</th></tr></thead>
            <tbody>{houses.map((h) => (<tr key={h.house}><th>{nd(h.house)} {E.BHAVA_NAMES_NE[h.house - 1]}</th><td>{E.SIGNS_NE[h.sign]}</td><td>{E.GRAHAS_NE[h.lord]}</td><td>{nd(h.lordHouse)} ({E.SIGNS_NE[h.lordSign]})</td><td>{short(h.occupants)}</td><td>{short(h.aspectedBy)}</td></tr>))}</tbody>
          </table>

          <h3 className="cheena-heading">विंशोत्तरी महादशा</h3>
          <p className="cheena-balance">जन्म नक्षत्र {E.NAKSHATRAS_NE[c.nakshatra]} भएकाले जन्म समयमा <b>{E.GRAHAS_NE[c.dasha.lord]}</b>को महादशा: भुक्त {ymdNe(c.dasha.elapsed)}, <b>भोग्य {ymdNe(c.dasha.balance)}</b>।</p>
          <table className="cheena-table">
            <thead><tr><th>महादशा</th><th>वर्ष</th><th>देखि</th><th>सम्म</th><th>उमेर</th></tr></thead>
            <tbody>{c.dasha.mahadashas.map((p, i) => (<tr key={p.start}><th>{E.GRAHAS_NE[p.lord as E.Graha] ?? p.lord}</th><td>{i === 0 ? ymdNe(c.dasha.balance) : nd(E.VIMSOTTARI_YEARS[p.lord as E.Graha])}</td><td>{dateOf(p.start, tz).text}</td><td>{dateOf(p.end, tz).text}</td><td>{nd(Math.floor((p.start - chart.jd) / 365.2564))}–{nd(Math.floor((p.end - chart.jd) / 365.2564))}</td></tr>))}</tbody>
          </table>
          {maker.antardashas || spill ? null : footer}
        </div>
      </section>

      {maker.antardashas ? (
        <section className="cheena-page">
          <div className="cheena-frame" ref={last}>
            <h3 className="cheena-heading">विंशोत्तरी अन्तर्दशा</h3>
            <div className="cheena-antar">
              {c.dasha.mahadashas.slice(0, 9).map((p, i) => (
                <table key={p.start} className="cheena-table small">
                  <thead><tr><th colSpan={2}>{E.GRAHAS_NE[p.lord as E.Graha] ?? p.lord} महादशा</th></tr><tr><th>अन्तर्दशा</th><th>सम्म</th></tr></thead>
                  <tbody>{c.dasha.antardashas[i].map((s) => (<tr key={s.start}><th>{E.GRAHAS_NE[s.lord as E.Graha] ?? s.lord}</th><td>{dateOf(s.end, tz).text}</td></tr>))}</tbody>
                </table>
              ))}
            </div>
            {spill ? null : footer}
          </div>
        </section>
      ) : null}
      {spill ? (<section className="cheena-page"><div className="cheena-frame">{footer}</div></section>) : null}
    </>
  );
}

// ---------------------------------------------------------------- the view

/** Width and height of an A4 page in CSS pixels. */
const PAGE = { width: (210 / 25.4) * 96, height: (297 / 25.4) * 96, gap: 18 };

export function CheenaView() {
  const { current, chart } = useApp();
  const [people, setPeople] = useState<Record<string, Person>>(() => read("js.cheena", {}));
  const [maker, setMakerState] = useState<Maker>(() => read("js.cheenaMaker", DEFAULT_MAKER));
  const person = { ...NO_PERSON, ...people[current.id] };
  const setPerson = (patch: Partial<Person>) => setPeople((all) => ({ ...all, [current.id]: { ...NO_PERSON, ...all[current.id], ...patch } }));
  const setMaker = (patch: Partial<Maker>) => setMakerState((m) => ({ ...m, ...patch }));
  useEffect(() => localStorage.setItem("js.cheena", JSON.stringify(people)), [people]);
  useEffect(() => localStorage.setItem("js.cheenaMaker", JSON.stringify(maker)), [maker]);
  // The pages are A4 without a margin of the printer's own while this view is open.
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = "@page { size: A4; margin: 0; }";
    document.head.appendChild(style);
    return () => style.remove();
  }, []);
  // On the screen the pages are shown as wide as the column allows.
  const fit = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = fit.current;
    if (!el) return;
    const measure = () => setScale(Math.min(1, el.clientWidth / PAGE.width));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const [pages, setPages] = useState(maker.antardashas ? 3 : 2);
  const j = useMemo(() => E.janmaDetails(chart), [chart]);
  const text = (key: keyof Person, label: string, placeholder = "") => (<Field label={label}><input value={person[key]} placeholder={placeholder} onChange={(e) => setPerson({ [key]: e.target.value })} /></Field>);
  return (
    <>
      <ViewHead title="Cheena">
        <button className="btn primary" onClick={() => window.print()}>Print or save as PDF</button>
      </ViewHead>
      <div className="cheena-layout">
        <div className="cheena-form">
          <Card title="Details written on the cheena" note="Kept in this browser with the kundali. Type them as they should appear, in Devanagari; an empty line is left out.">
            <div className="form-stack">
              {text("name", "Name", current.name)}
              {text("nwaran", tx("Name given at the nwaran; the star's syllable is {0} ({1})", j.syllableDevanagari, j.syllable))}
              {text("father", "Father's name")}
              {text("mother", "Mother's name")}
              {text("grandfather", "Grandfather's name")}
              {text("gotra", "Gotra")}
              {text("place", "Birth place", [current.place, current.country].filter(Boolean).join(", "))}
              <Field label="Remarks"><textarea rows={2} value={person.remarks} onChange={(e) => setPerson({ remarks: e.target.value })} /></Field>
            </div>
          </Card>
          <Card title="Prepared by" note="Kept for every cheena made in this browser.">
            <div className="form-stack">
              <Field label="Astrologer"><input value={maker.astrologer} onChange={(e) => setMaker({ astrologer: e.target.value })} /></Field>
              <Field label="Address or contact"><input value={maker.address} onChange={(e) => setMaker({ address: e.target.value })} /></Field>
              <Field label="Paper"><Select value={maker.paper} onChange={(v) => setMaker({ paper: v })} options={[["yellow", "Yellow, as a cheena is written"], ["white", "White (less ink)"]]} /></Field>
              <Field label="Opening and closing verses" inline><input type="checkbox" checked={maker.verses} onChange={(e) => setMaker({ verses: e.target.checked })} /></Field>
              <Field label="Antardashas (a third page)" inline><input type="checkbox" checked={maker.antardashas} onChange={(e) => setMaker({ antardashas: e.target.checked })} /></Field>
            </div>
          </Card>
        </div>
        <div className="cheena-fit" ref={fit} style={{ height: (pages * PAGE.height + (pages - 1) * PAGE.gap) * scale }}>
          <div className={`cheena-doc paper-${maker.paper}`} lang="ne" style={{ transform: `scale(${scale})` }}>
            <CheenaPages person={person} maker={maker} saved={current} onPages={setPages} />
          </div>
        </div>
      </div>
    </>
  );
}
