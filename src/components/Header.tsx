import { useState } from "react";

const LINKS = [
  ["approach", "approach"],
  ["practice", "examples"],
  ["research", "research"],
  ["docs", "docs"],
] as const;

export function Header({ current, onGithub }: { current: string; onGithub: () => void }) {
  const [menu, setMenu] = useState(false);
  const close = () => setMenu(false);
  const active = (id: string) => current === id || (id === "practice" && current === "playground");
  return (
    <header className="sticky top-0 z-40 border-b border-[#1a1a1a] bg-[#0a0a0ae6] backdrop-blur-sm">
      <div className="shell flex min-h-[52px] items-center justify-between gap-6">
        <a href="#/" onClick={close} className="flex items-baseline gap-2" aria-label="SpecLab home">
          <span className="display ink text-[1.35rem] leading-none tracking-[0.02em] text-deep">SPECLAB</span>
          <span className="hidden text-[10.5px] text-[#5c5c5c] sm:inline">v0.2 · experimental</span>
        </a>
        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          {LINKS.map(([id, label]) => (
            <a key={id} href={`#/${id}`} aria-current={active(id) ? "page" : undefined} className={`text-[12.5px] transition-colors ${active(id) ? "text-ink" : "text-[#8a8a8a] hover:text-ink"}`}>
              {label}
            </a>
          ))}
          <button onClick={onGithub} className="text-[12.5px] text-[#8a8a8a] transition-colors hover:text-ink">github</button>
          <a href="#/playground" className="bkt bkt-red text-[12.5px]">playground</a>
        </nav>
        <button className="rounded-sm border border-[#2e2e2e] p-2 md:hidden" aria-label={menu ? "close menu" : "open menu"} aria-expanded={menu} aria-controls="mobile-nav" onClick={() => setMenu(!menu)}>
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4"><path d={menu ? "m4 4 12 12M16 4 4 16" : "M3 6h14M3 14h14"} stroke="currentColor" strokeWidth="1.4" /></svg>
        </button>
      </div>
      {menu && (
        <nav id="mobile-nav" aria-label="Mobile" className="flex flex-wrap gap-x-6 gap-y-2 border-t border-[#1a1a1a] px-6 py-3 md:hidden">
          {LINKS.map(([id, label]) => <a key={id} href={`#/${id}`} onClick={close} className="text-[13px] text-[#b5b5b5]">{label}</a>)}
          <button className="text-[13px] text-[#b5b5b5]" onClick={() => { close(); onGithub(); }}>github</button>
          <a href="#/playground" onClick={close} className="text-[13px] text-red">playground</a>
        </nav>
      )}
    </header>
  );
}
