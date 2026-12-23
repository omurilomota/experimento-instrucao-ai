import { useState } from "react";
import { Editor } from "../components/Editor";
import { EXAMPLES, type Example } from "../core";
import { cn } from "../utils/cn";

export function Examples({ onOpen }: { onOpen: (e: Example) => void }) {
  const [id, setId] = useState(EXAMPLES[0].id);
  const current = EXAMPLES.find((e) => e.id === id)!;
  return (
    <>
      <header className="pt-6 lg:pt-10">
        <h1 className="text-4xl leading-[1.05] sm:text-5xl">Contracts to start from</h1>
        <p className="mt-4 max-w-[38rem] text-lg leading-snug text-mute">Invented projects, common kinds of work. Every one passes the validator. Open one and change it to fit yours.</p>
      </header>
      <div className="mt-10 grid gap-x-10 gap-y-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <ul className="border-t border-rule lg:self-start">
          {EXAMPLES.map((e) => (
            <li key={e.id} className="border-b border-rule">
              <button aria-pressed={e.id === id} onClick={() => setId(e.id)} className={cn("block w-full px-3 py-2.5 text-left transition-colors", e.id === id ? "bg-[#121212] text-ink" : "hover:bg-[#101010]")}>
                <span className="block leading-snug font-medium">{e.title}</span>
                <span className={cn("block text-[0.88rem]", e.id === id ? "text-[#8a8a8a]" : "text-[#666]")}>{e.kind}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
            <p className="max-w-[34rem] text-xl leading-snug">{current.lesson}</p>
            <button className="btn btn-main" onClick={() => onOpen(current)}>
              Open in playground
            </button>
          </div>
          <div className="mt-5 border border-[#2e2e2e]">
            <Editor key={id} language="dsl" label={`Contract: ${current.title}`} value={current.source} />
          </div>
        </div>
      </div>
    </>
  );
}
