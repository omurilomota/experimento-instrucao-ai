import { useEffect, useState } from "react";
import type { Example } from "./core";
import type { PilotTask } from "./data/pilot";
import { Header } from "./components/Header";
import { REPOSITORY_URL, SourceDialog } from "./components/SourceDialog";
import { loadWorkspace, readShared, saveWorkspace, starter, useRoute, type Workspace } from "./lib/workspace";
import { Benchmark } from "./pages/Benchmark";
import { Docs } from "./pages/Docs";
import { Examples } from "./pages/Examples";
import { Home } from "./pages/Home";
import { Playground } from "./pages/Playground";

const HOME_SECTIONS = ["problem", "approach", "practice", "research", "get-involved"];
const TITLES: Record<string, string> = { playground: "Playground", benchmark: "Benchmark", examples: "Examples", docs: "Documentation" };

interface Session { work: Workspace; previous?: Workspace; notice?: string; id: number; }

export default function App() {
  const [page, param] = useRoute();
  const [session, setSession] = useState<Session>(() => ({ work: loadWorkspace(), id: 0 }));
  const [source, setSource] = useState(false);
  const { work } = session;
  const home = !page || HOME_SECTIONS.includes(page);
  const current = home ? "home" : TITLES[page] ? page : "home";

  useEffect(() => { const t = setTimeout(() => saveWorkspace(work), 300); return () => clearTimeout(t); }, [work]);
  const replace = (next: Workspace, notice: string) => setSession((s) => ({ work: next, previous: s.work, notice, id: s.id + 1 }));

  useEffect(() => {
    if (page !== "s") return;
    const shared = readShared(param ?? "");
    if (shared) replace(shared, "Opened the shared contract.");
    else setSession((s) => ({ ...s, notice: "That link is incomplete, so the contract could not be opened." }));
    history.replaceState(null, "", "#/playground");
    dispatchEvent(new HashChangeEvent("hashchange"));
  }, [page, param]);

  useEffect(() => {
    document.title = current === "home" ? "SpecLab — give AI agents better-defined tasks" : `${TITLES[current]} | SpecLab`;
    if (current === "home" && HOME_SECTIONS.includes(page)) {
      requestAnimationFrame(() => document.getElementById(page)?.scrollIntoView({ block: "start" }));
    } else if (!(current === "docs" && param)) scrollTo(0, 0);
  }, [current, page, param]);

  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = document.querySelectorAll("[data-rv]");
    if (reduced) {
      els.forEach((el) => el.classList.add("on"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add("on");
            io.unobserve(entry.target);
          }
      },
      { threshold: 0.08 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [page]);

  const open = (e: Example) => { replace({ format: "dsl", text: e.source, registry: e.registry, diff: "" }, `Opened “${e.title}”.`); location.hash = "#/playground"; };
  const openTask = (t: PilotTask) => { replace({ format: "dsl", text: t.source, registry: "{}\n", diff: "" }, `Opened ${t.id}: ${t.title}. This is an editorial transcription of the pilot task.`); location.hash = "#/playground"; };
  const openGithub = () => REPOSITORY_URL ? window.open(REPOSITORY_URL, "_blank", "noopener,noreferrer") : setSource(true);

  return (
    <>
      <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
        <filter id="ink" x="-6%" y="-6%" width="112%" height="112%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.025 0.0325" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[70] opacity-[0.16] mix-blend-multiply" style={{ backgroundImage: "url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22240%22 height=%22240%22><filter id=%22n%22><feTurbulence type=%22fractalNoise%22 baseFrequency=%220.9%22 numOctaves=%222%22/></filter><rect width=%22240%22 height=%22240%22 filter=%22url(%23n)%22/></svg>')" }} />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[70] opacity-[0.03] mix-blend-screen" style={{ backgroundImage: "url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22240%22 height=%22240%22><filter id=%22n%22><feTurbulence type=%22fractalNoise%22 baseFrequency=%220.8%22 numOctaves=%222%22/></filter><rect width=%22240%22 height=%22240%22 filter=%22url(%23n)%22/></svg>')" }} />
      <Header current={page} onGithub={openGithub} />
      <main>
        {current === "home" && <Home openTask={openTask} openGithub={openGithub} />}
        {current !== "home" && <div className="shell pb-20">
          {current === "playground" && <Playground key={session.id} work={work} setWork={(w) => setSession((s) => ({ ...s, work: w }))} replace={(w) => replace(w, "Drafted from your request. Evidence is yours to add.")} undo={session.previous && (() => replace(session.previous!, "Restored the previous contract."))} notice={session.notice} />}
          {current === "benchmark" && <Benchmark openTask={openTask} />}
          {current === "examples" && <Examples onOpen={open} />}
          {current === "docs" && <Docs section={param} />}
        </div>}
      </main>
      <footer className="mt-8 border-t border-[#1a1a1a]">
        <div className="shell flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-5 text-[11px] text-[#5c5c5c]">
          <p><span className="display text-[13px] text-deep">SPECLAB</span> <span className="mx-2 text-[#3a3a3a]">/</span> open source · MIT license · everything runs in your browser</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <a href="#/playground" className="hover:text-ink">playground</a>
            <a href="#/docs" className="hover:text-ink">documentation</a>
            <button className="hover:text-ink" onClick={openGithub}>github</button>
            {current === "playground" && work.text !== starter.text && <button className="link" onClick={() => replace(starter, "Back to the first example.")}>reset playground</button>}
          </div>
        </div>
      </footer>
      <SourceDialog open={source} onClose={() => setSource(false)} />
    </>
  );
}
