import { useMemo, useState, type ChangeEvent, type ReactNode } from "react";
import { Arrow, CheckIcon } from "../components/CodeBlock";
import { Stats } from "../components/Stats";
import { PILOT, PILOT_TASKS, type PilotTask } from "../data/pilot";
import { EXAMPLES, FORMATS, STARTER, analyze, floorAfterPerfect, printJson, printers, runsNeeded, runsSchema, summarize, type RunFile } from "../core";
import { download, useTokenCounter } from "../lib/workspace";

const percent = (n: number) => `${Math.round(n * 100)}%`;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-14"><h2 className="max-w-[32ch] text-3xl leading-tight">{title}</h2>{children}</section>;
}

export function Benchmark({ openTask }: { openTask: (task: PilotTask) => void }) {
  return (
    <>
      <header className="pt-10 pb-8 lg:pt-14">
        <p className="eyebrow text-green">Research & benchmark</p>
        <h1 className="mt-3 text-4xl leading-[1.05] sm:text-5xl">Research, not assumptions.</h1>
        <p className="mt-4 max-w-[42rem] text-lg leading-snug text-mute">Does the way we describe a task influence how an AI agent performs? We are testing this question with real software repositories and independent agent executions.</p>
      </header>
      <Stats />
      <p className="mt-5 max-w-[62rem] border-l-2 border-green pl-4 text-[0.94rem] text-mute">{PILOT.caveat}</p>

      <Section title="Two real tasks. Four representations.">
        <p className="mt-3 max-w-[42rem] text-mute">Each task was tested in Natural Language, Markdown, JSON and the experimental DSL. The pilot had one execution per task-format combination.</p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[42rem] border-collapse text-left">
            <thead><tr className="border-b-2 border-[#3a3a3a]"><th className="py-3 pr-4 font-medium text-mute">Task / repository</th>{["Natural Language", "Markdown", "JSON", "Experimental DSL"].map((f) => <th key={f} className="py-3 pr-4 font-medium text-mute">{f}</th>)}</tr></thead>
            <tbody>{PILOT_TASKS.map((t) => <tr key={t.id} className="border-b border-rule"><th scope="row" className="py-4 pr-4 font-normal"><button className="link text-left font-medium" onClick={() => openTask(t)}>{t.id} — {t.title}</button><a href={t.repoUrl} target="_blank" rel="noreferrer" className="mt-1 block text-[0.88rem] text-mute hover:underline">{t.repo}</a></th>{["prose", "markdown", "json", "dsl"].map((f) => <td key={f} className="py-4 pr-4"><span className="flex items-center gap-1 text-green"><CheckIcon />Passed</span></td>)}</tr>)}</tbody>
          </table>
        </div>
      </Section>

      <Section title="What we observed">
        <div className="mt-4 grid gap-x-14 gap-y-4 md:grid-cols-2">
          <p>JSON consumed fewer tokens in this pilot. Our experimental DSL did not demonstrate a correctness advantage.</p>
          <p className="text-mute">All four formats passed all 48 acceptance criteria. That is an encouraging first result, not evidence that the formats are equally good on harder tasks.</p>
        </div>
        <p className="mt-5 font-medium">This is preliminary research, not a claim of superiority.</p>
      </Section>

      <Section title="Methodology and limits">
        <ul className="mt-4 max-w-[46rem] list-disc space-y-2 pl-5 marker:text-mute">
          <li>Two validated software engineering tasks in real repositories: React-admin and Twenty CRM.</li>
          <li>Four representations of each task, with one independent agent execution for each combination.</li>
          <li>Success and criteria totals are reported from the pilot brief. The original prompts, repository revisions, harness, model versions and per-run logs were not supplied.</li>
          <li>Per-format token totals, costs and latencies are not shown because the raw data is unavailable. No values have been estimated.</li>
          <li>With no failures, this pilot cannot establish a correctness advantage or a statistically significant difference.</li>
        </ul>
        <p className="mt-5 max-w-[46rem]">We are expanding the benchmark to investigate more complex tasks, consistency and recovery after feedback.</p>
      </Section>

      <Section title="Read your own runs">
        <Explorer />
      </Section>

      <details className="mt-14 border-y border-rule py-5">
        <summary className="font-medium">Explore sample size and token-counting tools <span className="ml-2 text-[0.88rem] font-normal text-mute">Not pilot results</span></summary>
        <PerfectScore />
        <Size />
        <Planner />
      </details>
      <a className="link mt-8 inline-flex items-center gap-2" href="#/practice">Back to the real task examples <Arrow /></a>
    </>
  );
}

