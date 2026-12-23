import { useEffect, useMemo, useRef, useState } from "react";
import { Editor } from "../components/Editor";
import { Arrow, CheckIcon, CodeBlock, CopyIcon, FileIcon } from "../components/CodeBlock";
import { COPY } from "../data/content";
import { CONCEPTS, FORMAT_TABS, PILOT, PILOT_TASKS, type PilotTask } from "../data/pilot";
import { SAMPLE_DIFF, STARTER, analyze, checkDiff, validateSpec, emptySpec, type Format } from "../core";
import { cn } from "../utils/cn";

/* ---------- self-typing terminal, the hero centerpiece ---------- */

type Seg = { t: string; c?: string };
const SCENARIOS: { cmd: string; out: Seg[] }[] = [
  {
    cmd: "speclab validate page-title.spec",
    out: [
      { t: "" },
      { t: "page-title.spec   " },
      { t: "ok", c: "text-green" },
      { t: "   v0.2 · task page.title" },
      { t: "TITLE-001   " },
      { t: "covered", c: "text-green" },
      { t: "   manual · compare the tab title to the page heading" },
      { t: "" },
      { t: "1 of 1 requirements can be checked.   " },
      { t: "0 errors", c: "text-green" },
    ],
  },
  {
    cmd: "speclab validate page-title.spec",
    out: [
      { t: "" },
      { t: "page-title.spec:8   " },
      { t: "error E301", c: "text-red" },
      { t: "   nothing checks TITLE-001" },
      { t: 'hint: add to evidence: manual TITLE-001 "compare the tab title to the page heading"', c: "text-[#777]" },
      { t: "" },
      { t: "0 of 1 requirements can be checked.   " },
      { t: "1 error", c: "text-red" },
    ],
  },
];

function Terminal({ onOpen }: { onOpen: () => void }) {
  const reduced = useRef(typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [si, setSi] = useState(0);
  const [cmd, setCmd] = useState(reduced.current ? SCENARIOS[0].cmd : "");
  const [done, setDone] = useState<Seg[]>(reduced.current ? SCENARIOS[0].out : []);
  const [part, setPart] = useState<Seg | null>(reduced.current ? null : { t: "", c: SCENARIOS[0].out[0]?.c });
  const [typingCmd, setTypingCmd] = useState(!reduced.current);

  useEffect(() => {
    if (reduced.current) return;
    const sc = SCENARIOS[si];
    let dead = false;
    let timer = 0;
    const step = (fn: () => void, ms: number) => {
      timer = window.setTimeout(() => !dead && fn(), ms);
    };
    const typeCmd = (i: number) => {
      if (i <= sc.cmd.length) {
        setCmd(sc.cmd.slice(0, i));
        step(() => typeCmd(i + 1), 26);
      } else {
        setTypingCmd(false);
        step(() => typeLine(0, 0), 420);
      }
    };
    const typeLine = (li: number, ci: number) => {
      const seg = sc.out[li];
      if (!seg) {
        step(() => {
          setSi((s) => (s + 1) % SCENARIOS.length);
          setCmd("");
          setDone([]);
          setPart({ t: "", c: SCENARIOS[(si + 1) % SCENARIOS.length].out[0]?.c });
          setTypingCmd(true);
        }, 3200);
        return;
      }
      if (ci <= seg.t.length) {
        setPart({ t: seg.t.slice(0, ci), c: seg.c });
        step(() => typeLine(li, ci + 1), 7);
      } else {
        setDone((d) => [...d, seg]);
        setPart({ t: "", c: sc.out[li + 1]?.c });
        step(() => typeLine(li + 1, 0), seg.t === "" ? 120 : 130);
      }
    };
    typeCmd(0);
    return () => {
      dead = true;
      clearTimeout(timer);
    };
  }, [si]);

  const renderLine = (segs: Seg[], key: number | string, partial = false) => (
    <div key={key}>
      {segs.map((s, i) => (
        <span key={i} className={s.c}>{s.t}</span>
      ))}
      {partial && <span className="caret" aria-hidden="true" />}
    </div>
  );

  return (
    <div className="term" role="button" tabIndex={0} aria-label="Open the playground with this contract" onClick={onOpen} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())}>
      <div className="term-row">
        <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-deep" aria-hidden="true" />speclab — {PILOT.tasks} tasks · {PILOT.formats} formats</span>
        <span className="hidden sm:inline">zsh</span>
      </div>
      <div className="term-body" aria-live="off">
        <div><span className="text-deep">$ </span>{cmd}{typingCmd && <span className="caret" aria-hidden="true" />}</div>
        {!typingCmd && done.map((s, i) => renderLine([s], i))}
        {!typingCmd && part && renderLine([part], "p", true)}
      </div>
      <div className="term-hints">
        <span>enter — open this contract in the playground</span>
        <span className="hidden sm:inline">validates locally · nothing leaves your browser</span>
      </div>
    </div>
  );
}

