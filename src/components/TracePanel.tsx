import { useState } from "react";
import type { Analysis, Diagnostic } from "../core";
import { cn } from "../utils/cn";

function Line({ ok }: { ok: boolean }) {
  return (
    <svg viewBox="0 0 64 12" className="trace-line hidden h-3 w-full sm:block" aria-hidden="true">
      <path d={ok ? "M0 6H56" : "M0 6H50"} stroke="currentColor" strokeWidth="2" strokeDasharray={ok ? undefined : "5 5"} />
      <circle cx="58" cy="6" r="4" fill={ok ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

const LEVEL = { error: "text-red", warning: "text-amber", note: "text-mute" };
const LEVEL_NAME = { error: "Error", warning: "Warning", note: "Note" };

export function TracePanel({ analysis, onJump }: { analysis: Analysis; onJump: (d: Diagnostic) => void }) {
  const { trace, diagnostics, parsed, spec } = analysis;
  const [all, setAll] = useState(false);
  const covered = trace.filter((t) => t.covered).length;
  const commands = spec?.evidence.filter((e) => e.kind === "command" && !e.ref) ?? [];
  const shown = all ? diagnostics : diagnostics.slice(0, 5);

  return (
    <div className="min-w-0">
      <h2 className="text-2xl leading-tight" aria-live="polite">
        {!parsed
          ? "This contract cannot be read yet"
          : !trace.length
            ? "No requirements yet"
            : covered === trace.length
              ? `All ${trace.length} requirements can be checked`
              : `${covered} of ${trace.length} requirements can be checked`}
      </h2>

      {trace.length > 0 && (
        <ol className={cn("mt-4 border-t border-rule", !parsed && "opacity-50")}>
          {trace.map((t, i) => (
            <li
              key={`${t.id}-${i}`}
              className="grid gap-x-3 gap-y-1 border-b border-rule py-3 sm:grid-cols-[minmax(0,1.1fr)_3.5rem_minmax(0,1fr)] sm:items-center"
            >
              <div className="min-w-0">
                <div className="code text-mute">{t.id}</div>
                <div className="leading-snug break-words">{t.text ?? "No description"}</div>
              </div>
              <div key={String(t.covered)} className={t.covered ? "text-green" : "text-red"}>
                <Line ok={t.covered} />
              </div>
              <div className="min-w-0 text-[0.94rem]">
                {t.checks.length === 0 && <span className="font-medium text-red">Nothing checks this</span>}
                {t.checks.map((c, j) => (
                  <div key={j} className={cn("min-w-0", !c.resolved && "text-red")}>
                    <span className="font-medium">{{ test: "Test", manual: "By hand", command: "Command" }[c.evidence.kind]}</span>{" "}
                    <span className={cn("break-words", c.evidence.kind !== "manual" && c.resolved && "code [overflow-wrap:anywhere]")}>{c.label}</span>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ol>
      )}
      {commands.length > 0 && (
        <p className="mt-3 text-[0.94rem] text-mute">
          Also runs{" "}
          {commands.map((c, i) => (
            <span key={i}>
              {i > 0 && ", "}
              <span className="code text-ink">{c.kind === "command" && c.run}</span>
            </span>
          ))}
        </p>
      )}

      {diagnostics.length > 0 ? (
        <div className="mt-6">
          <h3 className="text-lg">
            {diagnostics.length} {diagnostics.length === 1 ? "thing" : "things"} to look at
          </h3>
          <ul className="mt-1">
            {shown.map((d, i) => (
              <li key={i}>
                <button onClick={() => onJump(d)} className="-mx-2 block w-[calc(100%+1rem)] rounded px-2 py-2 text-left hover:bg-tint">
                  <span className="block leading-snug">
                    <span className={cn("font-semibold", LEVEL[d.level])}>{LEVEL_NAME[d.level]}</span> {d.message}
                  </span>
                  {d.hint && <span className="block text-[0.94rem] text-mute [overflow-wrap:anywhere]">{d.hint}</span>}
                </button>
              </li>
            ))}
          </ul>
          {diagnostics.length > 5 && (
            <button className="link mt-1 text-[0.94rem]" onClick={() => setAll(!all)}>
              {all ? "Show fewer" : `Show ${diagnostics.length - 5} more`}
            </button>
          )}
        </div>
      ) : (
        <p className="mt-6 text-mute">The validator found no problems. It cannot tell whether the tests themselves are good.</p>
      )}
    </div>
  );
}
