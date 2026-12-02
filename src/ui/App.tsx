/** Application shell: navigation, the current chart's header and the active view. */
import { Component, ReactNode, useEffect, useState } from "react";
import { BirthDialog, ChartsDialog } from "./BirthDialog";
import { CheenaView } from "./Cheena";
import { McpView } from "./Mcp";
import { SavedChart, fmtBirth, fmtGeo, fmtTz, setShellHandler, useApp } from "./store";
import { HousesView, KundaliView, LifePeriodsView } from "./views0";
import { AshtakavargaView, BasicsView, ChartsView, DasaView, OverviewView, StrengthView, YogasView } from "./views1";
import { AnnualView, ChakraView, KpView, MatchingView, MundaneView, PanchangaView, SettingsView, TransitView } from "./views2";

const NAV: { group: string; items: [string, string, string, () => React.JSX.Element][] }[] = [
  { group: "Kundali", items: [["kundali", "Kundali", "◈", KundaliView], ["houses", "Houses", "❋", HousesView], ["periods", "Vimsottari dasha", "⏳", LifePeriodsView], ["cheena", "Cheena", "✎", CheenaView], ["matching", "Matching for marriage", "∞", MatchingView], ["panchanga", "Panchanga", "☽", PanchangaView]] },
  { group: "Detailed calculations", items: [["overview", "Summary", "▤", OverviewView], ["charts", "Divisional charts", "▦", ChartsView], ["basics", "Longitudes and factors", "☉", BasicsView], ["dasas", "All dasha systems", "⌛", DasaView], ["strengths", "Strengths", "▮", StrengthView], ["ashtakavarga", "Ashtakavarga", "⁘", AshtakavargaView], ["yogas", "Yogas", "✦", YogasView], ["kp", "KP and cusps", "⌖", KpView], ["chakras", "Chakras", "❂", ChakraView]] },
  { group: "Through time", items: [["transits", "Transits", "↻", TransitView], ["annual", "Annual charts", "◴", AnnualView], ["mundane", "Searches", "⚲", MundaneView]] },
  { group: "", items: [["mcp", "MCP connector", "⇄", McpView], ["settings", "Settings", "⚙", SettingsView]] },
];

/** A view that fails says so in its own place; the list of views and the other views keep working. */
class ViewBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="card" style={{ padding: "18px 20px" }} role="alert">
        <h3>This view could not be shown</h3>
        <p className="muted">{this.state.error.message || String(this.state.error)}</p>
        <p>The kundali and what you entered are unchanged. Open another view from the list, or reload the page.</p>
      </section>
    );
  }
}

export function App() {
  const { current, chart, display, setDisplay } = useApp();
  const [view, setView] = useState(() => location.hash.slice(1) || "kundali");
  const [dialog, setDialog] = useState<null | "charts" | "new" | SavedChart>(null);
  const go = (id: string) => {
    setView(id);
    history.replaceState(null, "", `#${id}`);
    document.querySelector(".content")?.scrollTo({ top: 0 });
    // A view opened from a button on a page: bring its entry in the list of views into sight.
    requestAnimationFrame(() => document.querySelector(".nav-item.is-active")?.scrollIntoView({ block: "nearest", inline: "nearest" }));
  };
  // Views ask the shell to open the birth dialog or to show another view.
  useEffect(() => {
    setShellHandler((r) => (r.type === "new" ? setDialog("new") : r.type === "edit" ? setDialog(current) : go(r.view)));
    return () => setShellHandler(() => undefined);
  }, [current]); // eslint-disable-line
  const View = NAV.flatMap((g) => g.items).find(([id]) => id === view)?.[3] ?? KundaliView;
  const b = chart.birth;
  const navItem = ([id, label, glyph]: (typeof NAV)[number]["items"][number]) => (
    <button key={id} className={`nav-item${view === id ? " is-active" : ""}`} onClick={() => go(id)}><span className="glyph" aria-hidden="true">{glyph}</span>{label}</button>
  );
  return (
    <div className="app" data-view={view}>
      <nav className="sidebar" aria-label="Views">
        <div className="brand">
          <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="var(--accent)" /><g fill="none" stroke="var(--accent-ink)" strokeWidth="2.6" strokeLinejoin="round"><rect x="12" y="12" width="40" height="40" /><path d="M12 12 52 52M52 12 12 52M32 12 52 32 32 52 12 32Z" /></g></svg>
          <div><div className="brand-name">Jyotish Studio</div><div className="brand-tag">Kundali and cheena</div></div>
        </div>
        <div className="nav-scroll">
          {NAV.filter((g) => g.group).map((g) => (
            <div key={g.group} style={{ display: "contents" }}>
              <div className="nav-group">{g.group}</div>
              {g.items.map(navItem)}
            </div>
          ))}
        </div>
        <div className="nav-foot">{NAV.filter((g) => !g.group).flatMap((g) => g.items).map(navItem)}</div>
      </nav>
      <div className="main">
        <header className="topbar">
          <div className="topbar-title">
            <h1>{b.name || "Untitled chart"}</h1>
            <div className="topbar-sub">{fmtBirth(b)} ({fmtTz(b.tz)}) · {b.place ? `${b.place}${b.country ? `, ${b.country}` : ""}` : ""}{b.place ? " · " : ""}{fmtGeo(b.lat, "N", "S")}, {fmtGeo(b.lon, "E", "W")}</div>
          </div>
          <div className="topbar-actions">
            <button className="btn" aria-label="Edit birth details" onClick={() => setDialog(current)}><span className="wide-only">Edit birth details</span><span className="narrow-only">Edit</span></button>
            <button className="btn" aria-label="Saved kundalis" onClick={() => setDialog("charts")}><span className="wide-only">Saved kundalis</span><span className="narrow-only">Saved</span></button>
            <button className="btn primary" aria-label="New kundali" onClick={() => setDialog("new")}><span className="wide-only">New kundali</span><span className="narrow-only">New</span></button>
            <button className="btn ghost lang-toggle" lang={display.language === "ne" ? "en" : "ne"} title={display.language === "ne" ? "Show the site in English" : "नेपालीमा हेर्नुहोस्"} aria-label={display.language === "ne" ? "Show the site in English" : "नेपालीमा हेर्नुहोस्"} onClick={() => setDisplay(display.language === "ne" ? { language: "en", lettering: "latin" } : { language: "ne", lettering: "devanagari" })}>{display.language === "ne" ? "EN" : "ने"}</button>
            <button className="btn ghost" title="Switch between light and dark" aria-label="Switch theme" onClick={() => setDisplay({ theme: display.theme === "dark" ? "light" : "dark" })}>{display.theme === "dark" ? "☀" : "☾"}</button>
            <button className="btn ghost" title="Print this view" aria-label="Print" onClick={() => window.print()}>⎙</button>
          </div>
        </header>
        <main className="content">
          <ViewBoundary key={`${view}:${current.id}`}><View /></ViewBoundary>
          <footer className="site-foot">Built by <a href="https://ksubedi.com.np" target="_blank" rel="noopener">Kushal Subedi</a></footer>
        </main>
      </div>
      {dialog === "charts" ? <ChartsDialog onClose={() => setDialog(null)} onNew={() => setDialog("new")} onEdit={(c) => setDialog(c)} /> : null}
      {dialog === "new" ? <BirthDialog initial={null} onClose={() => setDialog(null)} /> : null}
      {dialog && typeof dialog === "object" ? <BirthDialog initial={dialog.id === "now" ? { ...dialog, id: `c-${Date.now()}` } : dialog} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
