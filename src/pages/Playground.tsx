import { useMemo, useRef, useState, type FormEvent } from "react";
import { Editor, type EditorHandle } from "../components/Editor";
import { TracePanel } from "../components/TracePanel";
import {
  FORMATS,
  SAMPLE_DIFF,
  analyze,
  checkDiff,
  compareFormats,
  draftFromText,
  printJson,
  printers,
  type Analysis,
  type Diagnostic,
  type EditableFormat,
  type Format,
} from "../core";
import { download, shareLink, useTokenCounter, type Workspace } from "../lib/workspace";
import { cn } from "../utils/cn";

interface Props {
  work: Workspace;
  setWork: (w: Workspace) => void;
  /** Swaps in a whole new contract and keeps the old one for undo. */
  replace: (w: Workspace) => void;
  undo?: () => void;
  notice?: string;
}

const REQUEST = "Implementar uma página de gerenciamento de produtos. Preservar a API existente, adicionar filtros e garantir responsividade.";

export function Playground({ work, setWork, replace, undo, notice }: Props) {
  const [tab, setTab] = useState<Format | "registry">(work.format);
  const [request, setRequest] = useState("");
  const [status, setStatus] = useState("");
  const editor = useRef<EditorHandle>(null);
  const bench = useRef<HTMLDivElement>(null);

  const analysis = useMemo(() => analyze(work.text, work.format, work.registry), [work.text, work.format, work.registry]);
  const { spec, parsed } = analysis;
  const viewed = tab === "registry" ? work.registry : tab === work.format ? work.text : parsed && spec ? printers[tab](spec) : null;
  const formatName = (f: Format) => FORMATS.find((x) => x.id === f)!.label;

  const edit = (text: string) => {
    if (tab === "registry") setWork({ ...work, registry: text });
    else if (tab !== "prose") setWork({ ...work, format: tab as EditableFormat, text });
  };

  const draft = (e: FormEvent) => {
    e.preventDefault();
    const made = draftFromText(request);
    if (!made) return;
    replace({ format: "dsl", text: printers.dsl(made), registry: "{}\n", diff: "" });
    setTab("dsl");
    setStatus("");
    bench.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const jump = (d: Diagnostic) => {
    const target = d.code === "E002" ? "registry" : work.format;
    const go = () => editor.current?.jump(d.from ?? 0, d.to ?? 0);
    if (tab === target) go();
    else {
      setTab(target);
      requestAnimationFrame(() => requestAnimationFrame(go));
    }
  };

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(done);
    } catch {
      setStatus("The browser blocked copying. Use Download instead");
    }
  };

  const forAgent = () => {
    const checks = analysis.trace.flatMap((t) => t.checks.filter((c) => c.evidence.kind === "test" && c.resolved).map((c) => `- ${t.id}: ${c.label}`));
    return [
      "Complete the task in this contract.",
      "Change only files that scope allows. Respect every constraint. Each requirement under acceptance must hold when you finish.",
      "Run the commands and tests under evidence, then report the result for each requirement ID. If you cannot check one, say so.",
      "",
      (viewed ?? work.text).trim(),
      ...(checks.length ? ["", "Test files:", ...checks] : []),
    ].join("\n");
  };

  const activeFormat: Format = tab === "registry" ? work.format : tab;
  const fileName = tab === "registry" ? "speclab.registry.json" : `${spec?.task ?? "contract"}.${FORMATS.find((f) => f.id === tab)!.extension}`;

  return (
    <>
      <section className="grid gap-x-10 gap-y-6 pt-6 pb-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-end lg:pt-10">
        <div>
          <h1 className="max-w-[18ch] text-4xl leading-[1.05] sm:text-5xl">Specification playground</h1>
          <p className="mt-4 max-w-[34rem] text-lg leading-snug text-mute">
            Write a task, inspect its requirements and connect each one to evidence. Try the browser page title example or draft a contract from your own task.
          </p>
        </div>
        <form onSubmit={draft}>
          <label htmlFor="request" className="font-medium">
            Start from the way you would ask today
          </label>
          <textarea
            id="request"
            rows={3}
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            placeholder="Add CSV export to the reports page. Keep the API stable and show an error when the export fails."
            className="field mt-2 block resize-y"
          />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button className="btn btn-main" disabled={!request.trim()}>
              Draft a contract
            </button>
            <button type="button" className="link text-[0.94rem]" onClick={() => setRequest(REQUEST)}>
              Use a sample request
            </button>
            <span className="text-[0.88rem] text-mute">English or Portuguese. Fixed rules, no AI.</span>
          </div>
        </form>
      </section>

      <div ref={bench} className="scroll-mt-4">
        {(notice || undo) && (
          <p role="status" className="mb-3 text-[0.94rem]">
            {notice}{" "}
            {undo && (
              <button className="link font-medium" onClick={undo}>
                Undo
              </button>
            )}
          </p>
        )}
        <section aria-label="Contract editor" className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="flex overflow-x-auto" role="group" aria-label="Format">
              {[...FORMATS, { id: "registry" as const, label: "Registry" }].map((f) => (
                <button
                  key={f.id}
                  aria-pressed={tab === f.id}
                  onClick={() => setTab(f.id)}
                  className={cn(
                    "relative min-h-10 shrink-0 rounded-t px-2 text-[0.88rem] font-medium sm:px-4 sm:text-[0.94rem]",
                    f.id === "registry" && "ml-auto",
                    tab === f.id ? "z-10 border border-b-0 border-[#2e2e2e] bg-sheet" : "text-mute hover:text-ink",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="-mt-px h-[33rem] max-h-[80vh] overflow-hidden border border-[#2e2e2e] bg-sheet">
              {viewed === null ? (
                <div className="p-5">
                  <p className="max-w-md">The {formatName(work.format)} version has a syntax error, so it cannot be converted.</p>
                  <button className="link mt-2 font-medium" onClick={() => setTab(work.format)}>
                    Go back and fix it
                  </button>
                </div>
              ) : (
                <Editor
                  key={tab}
                  ref={editor}
                  language={tab === "registry" ? "json" : tab}
                  label={tab === "registry" ? "Check registry" : `Contract as ${formatName(tab)}`}
                  value={viewed}
                  onChange={tab === "prose" ? undefined : edit}
                  diagnostics={tab === work.format ? analysis.diagnostics.filter((d) => d.code !== "E002") : undefined}
                />
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button className="btn btn-main" disabled={!parsed} onClick={() => copy(forAgent(), `Copied instructions and the ${formatName(activeFormat)} contract`)}>
                Copy for agent
              </button>
              <button className="btn" disabled={viewed === null} onClick={() => copy(viewed!, "Copied")}>
                Copy text
              </button>
              <button className="btn" disabled={viewed === null} onClick={() => download(fileName, viewed!)}>
                Download
              </button>
              <button className="btn" onClick={() => copy(shareLink(work), "Link copied. The contract is stored inside the link")}>
                Copy link
              </button>
            </div>
            <p role="status" className="mt-2 min-h-6 text-[0.94rem] text-mute">
              {status ||
                (tab === "prose"
                  ? "Prose is read only. Nothing can reliably read it back into a contract."
                  : tab === "registry"
                    ? "The registry says which file proves each ID. Here it is a list you type. It does not look at your disk."
                    : "")}
            </p>
          </div>
          <TracePanel analysis={analysis} onJump={jump} />
        </section>
      </div>

      <Formats analysis={analysis} />
      <Outcome analysis={analysis} diff={work.diff} setDiff={(diff) => setWork({ ...work, diff })} />
    </>
  );
}

function Formats({ analysis }: { analysis: Analysis }) {
  const count = useTokenCounter();
  const spec = analysis.parsed ? analysis.spec : null;
  const rows = useMemo(() => (spec ? compareFormats(spec) : []), [spec]);
  const tokens = useMemo(
    () => (spec && count ? { ...Object.fromEntries(FORMATS.map((f) => [f.id, count(printers[f.id](spec))])), min: count(printJson(spec, true)) } as Record<Format | "min", number> : null),
    [spec, count],
  );

  return (
    <section className="mt-16">
      <h2 className="text-3xl">The same contract in four formats</h2>
      <p className="mt-2 max-w-[42rem] text-mute">
        Each format is written out, read back, and compared with the original. Prose has no reader, so there we only look for the words.
      </p>
      {!spec ? (
        <p className="mt-6">Fix the syntax error above to compare the formats.</p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[0.82rem] tabular-nums sm:text-base">
            <thead>
              <tr className="border-b-2 border-[#3a3a3a] align-bottom">
                <th className="py-2 pr-4 font-medium text-mute">Facts recovered</th>
                {FORMATS.map((f) => (
                  <th key={f.id} className="w-[19%] py-2 pr-2 font-semibold sm:pr-4 sm:text-lg">
                    {f.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.group} className="border-b border-rule">
                  <th scope="row" className="py-2.5 pr-2 align-top font-normal sm:pr-4">
                    {r.group}
                  </th>
                  {FORMATS.map((f) => {
                    const kept = r.kept[f.id];
                    return (
                      <td key={f.id} className={cn("py-2.5 pr-2 align-top sm:pr-4", kept < r.total && "text-red")}>
                        {kept} of {r.total}
                        {f.id === "prose" && <span className="text-mute"> as words</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <th scope="row" className="py-3 pr-2 align-top font-medium sm:pr-4">
                  Tokens
                </th>
                {FORMATS.map((f) => (
                  <td key={f.id} className="py-3 pr-2 align-top font-semibold sm:pr-4">
                    {tokens ? tokens[f.id] : "…"}
                    {f.id === "json" && tokens && <span className="block text-[0.78rem] font-normal text-mute sm:text-[0.88rem]">{tokens.min} without whitespace</span>}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-[0.88rem] text-mute">Counted in your browser with the cl100k_base tokenizer. Other models will count differently.</p>
    </section>
  );
}

function Outcome({ analysis, diff, setDiff }: { analysis: Analysis; diff: string; setDiff: (d: string) => void }) {
  const findings = useMemo(() => (analysis.parsed && analysis.spec ? checkDiff(analysis.spec, diff) : []), [analysis, diff]);
  const broken = findings.filter((f) => f.result === "broken").length;
  const label = { broken: "Broken", unknown: "Not provable", held: "Held" };
  const color = { broken: "text-red", unknown: "text-amber", held: "text-green" };

  return (
    <section className="mt-16">
      <h2 className="text-3xl">After the agent finishes, check its diff</h2>
      <p className="mt-2 max-w-[42rem] text-mute">Scope and constraints can be compared with what actually changed. Nothing you paste leaves this page.</p>
      <div className="mt-6 grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <label htmlFor="diff" className="font-medium">
            Output of <span className="code">git diff</span>
          </label>
          <textarea
            id="diff"
            value={diff}
            onChange={(e) => setDiff(e.target.value)}
            spellCheck={false}
            wrap="off"
            placeholder="Paste a diff, or a list of changed files"
            className="field code mt-2 block h-72 resize-y"
          />
          {diff ? (
            <button className="link mt-2 text-[0.94rem]" onClick={() => setDiff("")}>
              Clear
            </button>
          ) : (
            <button className="link mt-2 text-[0.94rem]" onClick={() => setDiff(SAMPLE_DIFF)}>
              Load a sample diff
            </button>
          )}
        </div>
        <div className="min-w-0" aria-live="polite">
          <h3 className="text-2xl leading-tight">
            {!analysis.parsed
              ? "Fix the contract first"
              : !diff.trim()
                ? "Waiting for a diff"
                : !findings.length
                  ? "This contract sets no limits to check"
                  : broken
                    ? `${broken} ${broken === 1 ? "rule was" : "rules were"} broken`
                    : "No broken rules found"}
          </h3>
          {findings.length > 0 && (
            <ul className="mt-4 border-t border-rule">
              {findings.map((f, i) => (
                <li key={i} className="border-b border-rule py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="code">{f.rule}</span>
                    <span className={cn("text-[0.94rem] font-semibold", color[f.result])}>{label[f.result]}</span>
                  </div>
                  <div className="text-[0.94rem] text-mute [overflow-wrap:anywhere]">{f.detail}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