/* ---------- live contract editor ---------- */

function ContractsDemo() {
  const original = PILOT_TASKS[1].source;
  const [text, setText] = useState(original);
  const analysis = useMemo(() => analyze(text, "dsl", "{}\n"), [text]);
  const errors = analysis.diagnostics.filter((d) => d.level === "error").length;
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-4 border border-b-0 border-[#262626] bg-[#0d0d0d] px-4 py-2.5">
        <span className="flex min-w-0 items-center gap-2 text-[11.5px] text-[#9c9c9c]"><FileIcon /><span className="truncate">page-title.spec</span></span>
        <span className="text-[11px] text-[#5c5c5c]">try deleting the evidence block</span>
      </div>
      <div className="h-[15.5rem] overflow-hidden border border-[#262626]">
        <Editor language="dsl" label="Editable example contract" value={text} onChange={setText} />
      </div>
      <div className="border border-t-0 border-[#262626] px-4 py-3">
        {analysis.trace.map((t, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)_5rem] items-center gap-3 py-1.5 text-[12.5px] sm:grid-cols-[minmax(0,1fr)_6rem_minmax(0,0.8fr)]">
            <span className="min-w-0 truncate"><span className="text-[#ffe6a3]">{t.id}</span> <span className="text-[#9c9c9c]">{t.text}</span></span>
            <svg viewBox="0 0 64 12" className="trace-line h-3 w-full text-green" aria-hidden="true">
              {t.covered ? <path d="M0 6H56" stroke="currentColor" strokeWidth="2" /> : <path d="M0 6H50" stroke="var(--color-red)" strokeWidth="2" strokeDasharray="5 5" />}
              <circle cx="58" cy="6" r="4" fill={t.covered ? "currentColor" : "none"} stroke={t.covered ? "currentColor" : "var(--color-red)"} strokeWidth="2" />
            </svg>
            <span className={cn("hidden truncate sm:block", t.covered ? "text-[#9c9c9c]" : "text-red")}>{t.covered ? t.checks[0]?.label : "nothing checks this"}</span>
          </div>
        ))}
        <div className="mt-2 flex items-center justify-between gap-4 border-t border-[#1d1d1d] pt-2.5 text-[11.5px]">
          <span className={errors ? "text-red" : "text-green"}>{errors ? `${errors} ${errors === 1 ? "error" : "errors"}` : "clean"} · {analysis.diagnostics.length - errors} warnings</span>
          {text !== original && (
            <button className="link text-[11.5px] text-[#9c9c9c]" onClick={() => setText(original)}>reset</button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- the measurable slider ---------- */

function MeasurableDemo() {
  const [n, setN] = useState(0);
  const text = n === 0 ? "the page loads fast" : `the page loads in under ${n * 50} ms`;
  const vague = useMemo(() => {
    const spec = emptySpec();
    spec.speclab = "0.2";
    spec.task = "measurable.demo";
    spec.intent.goal = "A requirement a timer can fail";
    spec.acceptance = [{ id: "PERF-001", text }];
    spec.evidence = [{ kind: "manual", ref: "PERF-001", how: "time the page with devtools" }];
    return validateSpec(spec, {}).some((d) => d.code === "W302");
  }, [text]);
  return (
    <div className="min-w-0 border border-[#262626] bg-[#0d0d0d]">
      <div className="flex items-center justify-between gap-4 border-b border-[#1d1d1d] px-4 py-2.5 text-[11.5px] text-[#9c9c9c]">
        <span>how measurable is this requirement?</span>
        <span className="text-[#5c5c5c]">drag the slider</span>
      </div>
      <div className="px-4 py-5 sm:px-5">
        <input type="range" min={0} max={12} step={1} value={n} onChange={(e) => setN(+e.target.value)} aria-label="Measurability" className="w-full" />
        <div className="mt-2 flex justify-between text-[10.5px] text-[#5c5c5c]"><span>a word</span><span>a number</span></div>
        <div className="mt-5 overflow-x-auto whitespace-nowrap text-[12.5px]">
          <span className="text-[#f2f2f2] font-semibold">require</span> <span className="text-[#ffe6a3]">PERF-001</span> <span className={vague ? "text-red" : "text-pink"}>"{text}"</span>
        </div>
        <p className="mt-4 min-h-10 border-t border-[#1d1d1d] pt-3 text-[12.5px]" role="status">
          {vague ? (
            <span className="text-red">W302 · "fast" — two people could judge this differently. it will not fail a test.</span>
          ) : (
            <span className="text-green">measurable · a timer can prove it. the validator stays quiet.</span>
          )}
        </p>
      </div>
    </div>
  );
}

/* ---------- diff checker ---------- */

function DiffDemo() {
  const starterSpec = useMemo(() => analyze(STARTER.source, "dsl", null).spec!, []);
  const [diff, setDiff] = useState(SAMPLE_DIFF);
  const findings = useMemo(() => checkDiff(starterSpec, diff), [starterSpec, diff]);
  const tag = { broken: "text-red", unknown: "text-amber", held: "text-green" };
  return (
    <div className="mt-14 grid gap-10 lg:grid-cols-2">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-4 border border-b-0 border-[#262626] bg-[#0d0d0d] px-4 py-2.5 text-[11.5px] text-[#9c9c9c]">
          <span>git diff — the agent's output</span>
          <button className="link text-[11.5px] text-[#9c9c9c]" onClick={() => setDiff(SAMPLE_DIFF)}>load the sample</button>
        </div>
        <textarea value={diff} onChange={(e) => setDiff(e.target.value)} spellCheck={false} wrap="off" aria-label="Paste a git diff" className="field code block h-72 resize-y rounded-none border-[#262626]" />
        <p className="mt-2 text-[11px] text-[#5c5c5c]">checked against the dashboard.filters contract · scope and forbid/preserve rules</p>
      </div>
      <div className="min-w-0" aria-live="polite">
        {!diff.trim() ? (
          <p className="text-[#777]">paste a diff to check it against the contract.</p>
        ) : !findings.length ? (
          <p className="text-[#777]">this contract sets no limits a diff can check.</p>
        ) : (
          <ul className="border-t border-[#1d1d1d]">
            {findings.map((f, i) => (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 border-b border-[#1d1d1d] py-3.5">
                <span className="code text-[12.5px] text-ink">{f.rule}</span>
                <span className={cn("text-[11px] uppercase tracking-[0.08em]", tag[f.result])}>{f.result}</span>
                <span className="col-span-2 text-[12.5px] text-[#9c9c9c] [overflow-wrap:anywhere] sm:col-span-1">{f.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------- the page ---------- */

export function Home({ openTask, openGithub }: { openTask: (task: PilotTask) => void; openGithub: () => void }) {
  const [taskId, setTaskId] = useState<PilotTask["id"]>("T02");
  const [format, setFormat] = useState<Format>("dsl");
  const [status, setStatus] = useState("");
  const task = PILOT_TASKS.find((t) => t.id === taskId)!;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied to clipboard.");
    } catch {
      setStatus("copy was blocked by the browser. select the code instead.");
    }
  };

  return (
    <div className="shell">
      {/* 01 — hero */}
      <section id="hero" className="band band-first" data-rv>
        <div>
          <p className="rail-kicker">01 · introduction</p>
          <p className="mt-3 text-[12.5px] text-[#777]">open source · experimental · community-driven</p>
          <nav className="rail-links" aria-label="On this page">
            <a href="#problem">the problem</a>
            <a href="#approach">our approach</a>
            <a href="#practice">see it in practice</a>
            <a href="#research">research & benchmark</a>
          </nav>
        </div>
        <div className="min-w-0">
          <h1 className="max-w-[30ch] text-[clamp(27px,3.6vw,46px)] font-medium leading-[1.22] tracking-[-0.015em]">
            {COPY.hero.title.split("better-defined")[0]}
            <span className="text-red">{COPY.hero.title.split("better-defined")[1]}</span>
          </h1>
          <p className="mt-5 max-w-[46ch] text-[16px] text-[#c9c9c9]">{COPY.hero.subtitle}</p>
          <p className="mt-2 max-w-[52ch] text-[13.5px] text-[#8a8a8a]">{COPY.hero.description}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-2 gap-y-3">
            <a className="bkt" href="#/docs/language">{COPY.hero.explore}</a>
            <a className="bkt" href="#/benchmark">{COPY.hero.benchmark}</a>
            <a className="bkt bkt-red" href="#/playground">open playground</a>
          </div>
          <div className="mt-12 select-none" aria-hidden="true">
            <span className="display ink text-deep text-[clamp(58px,11.5vw,142px)] leading-[0.95]">SPECLAB</span>
            <span className="blink ml-[0.06em] inline-block h-[0.72em] w-[0.42em] translate-y-[0.06em] bg-[#f2f2f2]" />
          </div>
          <div className="mt-10">
            <Terminal onOpen={() => { openTask(PILOT_TASKS[1]); location.hash = "#/playground"; }} />
          </div>
        </div>
      </section>

      {/* 02 — the problem */}
      <section id="problem" className="band" data-rv>
        <div>
          <p className="rail-num ink" aria-hidden="true">02</p>
          <p className="rail-kicker mt-3">the problem</p>
          <h2 className="rail-title">{COPY.problem.title}</h2>
        </div>
        <div className="min-w-0 max-w-[62ch]">
          <p className="text-[15px]"><span className="text-deep">&gt;&nbsp;</span><span className="text-[#c9c9c9]">"fix the page title."</span></p>
          <p className="mt-7 text-[14.5px] leading-[1.75] text-[#b5b5b5]">{COPY.problem.first}</p>
          <p className="mt-4 text-[14.5px] leading-[1.75] text-[#b5b5b5]">{COPY.problem.second}</p>
          <p className="mt-4 text-[14.5px] leading-[1.75] text-[#e6e6e6]">{COPY.problem.third}</p>
        </div>
      </section>

      {/* 03 — our approach */}
      <section id="approach" className="band" data-rv>
        <div>
          <p className="rail-num ink" aria-hidden="true">03</p>
          <p className="rail-kicker mt-3">our approach</p>
          <h2 className="rail-title">{COPY.approach.title}</h2>
          <p>{COPY.approach.intro}</p>
        </div>
        <div className="min-w-0">
          {CONCEPTS.map((c, i) => (
            <div key={c.name} className="concept-row">
              <span className="text-[13.5px]"><span className="text-deep">[</span> {c.name.toLowerCase()} <span className="text-deep">]</span></span>
              <span className="min-w-0"><span className="block text-[14px] text-ink">{CONCEPT_QUESTIONS[i]}</span><span className="mt-0.5 block text-[12.5px] text-[#777]">{c.description}</span></span>
              <code className="text-[12px] text-[#ffe6a3]">{c.example}</code>
            </div>
          ))}
          <p className="mt-6 text-[13.5px] text-[#8a8a8a]">{COPY.approach.conclusion}</p>

          <div className="mt-14 grid gap-8 xl:grid-cols-2">
            <ContractsDemo />
            <MeasurableDemo />
          </div>
        </div>
      </section>

      {/* 04 — see it in practice */}
      <section id="practice" className="band" data-rv>
        <div>
          <p className="rail-num ink" aria-hidden="true">04</p>
          <p className="rail-kicker mt-3">see it in practice</p>
          <h2 className="rail-title">{COPY.practice.title}</h2>
          <p>{COPY.practice.intro}</p>
        </div>
        <div className="min-w-0">
          <div role="tablist" aria-label="Pilot task" className="grid border border-[#262626] sm:grid-cols-2">
            {PILOT_TASKS.map((t) => (
              <button key={t.id} role="tab" tabIndex={t.id === taskId ? 0 : -1} aria-selected={t.id === taskId} aria-controls="pilot-example" id={`tab-${t.id}`} onClick={() => { setTaskId(t.id); setStatus(""); }} onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); const other = PILOT_TASKS.find((x) => x.id !== t.id)!; setTaskId(other.id); document.getElementById(`tab-${other.id}`)?.focus(); } }} className={cn("task-tab", t.id === taskId && "is-selected")}>
                <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <span className="eyebrow text-[#8a8a8a]">{t.id} <span className="mx-1 text-[#4a4a4a]">/</span> {t.repo}</span>
                  <span className="flex items-center gap-1 text-[11px] text-green"><CheckIcon />4/4 formats approved</span>
                </span>
                <span className="mt-1.5 block text-[15.5px] font-medium text-ink">{t.title}</span>
              </button>
            ))}
          </div>
          <div id="pilot-example" role="tabpanel" aria-labelledby={`tab-${taskId}`} className="mt-6 overflow-hidden border border-[#262626] bg-[#0d0d0d]">
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-b border-[#1d1d1d] px-3 sm:px-4">
              <div role="tablist" aria-label="Specification format" className="flex overflow-x-auto">
                {FORMAT_TABS.map((f) => (
                  <button key={f.id} id={`format-${f.id}`} role="tab" tabIndex={format === f.id ? 0 : -1} aria-selected={format === f.id} aria-controls="format-panel" onClick={() => { setFormat(f.id); setStatus(""); }} onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); const index = FORMAT_TABS.findIndex((x) => x.id === f.id); const next = FORMAT_TABS[(index + (e.key === "ArrowRight" ? 1 : -1) + FORMAT_TABS.length) % FORMAT_TABS.length]; setFormat(next.id); document.getElementById(`format-${next.id}`)?.focus(); } }} className={cn("ftab", format === f.id && "is-selected")}>
                    {f.label}
                  </button>
                ))}
              </div>
              <button className="rounded-sm p-2 text-[#777] transition-colors hover:bg-[#1a1a1a] hover:text-ink" aria-label="Copy specification" title="Copy specification" onClick={() => copy(task.formats[format])}><CopyIcon /></button>
            </div>
            <div id="format-panel" role="tabpanel" aria-labelledby={`format-${format}`} className="h-[21rem] overflow-auto">
              <CodeBlock text={task.formats[format]} plain={format === "prose"} className="min-h-full p-4 sm:p-5" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[#1d1d1d] px-4 py-2 text-[11px] text-[#777]">
              <span>{task.fileName.replace(".spec", `.${FORMAT_TABS.find((f) => f.id === format)!.extension}`)}</span>
              <span role="status">{status || (format === "prose" ? "task description from the pilot brief" : "same requirements, different representation")}</span>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 text-[12.5px] text-[#8a8a8a]">
            <p className="max-w-[52ch]">{task.description} <span className="text-[#5c5c5c]">Reference context: {task.context}.</span></p>
            <a className="link whitespace-nowrap" href={task.repoUrl} target="_blank" rel="noreferrer">{task.repo} repository <Arrow diagonal /></a>
          </div>
          <p className="mt-3 max-w-[62ch] text-[11.5px] text-[#5c5c5c]">{COPY.practice.provenance}</p>
          <div className="mt-6">
            <button className="bkt bkt-red" onClick={() => openTask(task)}>{COPY.practice.explore}</button>
          </div>
          <p className="mt-8 text-[12.5px] text-[#8a8a8a]">our pilot tested different representations of this same task: {COPY.practice.formats}</p>
        </div>
      </section>

      {/* 05 — research & benchmark */}
      <section id="research" className="band" data-rv>
        <div>
          <p className="rail-num ink" aria-hidden="true">05</p>
          <p className="rail-kicker mt-3">research & benchmark</p>
          <h2 className="rail-title">{COPY.research.title}</h2>
          <p>{COPY.research.question}</p>
        </div>
        <div className="min-w-0">
          <p className="max-w-[56ch] text-[14px] text-[#b5b5b5]">{COPY.research.method}</p>
          <dl className="stats-grid mt-8 grid grid-cols-2 border-y border-[#1d1d1d] lg:grid-cols-4">
            <div><dt>successful executions</dt><dd>{PILOT.successfulExecutions}<span>/{PILOT.executions}</span></dd></div>
            <div><dt>acceptance criteria passed</dt><dd>{PILOT.acceptancePassed}<span>/{PILOT.acceptanceTotal}</span></dd></div>
            <div><dt>specification formats</dt><dd>{PILOT.formats}</dd></div>
            <div><dt>validated real-world tasks</dt><dd>{PILOT.tasks}</dd></div>
          </dl>
          <p className="mt-5 max-w-[62rem] border-l-2 border-deep pl-4 text-[12.5px] leading-[1.7] text-[#9c9c9c]">{PILOT.caveat}</p>

          <div className="mt-10 overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#3a3a3a]">
                  <th className="py-2.5 pr-4 text-[11px] font-medium uppercase tracking-[0.08em] text-[#777]">task / repository</th>
                  {["natural language", "markdown", "json", "experimental dsl"].map((f) => (
                    <th key={f} className="py-2.5 pr-4 text-[11px] font-medium uppercase tracking-[0.08em] text-[#777]">{f}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PILOT_TASKS.map((t) => (
                  <tr key={t.id} className="border-b border-[#1d1d1d] align-top">
                    <th scope="row" className="py-4 pr-4 font-normal">
                      <button className="link text-left text-[13.5px] text-ink" onClick={() => openTask(t)}>{t.id} — {t.title}</button>
                      <a href={t.repoUrl} target="_blank" rel="noreferrer" className="mt-1 block text-[11.5px] text-[#777] hover:text-red">{t.repo}</a>
                    </th>
                    {["prose", "markdown", "json", "dsl"].map((f) => (
                      <td key={f} className="py-4 pr-4">
                        <span className="flex items-center gap-1.5 text-[12px] text-green"><CheckIcon />passed</span>
                        {f === "json" && <span className="mt-1 block text-[10.5px] uppercase tracking-[0.08em] text-red">fewest tokens</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8 max-w-[62ch] space-y-4 text-[13.5px] leading-[1.7]">
            <p className="text-[#b5b5b5]">{COPY.research.finding}</p>
            <p className="font-medium text-ink">{COPY.research.disclaimer}</p>
            <p className="text-[#8a8a8a]">{COPY.research.future}</p>
          </div>
          <a className="bkt mt-6 inline-flex" href="#/benchmark">{COPY.research.explore}</a>

          <h3 className="mt-16 text-[17px] font-medium text-ink">after the agent finishes, check its diff</h3>
          <p className="mt-2 max-w-[56ch] text-[13px] text-[#8a8a8a]">scope and constraints can be compared with what actually changed. try the sample: it breaks two rules on purpose.</p>
          <DiffDemo />
        </div>
      </section>

      {/* 06 — get involved */}
      <section id="get-involved" className="band" data-rv>
        <div>
          <p className="rail-num ink" aria-hidden="true">06</p>
          <p className="rail-kicker mt-3">get involved</p>
          <h2 className="rail-title">{COPY.involved.title}</h2>
        </div>
        <div className="min-w-0 max-w-[62ch]">
          <p className="text-[14.5px] leading-[1.75] text-[#c9c9c9]">{COPY.involved.intro}</p>
          <p className="mt-4 text-[13.5px] leading-[1.75] text-[#8a8a8a]">{COPY.involved.welcome}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-2 gap-y-3">
            <button className="bkt bkt-red" onClick={openGithub}>{COPY.involved.github}</button>
            <a className="bkt" href="#/docs">{COPY.involved.docs}</a>
            <a className="bkt" href="#/playground">{COPY.involved.playground}</a>
            <a className="link ml-1 text-[12.5px] text-[#8a8a8a]" href="#/docs/contributing">contribute</a>
          </div>
        </div>
      </section>
    </div>
  );
}

const CONCEPT_QUESTIONS = CONCEPTS.map((c) => c.question);