function PerfectScore() {
  return <Section title="A perfect score leaves uncertainty"><p className="mt-3 max-w-[42rem]">If an agent passes 8 of 8, its true success rate could still be as low as {percent(floorAfterPerfect(8))}. The same bound for 2 of 2 is {percent(floorAfterPerfect(2))}.</p><p className="mt-3 text-[0.88rem] text-mute">One-sided 95% exact bound, treating executions as independent. This is not a confidence interval for the format comparison.</p></Section>;
}

function Size() {
  const count = useTokenCounter();
  const sizes = useMemo(() => {
    if (!count) return null;
    const specs = [STARTER, ...EXAMPLES].map((e) => analyze(e.source, "dsl", e.registry).spec!);
    const total = (print: (s: (typeof specs)[number]) => string) => specs.reduce((n, s) => n + count(print(s)), 0);
    return [...FORMATS.map((f) => ({ label: f.label, tokens: total(printers[f.id]) })), { label: "JSON, no whitespace", tokens: total((s) => printJson(s, true)) }].sort((a, b) => a.tokens - b.tokens);
  }, [count]);
  return <Section title="Count example contracts, not agent runs"><p className="mt-3 max-w-[42rem]">This measures the starter and six illustrative contracts on this site. It does not measure the pilot. The browser uses cl100k_base; other models can count differently.</p><div className="mt-4 max-w-lg">{sizes ? sizes.map((s) => <div key={s.label} className="flex justify-between border-b border-rule py-2"><span>{s.label}</span><span className="font-mono tabular-nums">{s.tokens.toLocaleString("en-US")}</span></div>) : <p className="text-mute">Counting tokens…</p>}</div></Section>;
}

function Planner() {
  const [base, setBase] = useState(80);
  const [gain, setGain] = useState(10);
  const better = Math.min(99, base + gain);
  const n = runsNeeded(base / 100, better / 100);
  return <Section title="Plan a larger comparison"><div className="mt-6 grid max-w-[60rem] gap-x-14 gap-y-8 md:grid-cols-2 md:items-center"><div className="space-y-6"><label className="block"><span className="flex justify-between gap-4">Weaker format <b className="font-semibold tabular-nums">{base}%</b></span><input type="range" min={30} max={95} step={5} value={base} onChange={(e) => setBase(+e.target.value)} className="mt-2 w-full" /></label><label className="block"><span className="flex justify-between gap-4">Improvement to detect <b className="font-semibold tabular-nums">{better - base} points</b></span><input type="range" min={2} max={30} step={1} value={gain} onChange={(e) => setGain(+e.target.value)} className="mt-2 w-full" /></label></div><p className="text-lg leading-snug" aria-live="polite"><span className="block text-4xl font-semibold tabular-nums">{n.toLocaleString("en-US")} runs</span><span className="mt-2 block text-mute">per format to tell {base}% from {better}%. The pilot had 8 runs in total.</span></p></div><p className="mt-4 text-[0.88rem] text-mute">Two-proportion test, 5% significance, 80% power, one pair of formats. This is planning, not a claim about the pilot.</p></Section>;
}

