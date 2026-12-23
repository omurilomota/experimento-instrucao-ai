import {
  ENVIRONMENT_KEYS,
  emptySpec,
  isCriterionId,
  isTaskName,
  type Diagnostic,
  type EnvironmentKey,
  type ParseResult,
  type Span,
  type Spec,
} from "./ir";

type TokenType = "word" | "string" | "number" | "{" | "}" | "bad" | "end";
interface Token extends Span {
  type: TokenType;
  value: string;
  line: number;
}

export const BLOCKS: Record<string, string[]> = {
  intent: ["goal", "context"],
  environment: [...ENVIRONMENT_KEYS],
  scope: ["allow", "deny"],
  constraints: ["forbid", "preserve"],
  acceptance: ["require"],
  evidence: ["test", "manual", "command"],
};

function tokenize(src: string): Token[] {
  const re =
    /(\s+)|((?:#|\/\/)[^\n]*)|("(?:[^"\\\n]|\\.)*")|(\d+(?:\.\d+)*)|([\p{L}_][\p{L}\p{N}_.-]*)|([{}])|("[^\n]*|[^\s{}"]+)/gu;
  const out: Token[] = [];
  let line = 1;
  for (const m of src.matchAll(re)) {
    const [raw, space, comment, str, num, word, brace] = m;
    const base = { from: m.index, to: m.index + raw.length, line };
    if (space !== undefined) line += raw.split("\n").length - 1;
    else if (comment !== undefined) continue;
    else if (str !== undefined) {
      try {
        out.push({ ...base, type: "string", value: JSON.parse(str) });
      } catch {
        out.push({ ...base, type: "bad", value: raw });
      }
    } else if (num !== undefined) out.push({ ...base, type: "number", value: raw });
    else if (word !== undefined) out.push({ ...base, type: "word", value: raw });
    else if (brace !== undefined) out.push({ ...base, type: brace as "{" | "}", value: raw });
    else out.push({ ...base, type: "bad", value: raw });
  }
  out.push({ type: "end", value: "end of file", from: src.length, to: src.length, line });
  return out;
}

const oneOf = (names: string[]) => names.map((n) => `"${n}"`).join(", ");

export function parseDsl(src: string): ParseResult {
  const tokens = tokenize(src);
  const spec = emptySpec();
  const spans: Record<string, Span> = {};
  const errors: Diagnostic[] = [];
  let i = 0;

  const peek = () => tokens[i];
  const next = () => tokens[i < tokens.length - 1 ? i++ : i];
  const fail = (t: Token, message: string, hint?: string) => {
    errors.push({ code: "E001", level: "error", message, hint, from: t.from, to: Math.max(t.to, t.from) });
  };
  /** Drops the rest of a broken line so one typo gives one error. */
  const skipLine = (line: number) => {
    while (peek().type !== "end" && peek().type !== "}" && peek().line === line) next();
  };

  const want = (type: TokenType, what: string, after: Token): Token | null => {
    const t = peek();
    if (t.type === type && (type === "{" || t.line === after.line)) return next();
    if (t.line === after.line && t.type !== "end")
      fail(t, t.value.startsWith('"') && t.type === "bad" ? "This text has no closing quote or has a bad escape" : `Expected ${what}, found ${t.value}`);
    else fail(after, `"${after.value}" needs ${what}`);
    return null;
  };

  const wantId = (after: Token): Token | null => {
    const t = want("word", "an ID like FILTERS-001", after);
    if (t && !isCriterionId(t.value)) {
      fail(t, `"${t.value}" is not a valid ID`, "Use capitals, a hyphen and a number: FILTERS-001");
      return null;
    }
    return t;
  };

  const statement = (block: string, kw: Token): boolean => {
    const mark = (path: string) => (spans[path] = { from: kw.from, to: tokens[i - 1].to });
    switch (block) {
      case "intent": {
        const t = want("string", "text in quotes", kw);
        if (!t) return false;
        if (kw.value === "goal") {
          if (spans.goal) fail(kw, "A task has one goal", "Use context for supporting information");
          spec.intent.goal = t.value;
          mark("goal");
        } else {
          spec.intent.context.push(t.value);
          mark(`context.${spec.intent.context.length - 1}`);
        }
        return true;
      }
      case "environment": {
        const t = want("string", "text in quotes", kw);
        if (!t) return false;
        spec.environment[kw.value as EnvironmentKey] = t.value;
        mark(`environment.${kw.value}`);
        return true;
      }
      case "scope": {
        const t = want("string", 'a path pattern in quotes, like "src/**"', kw);
        if (!t) return false;
        const list = spec.scope[kw.value as "allow" | "deny"];
        list.push(t.value);
        mark(`${kw.value}.${list.length - 1}`);
        return true;
      }
      case "constraints": {
        const t = want("word", "a constraint name", kw);
        if (!t) return false;
        const list = spec.constraints[kw.value as "forbid" | "preserve"];
        list.push(t.value);
        mark(`${kw.value}.${list.length - 1}`);
        return true;
      }
      case "acceptance": {
        const id = wantId(kw);
        if (!id) return false;
        const text = peek().type === "string" && peek().line === kw.line ? next().value : undefined;
        spec.acceptance.push(text === undefined ? { id: id.value } : { id: id.value, text });
        mark(`acceptance.${spec.acceptance.length - 1}`);
        return true;
      }
      default: {
        if (kw.value === "test") {
          const id = wantId(kw);
          if (!id) return false;
          spec.evidence.push({ kind: "test", ref: id.value });
        } else if (kw.value === "manual") {
          const id = wantId(kw);
          const how = id && want("string", "a description of the manual check", kw);
          if (!id || !how) return false;
          spec.evidence.push({ kind: "manual", ref: id.value, how: how.value });
        } else {
          const id = peek().type === "word" && peek().line === kw.line ? wantId(kw) : undefined;
          if (id === null) return false;
          const run = want("string", "a command in quotes", kw);
          if (!run) return false;
          spec.evidence.push(id ? { kind: "command", ref: id.value, run: run.value } : { kind: "command", run: run.value });
        }
        mark(`evidence.${spec.evidence.length - 1}`);
        return true;
      }
    }
  };

  const first = peek();
  if (first.type !== "word" || first.value !== "task") {
    fail(first, "A contract starts with task", "task dashboard.filters { ... }");
    return { spec: null, errors, spans };
  }
  next();
  const name = want("word", "a name like dashboard.filters", first);
  if (name) {
    if (!isTaskName(name.value)) fail(name, `"${name.value}" is not a valid task name`, "Use plain letters, digits and dots");
    spec.task = name.value;
    spans.task = { from: name.from, to: name.to };
  }
  if (!want("{", "an opening {", name ?? first)) return { spec, errors, spans };

  const seen = new Set<string>();
  let closed = false;
  while (peek().type !== "end") {
    const t = next();
    if (t.type === "}") {
      closed = true;
      break;
    }
    if (t.type === "word" && t.value === "version") {
      const v = want("number", "a number like 0.2", t);
      if (v) {
        spec.speclab = v.value;
        spans.version = { from: t.from, to: v.to };
      } else skipLine(t.line);
      continue;
    }
    if (t.type !== "word" || !Object.hasOwn(BLOCKS, t.value)) {
      fail(t, `Unknown block "${t.value}"`, `Expected version, ${Object.keys(BLOCKS).join(", ")}`);
      skipLine(t.line);
      // Swallow the body of an unknown block, so its contents don't cascade.
      if (tokens[i - 1].type === "{") {
        while (peek().type !== "}" && peek().type !== "end") next();
        next();
      } else if (peek().type === "}" && tokens.slice(0, i).some((x) => x.line === t.line && x.type === "{" && x.from > t.from)) next();
      continue;
    }
    if (seen.has(t.value)) fail(t, `The ${t.value} block appears twice`, "Merge the two blocks");
    seen.add(t.value);
    if (!want("{", "an opening {", t)) continue;
    const allowed = BLOCKS[t.value];
    while (peek().type !== "}" && peek().type !== "end") {
      const kw = next();
      if (kw.type !== "word" || !allowed.includes(kw.value)) {
        fail(kw, `"${kw.value}" does not belong in ${t.value}`, `Expected ${oneOf(allowed)}`);
        skipLine(kw.line);
      } else if (!statement(t.value, kw)) skipLine(kw.line);
    }
    if (peek().type === "end") {
      fail(t, `The ${t.value} block is never closed`, "Add a closing }");
      return { spec, errors, spans };
    }
    next();
  }
  if (!closed) fail(first, "The task is never closed", "Add a closing } at the end");
  else if (peek().type !== "end") fail(peek(), "Unexpected text after the task", "One file holds one task");
  return { spec, errors, spans };
}

export function printDsl(s: Spec): string {
  const q = JSON.stringify;
  const blocks: string[] = [];
  const block = (name: string, lines: string[]) => {
    if (lines.length) blocks.push(`  ${name} {\n${lines.map((l) => `    ${l}`).join("\n")}\n  }`);
  };
  if (s.speclab) blocks.push(`  version ${s.speclab}`);
  block("intent", [...(s.intent.goal ? [`goal ${q(s.intent.goal)}`] : []), ...s.intent.context.map((c) => `context ${q(c)}`)]);
  block("environment", ENVIRONMENT_KEYS.filter((k) => s.environment[k]).map((k) => `${k} ${q(s.environment[k])}`));
  block("scope", [...s.scope.allow.map((g) => `allow ${q(g)}`), ...s.scope.deny.map((g) => `deny ${q(g)}`)]);
  block("constraints", [...s.constraints.forbid.map((c) => `forbid ${c}`), ...s.constraints.preserve.map((c) => `preserve ${c}`)]);
  block("acceptance", s.acceptance.map((a) => `require ${a.id}${a.text === undefined ? "" : ` ${q(a.text)}`}`));
  block(
    "evidence",
    s.evidence.map((e) =>
      e.kind === "test" ? `test ${e.ref}` : e.kind === "manual" ? `manual ${e.ref} ${q(e.how)}` : `command ${e.ref ? `${e.ref} ` : ""}${q(e.run)}`,
    ),
  );
  return `task ${s.task} {\n${blocks.join("\n\n")}\n}\n`;
}
