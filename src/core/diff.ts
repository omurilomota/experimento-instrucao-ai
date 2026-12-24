import { VOCABULARY, type Spec } from "./ir";
import { matchesAny } from "./validate";

export interface ChangedFile {
  path: string;
  change: "added" | "deleted" | "modified";
  added: string[];
  removed: string[];
}

const encoder = new TextEncoder();

/** Decodes a path token as printed by Git: C-style quoted, with octal UTF-8 bytes for non-ASCII names. */
export function unquoteGitPath(raw: string): string {
  if (!(raw.startsWith('"') && raw.endsWith('"')) || raw.length < 2) return raw;
  const inner = raw.slice(1, -1);
  const bytes: number[] = [];
  const push = (text: string) => bytes.push(...encoder.encode(text));
  const escapes: Record<string, string> = { n: "\n", t: "\t", r: "\r", '"': '"', "\\": "\\", a: "\x07", b: "\b", f: "\f", v: "\v" };
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch !== "\\") {
      push(ch);
      continue;
    }
    const next = inner[++i];
    if (next === undefined) break;
    if (/[0-7]/.test(next)) {
      let oct = next;
      for (let k = 0; k < 2 && /[0-7]/.test(inner[i + 1] ?? ""); k++) oct += inner[++i];
      bytes.push(parseInt(oct, 8));
    } else {
      push(escapes[next] ?? next);
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/** Splits a git header into tokens, keeping C-style quoted paths intact. */
function splitGitTokens(line: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < line.length) {
    while (line[i] === " ") i++;
    if (i >= line.length) break;
    if (line[i] === '"') {
      let j = i + 1;
      while (j < line.length && line[j] !== '"') j += line[j] === "\\" ? 2 : 1;
      tokens.push(line.slice(i, j + 1));
      i = j + 1;
    } else {
      let j = i;
      while (j < line.length && line[j] !== " ") j++;
      tokens.push(line.slice(i, j));
      i = j;
    }
  }
  return tokens;
}

