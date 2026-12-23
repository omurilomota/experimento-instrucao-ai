import type { ReactNode } from "react";
import { cn } from "../utils/cn";

const tokenPattern = /("(?:[^"\\]|\\.)*"|\b(?:task|version|intent|scope|constraints|acceptance|evidence|manual|require|goal|test|command)\b|\b[A-Z][A-Z0-9_]*-\d+\b|\b(?:true|false|null)\b)/g;

function highlight(line: string): ReactNode[] {
  return line.split(tokenPattern).map((part, i) => {
    const type = part.startsWith('"') ? "string" : /^[A-Z][A-Z0-9_]*-\d+$/.test(part) ? "reference" : /^(task|version|intent|scope|constraints|acceptance|evidence|manual|require|goal|test|command)$/.test(part) ? "keyword" : "plain";
    return <span key={i} className={type === "plain" ? undefined : `code-token-${type}`}>{part}</span>;
  });
}

export function CodeBlock({ text, plain = false, dark = false, className = "" }: { text: string; plain?: boolean; dark?: boolean; className?: string }) {
  return (
    <pre className={cn("code-block overflow-auto font-mono text-[0.78rem] leading-[1.75]", dark && "code-block-dark", plain && "code-block-plain", className)} tabIndex={0}>
      <code>
        {plain ? text.trim() : text.trimEnd().split("\n").map((line, i) => (
          <span key={i} className="code-line">
            <span className="code-line-number" aria-hidden="true">{i + 1}</span>
            <span>{highlight(line) || " "}</span>
          </span>
        ))}
      </code>
    </pre>
  );
}

export function Arrow({ diagonal = false, className = "" }: { diagonal?: boolean; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={cn("h-4 w-4 shrink-0", className)}>
      <path d={diagonal ? "M5 15 15 5M5 5h10v10" : "M3 10h13m-5-5 5 5-5 5"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CopyIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4"><rect x="7" y="7" width="9" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.4" /><path d="M12 7V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h3" stroke="currentColor" strokeWidth="1.4" /></svg>;
}

export function FileIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4"><path d="M11 2H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7l-5-5Z" stroke="currentColor" strokeWidth="1.3" /><path d="M11 2v5h5M7 11h6M7 14h4" stroke="currentColor" strokeWidth="1.3" /></svg>;
}

export function CheckIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0"><path d="m4 10 4 4 8-8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
