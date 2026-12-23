import { parseDsl, printDsl } from "./dsl";
import {
  ENVIRONMENT_KEYS,
  emptySpec,
  fieldsOf,
  isCriterionId,
  isTaskName,
  specSchema,
  type Diagnostic,
  type EnvironmentKey,
  type ParseResult,
  type Spec,
} from "./ir";

export type Format = "dsl" | "json" | "markdown" | "prose";
export type EditableFormat = Exclude<Format, "prose">;

export const FORMATS: { id: Format; label: string; extension: string }[] = [
  { id: "dsl", label: "DSL", extension: "spec" },
  { id: "json", label: "JSON", extension: "json" },
  { id: "markdown", label: "Markdown", extension: "md" },
  { id: "prose", label: "Prose", extension: "txt" },
];

/* JSON */

function compactSpec(s: Spec) {
  const some = <T>(a: T[]) => (a.length ? a : undefined);
  const group = <T extends object>(o: T) => (Object.values(o).some((v) => v !== undefined) ? o : undefined);
  return {
    speclab: s.speclab || undefined,
    task: s.task,
    intent: group({ goal: s.intent.goal || undefined, context: some(s.intent.context) }),
    environment: group(s.environment),
    scope: group({ allow: some(s.scope.allow), deny: some(s.scope.deny) }),
    constraints: group({ forbid: some(s.constraints.forbid), preserve: some(s.constraints.preserve) }),
    acceptance: some(s.acceptance),
    evidence: some(s.evidence),
  };
}

export const printJson = (s: Spec, minified = false) =>
  minified ? JSON.stringify(compactSpec(s)) : JSON.stringify(compactSpec(s), null, 2) + "\n";

function parseJson(src: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(src);
  } catch (e) {
    const message = (e as Error).message;
    const at = Number(/position (\d+)/.exec(message)?.[1] ?? src.length);
    return {
      spec: null,
      spans: {},
      errors: [{ code: "E001", level: "error", message: `Not valid JSON. ${message}`, from: Math.min(at, src.length), to: Math.min(at + 1, src.length) }],
    };
  }
  const result = specSchema.safeParse(data);
  if (result.success) return { spec: result.data, errors: [], spans: {} };
  return {
    spec: null,
    spans: {},
    errors: result.error.issues.map((issue) => {
      const last = [...issue.path].reverse().find((p) => typeof p === "string");
      const unknown = issue.code === "unrecognized_keys" ? issue.keys[0] : undefined;
      return {
        code: "E001",
        level: "error" as const,
        message: `${issue.path.join(".") || "Contract"}: ${issue.message}`,
        needle: unknown ? `"${unknown}"` : last ? `"${String(last)}"` : undefined,
      };
    }),
  };
}

/* Markdown */

function printMarkdown(s: Spec): string {
  const parts = [`# Task: ${s.task}`];
  if (s.speclab) parts.push(`SpecLab ${s.speclab}`);
  const section = (title: string, lines: string[]) => {
    if (lines.length) parts.push(`## ${title}\n\n${lines.map((l) => `- ${l}`).join("\n")}`);
  };
  section("Intent", [...(s.intent.goal ? [`Goal: ${s.intent.goal}`] : []), ...s.intent.context.map((c) => `Context: ${c}`)]);
  section("Environment", ENVIRONMENT_KEYS.filter((k) => s.environment[k]).map((k) => `${k}: ${s.environment[k]}`));
  section("Scope", [...s.scope.allow.map((g) => `Allow: \`${g}\``), ...s.scope.deny.map((g) => `Deny: \`${g}\``)]);
  section("Constraints", [...s.constraints.forbid.map((c) => `Forbid: ${c}`), ...s.constraints.preserve.map((c) => `Preserve: ${c}`)]);
  section("Acceptance", s.acceptance.map((a) => (a.text === undefined ? a.id : `${a.id}: ${a.text}`)));
  section(
    "Evidence",
    s.evidence.map((e) =>
      e.kind === "test" ? `Test: ${e.ref}` : e.kind === "manual" ? `Manual: ${e.ref}: ${e.how}` : `Command: ${e.ref ? `${e.ref}: ` : ""}\`${e.run}\``,
    ),
  );
  return parts.join("\n\n") + "\n";
}