/** Reads a full `git diff`, `git diff --name-status` or `git diff --name-only`. */
export function parseDiff(src: string): { files: ChangedFile[]; full: boolean } {
  const files: ChangedFile[] = [];
  const full = /^diff --git /m.test(src);
  const make = (path: string, change: ChangedFile["change"] = "modified"): ChangedFile => ({ path, change, added: [], removed: [] });
  if (!full) {
    for (const line of src.split("\n").map((l) => l.trim()).filter(Boolean)) {
      const status = /^([AMDTUX]|[RC]\d*)\s+(.+)$/.exec(line);
      if (!status) {
        files.push(make(unquoteGitPath(line)));
        continue;
      }
      const rest = status[2];
      const parts = rest.includes("\t")
        ? rest.split(/\t+/).filter(Boolean)
        : /\s{2,}/.test(rest)
          ? rest.split(/\s{2,}/).filter(Boolean)
          : splitGitTokens(rest);
      const paths = parts.map(unquoteGitPath);
      if (/^[RC]/.test(status[1])) {
        if (status[1][0] === "R" && paths[0]) files.push(make(paths[0], "deleted"));
        if (paths[1]) files.push(make(paths[1], "added"));
      } else files.push(make(paths[0] ?? rest, status[1] === "A" ? "added" : status[1] === "D" ? "deleted" : "modified"));
    }
    return { files, full };
  }
  let current: ChangedFile | undefined;
  let inHunk = false;
  for (const line of src.split("\n")) {
    const header = /^diff --git (.+)$/.exec(line);
    let from: string | undefined;
    let to: string | undefined;
    if (header) {
      const tokens = splitGitTokens(header[1]);
      if (tokens.length === 2 && tokens[0].startsWith('"')) {
        from = unquoteGitPath(tokens[0]).replace(/^a\//, "");
        to = unquoteGitPath(tokens[1]).replace(/^b\//, "");
      } else {
        const plain = /^a\/(.+) b\/(.+)$/.exec(header[1]);
        if (plain) {
          from = plain[1];
          to = plain[2];
        }
      }
    }
    if (from !== undefined && to !== undefined) {
      inHunk = false;
      if (from !== to) files.push(make(from, "deleted"));
      current = make(to, from !== to ? "added" : "modified");
      files.push(current);
    } else if (!current) continue;
    else if (line.startsWith("@@")) inHunk = true;
    else if (!inHunk) {
      if (line.startsWith("new file")) current.change = "added";
      if (line.startsWith("deleted file")) current.change = "deleted";
    } else if (line[0] === "+") current.added.push(line.slice(1));
    else if (line[0] === "-") current.removed.push(line.slice(1));
  }
  return { files, full };
}

export interface DiffFinding {
  result: "broken" | "held" | "unknown";
  rule: string;
  detail: string;
}

const isManifest = (p: string) => /(^|\/)package\.json$/.test(p);
const isTest = (p: string) => /(^|\/)(__tests__|tests?|e2e)\/|\.(test|spec)\.[cm]?[jt]sx?$/.test(p);
const packages = (lines: string[]) =>
  new Set(
    lines.flatMap((l) => {
      const m = /^\s*"(@?[\w./-]+)":\s*"(?:[~^]?\d|workspace:|npm:|file:|git|\*|latest)/.exec(l);
      return m && m[1] !== "version" ? [m[1]] : [];
    }),
  );

/** Compares what the agent changed with what the contract permitted. */
export function checkDiff(s: Spec, src: string): DiffFinding[] {
  const { files, full } = parseDiff(src);
  if (!files.length) return [];
  const out: DiffFinding[] = [];
  const report = (rule: string, bad: string[], good: string) =>
    out.push(bad.length ? { result: "broken", rule, detail: bad.join(", ") } : { result: "held", rule, detail: good });

  if (s.scope.allow.length)
    report("allow", files.filter((f) => !matchesAny(f.path, s.scope.allow)).map((f) => f.path), `All ${files.length} changed files are inside the allowed paths`);
  if (s.scope.deny.length) report("deny", files.filter((f) => matchesAny(f.path, s.scope.deny)).map((f) => f.path), "No denied path was touched");

  const manifests = files.filter((f) => isManifest(f.path));
  const dependency = (rule: string, from: "added" | "removed", other: "added" | "removed") => {
    if (manifests.length && !full) {
      out.push({ result: "unknown", rule, detail: "package.json changed. Paste the full git diff to see which packages" });
      return;
    }
    const names = manifests.flatMap((f) => {
      const opposite = packages(f[other]);
      return [...packages(f[from])].filter((n) => !opposite.has(n));
    });
    report(rule, names, manifests.length ? "package.json changed, but not its package list" : "package.json was not changed");
  };

  for (const name of s.constraints.forbid) {
    const rule = `forbid ${name}`;
    if (name === "dependency.add") dependency(rule, "added", "removed");
    else if (name === "dependency.remove") dependency(rule, "removed", "added");
    else if (name === "file.create") report(rule, files.filter((f) => f.change === "added").map((f) => f.path), "No files were created");
    else if (name === "file.delete") report(rule, files.filter((f) => f.change === "deleted").map((f) => f.path), "No files were deleted");
    else out.push({ result: "unknown", rule, detail: "A diff cannot prove this. Review it or cover it with a test" });
  }
  for (const name of s.constraints.preserve) {
    const rule = `preserve ${name}`;
    if (name === "tests") report(rule, files.filter((f) => isTest(f.path) && f.change !== "added").map((f) => f.path), "No existing test was modified");
    else out.push({ result: "unknown", rule, detail: VOCABULARY.preserve.some((v) => v.name === name) ? "A diff cannot prove this. Review it or cover it with a test" : "Not in the vocabulary" });
  }
  const order = { broken: 0, unknown: 1, held: 2 };
  return out.sort((a, b) => order[a.result] - order[b.result]);
}