const TEMPLATE = JSON.stringify({ name: "My benchmark", runs: [{ task: "task-name", format: "dsl", model: "model-name", criteriaPassed: 0, criteriaTotal: 6, inputTokens: 0, outputTokens: 0, costUsd: 0, latencyMs: 0 }] }, null, 2);

function Explorer() {
  const [file, setFile] = useState<RunFile | null>(null);
  const [error, setError] = useState("");
  const load = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]; e.target.value = ""; if (!picked) return;
    try { const r = runsSchema.safeParse(JSON.parse(await picked.text())); if (r.success) { setFile(r.data); setError(""); } else setError(`${r.error.issues[0].path.join(".") || picked.name}: ${r.error.issues[0].message}`); } catch { setError(`${picked.name} is not valid JSON`); }
  };
  const number = (n: number | undefined, f: (n: number) => string) => n === undefined ? "Not recorded" : f(n);
  return <><p className="mt-3 max-w-[42rem] text-mute">Run agents on your machine, save the results as JSON and open the file here. It is read in your browser and never uploaded.</p><div className="mt-4 flex flex-wrap items-center gap-3"><label className="btn btn-main cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">Open a results file<input type="file" accept=".json,application/json" onChange={load} className="sr-only" /></label><button className="btn" onClick={() => download("speclab-results.json", TEMPLATE)}>Download the template</button></div>{error && <p role="alert" className="mt-3 text-red">{error}</p>}{file && <><h3 className="mt-8 text-xl">{file.name ?? "Results"}</h3><div className="mt-2 overflow-x-auto"><table className="w-full min-w-[46rem] border-collapse text-left tabular-nums"><thead><tr className="border-b-2 border-[#3a3a3a]">{["Format", "Runs", "Runs fully passed", "Criteria passed", "Mean tokens", "Mean cost", "Mean latency"].map((h) => <th key={h} className="py-2 pr-4 font-medium text-mute">{h}</th>)}</tr></thead><tbody>{summarize(file).map((r) => <tr key={r.format} className="border-b border-rule"><th scope="row" className="py-3 pr-4 font-semibold">{r.label}</th><td className="py-3 pr-4">{r.runs}</td><td className="py-3 pr-4">{r.fullPasses} ({percent(r.fullPasses / r.runs)})</td><td className="py-3 pr-4">{r.passed} of {r.total}</td><td className="py-3 pr-4">{number(r.tokens, (n) => Math.round(n).toLocaleString("en-US"))}</td><td className="py-3 pr-4">{number(r.cost, (n) => `$${n.toFixed(3)}`)}</td><td className="py-3 pr-4">{number(r.latency, (n) => `${(n / 1000).toFixed(1)} s`)}</td></tr>)}</tbody></table></div><details className="mt-4"><summary className="font-medium">All {file.runs.length} runs</summary><div className="mt-2 overflow-x-auto"><table className="w-full min-w-[40rem] border-collapse text-left text-[0.94rem] tabular-nums"><thead><tr className="border-b border-[#3a3a3a]">{["Task", "Format", "Model", "Criteria", "Tokens in", "Tokens out"].map((h) => <th key={h} className="py-1.5 pr-4 font-medium text-mute">{h}</th>)}</tr></thead><tbody>{file.runs.map((r, i) => <tr key={i} className="border-b border-rule"><td className="py-1.5 pr-4">{r.task}</td><td className="py-1.5 pr-4">{FORMATS.find((f) => f.id === r.format)!.label}</td><td className="py-1.5 pr-4">{r.model ?? "Not recorded"}</td><td className="py-1.5 pr-4">{r.criteriaPassed} of {r.criteriaTotal}</td><td className="py-1.5 pr-4">{number(r.inputTokens, (n) => n.toLocaleString("en-US"))}</td><td className="py-1.5 pr-4">{number(r.outputTokens, (n) => n.toLocaleString("en-US"))}</td></tr>)}</tbody></table></div></details></>}</>;
}