function parseMarkdown(src: string): ParseResult {
  const spec = emptySpec();
  const errors: Diagnostic[] = [];
  const spans: ParseResult["spans"] = {};
  let section = "";
  let named = false;
  let offset = 0;
  const unquote = (v: string) => v.replace(/^`([\s\S]*)`$/, "$1");

  for (const raw of src.split("\n")) {
    const from = offset;
    offset += raw.length + 1;
    const line = raw.trim();
    const span = { from, to: from + raw.length };
    const fail = (message: string, hint?: string) => errors.push({ code: "E001", level: "error", message, hint, ...span });
    if (!line) continue;

    const title = /^# Task:\s*(.+)$/.exec(line);
    if (title) {
      named = true;
      spec.task = title[1];
      spans.task = span;
      if (!isTaskName(title[1])) fail(`"${title[1]}" is not a valid task name`, "Use a dotted name like dashboard.filters");
      continue;
    }
    const version = /^SpecLab (\S+)$/.exec(line);
    if (version) {
      spec.speclab = version[1];
      spans.version = span;
      continue;
    }
    const heading = /^## (.+)$/.exec(line);
    if (heading) {
      section = heading[1].toLowerCase();
      if (!["intent", "environment", "scope", "constraints", "acceptance", "evidence"].includes(section)) fail(`Unknown section "${heading[1]}"`);
      continue;
    }
    const item = /^[-*] ([^:]+?)(?::\s*(.*))?$/.exec(line);
    if (!item) {
      fail("Expected a heading or a list item", "- Goal: what should be true afterwards");
      continue;
    }
    const key = item[1];
    const lower = key.toLowerCase();
    const value = item[2] ?? "";
    let path = "";
    if (section === "intent" && lower === "goal") {
      spec.intent.goal = value;
      path = "goal";
    } else if (section === "intent" && lower === "context") path = `context.${spec.intent.context.push(value) - 1}`;
    else if (section === "environment" && (ENVIRONMENT_KEYS as readonly string[]).includes(lower)) {
      spec.environment[lower as EnvironmentKey] = value;
      path = `environment.${lower}`;
    } else if (section === "scope" && (lower === "allow" || lower === "deny")) path = `${lower}.${spec.scope[lower].push(unquote(value)) - 1}`;
    else if (section === "constraints" && (lower === "forbid" || lower === "preserve")) path = `${lower}.${spec.constraints[lower].push(value) - 1}`;
    else if (section === "acceptance" && isCriterionId(key))
      path = `acceptance.${spec.acceptance.push(item[2] === undefined ? { id: key } : { id: key, text: value }) - 1}`;
    else if (section === "evidence") {
      const ref = /^([A-Z][A-Z0-9_]*-\d+)(?::\s*(.*))?$/.exec(value);
      if (lower === "test" && ref) spec.evidence.push({ kind: "test", ref: ref[1] });
      else if (lower === "manual" && ref?.[2]) spec.evidence.push({ kind: "manual", ref: ref[1], how: ref[2] });
      else if (lower === "command" && value) spec.evidence.push(ref?.[2] ? { kind: "command", ref: ref[1], run: unquote(ref[2]) } : { kind: "command", run: unquote(value) });
      else {
        fail("Could not read this evidence line", "- Test: FILTERS-001");
        continue;
      }
      path = `evidence.${spec.evidence.length - 1}`;
    } else {
      fail(section ? `"${key}" does not belong in ${section}` : "List items need a section heading above them");
      continue;
    }
    spans[path] = span;
  }
  if (!named) errors.push({ code: "E001", level: "error", message: "Missing the title line", hint: "# Task: dashboard.filters", from: 0, to: 0 });
  return { spec, errors, spans };
}

/* Prose: what most people send today. It has no parser, and that is the point. */

function printProse(s: Spec): string {
  const list = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  const stop = (t: string) => (/[.!?]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);
  const paragraphs: string[] = [];
  paragraphs.push([s.intent.goal, ...s.intent.context].filter(Boolean).map(stop).join(" "));
  const env = ENVIRONMENT_KEYS.filter((k) => s.environment[k]).map((k) => s.environment[k]!);
  const rules: string[] = [];
  if (env.length) rules.push(`The project uses ${list(env)}.`);
  if (s.scope.allow.length) rules.push(`Only change files in ${list(s.scope.allow)}.`);
  if (s.scope.deny.length) rules.push(`Do not touch ${list(s.scope.deny)}.`);
  if (s.constraints.forbid.length) rules.push(`These are not allowed: ${list(s.constraints.forbid)}.`);
  if (s.constraints.preserve.length) rules.push(`Keep these intact: ${list(s.constraints.preserve)}.`);
  paragraphs.push(rules.join(" "));
  if (s.acceptance.length) paragraphs.push(`When you are done: ${s.acceptance.map((a) => stop(a.text ?? a.id)).join(" ")}`);
  const checks = s.evidence.map((e) =>
    e.kind === "test" ? `The test for ${e.ref} should pass.` : e.kind === "manual" ? `Check ${e.ref} by hand: ${stop(e.how)}` : `Run ${e.run}.`,
  );
  paragraphs.push(checks.join(" "));
  return paragraphs.filter(Boolean).join("\n\n") + "\n";
}

export const parsers: Record<EditableFormat, (src: string) => ParseResult> = {
  dsl: parseDsl,
  json: parseJson,
  markdown: parseMarkdown,
};

export const printers: Record<Format, (s: Spec) => string> = {
  dsl: printDsl,
  json: (s) => printJson(s),
  markdown: printMarkdown,
  prose: printProse,
};

export interface Coverage {
  group: string;
  total: number;
  /** Facts that come back unchanged after printing and parsing; for prose, facts whose wording is present. */
  kept: Record<Format, number>;
}

/** Prints the spec in each format, reads it back, and counts what survived. */
export function compareFormats(s: Spec): Coverage[] {
  const original = fieldsOf(s);
  const keys = {} as Record<EditableFormat, Set<string>>;
  for (const f of ["dsl", "json", "markdown"] as const) {
    const back = parsers[f](printers[f](s));
    keys[f] = new Set(back.spec && !back.errors.length ? fieldsOf(back.spec).map((x) => x.key) : []);
  }
  const prose = printers.prose(s);
  const groups = [...new Set(original.map((f) => f.group))];
  return groups.map((group) => {
    const fields = original.filter((f) => f.group === group);
    const count = (test: (f: (typeof fields)[number]) => boolean) => fields.filter(test).length;
    return {
      group,
      total: fields.length,
      kept: {
        dsl: count((f) => keys.dsl.has(f.key)),
        json: count((f) => keys.json.has(f.key)),
        markdown: count((f) => keys.markdown.has(f.key)),
        prose: count((f) => prose.includes(f.literal.trim())),
      },
    };
  });
}
