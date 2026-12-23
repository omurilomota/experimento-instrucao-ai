import { parsers, type EditableFormat } from "./formats";
import { KNOWN_ENVIRONMENT, VERSION, VOCABULARY, registrySchema, type Diagnostic, type Evidence, type Level, type Registry, type Spec } from "./ir";

/** The documentation page renders this table, so it cannot drift from the validator. */
export const RULES: Record<string, { level: Level; title: string }> = {
  E001: { level: "error", title: "The file does not follow the grammar" },
  E002: { level: "error", title: "The check registry cannot be read" },
  E101: { level: "error", title: "The task has no goal" },
  E102: { level: "error", title: "The task has no requirements" },
  E103: { level: "error", title: "The version is not supported" },
  E201: { level: "error", title: "A constraint is not in the vocabulary" },
  E202: { level: "error", title: "A deny rule cancels an allow rule" },
  E203: { level: "error", title: "A command does something the constraints forbid" },
  E301: { level: "error", title: "A requirement has no evidence" },
  E302: { level: "error", title: "Evidence points to a requirement that does not exist" },
  E303: { level: "error", title: "A test is not in the registry" },
  E304: { level: "error", title: "Two requirements share an ID" },
  W101: { level: "warning", title: "The version is missing" },
  W201: { level: "warning", title: "An environment value is not recognized" },
  W202: { level: "warning", title: "A command uses a different package manager" },
  W301: { level: "warning", title: "A requirement has an ID but no meaning" },
  W302: { level: "warning", title: "A requirement cannot be measured as written" },
  N301: { level: "note", title: "The agent can edit the test it is graded by" },
};

export function globToRegExp(glob: string): RegExp {
  const body = glob
    .replace(/^\.\//, "")
    .split(/(\*\*\/|\*\*|\*|\?)/)
    .map((p) =>
      p === "**/" ? "(?:.*/)?" : p === "**" ? ".*" : p === "*" ? "[^/]*" : p === "?" ? "[^/]" : p.replace(/[.+^${}()|[\]\\]/g, "\\$&"),
    )
    .join("");
  return new RegExp(`^${body}$`);
}
export const matchesAny = (path: string, globs: string[]) => globs.some((g) => globToRegExp(g).test(path));
export const inScope = (path: string, s: Spec) => (!s.scope.allow.length || matchesAny(path, s.scope.allow)) && !matchesAny(path, s.scope.deny);

const VAGUE =
  /(?<!\p{L})(fast|faster|quick(?:ly)?|nice(?:ly)?|clean(?:er)?|better|properly|correctly|intuitive|user[- ]friendly|robust|modern|responsive(?:ness)?|seamless(?:ly)?|scalable|as expected|works? well|r[áa]pid[oa]s?|melhor(?:es|ar)?|bonit[oa]|intuitiv[oa]|robust[oa]|modern[oa]|responsiv[oa]s?|responsividade|corretamente|adequad[oa]|escal[áa]vel|funciona(?:r)? bem)(?!\p{L})/iu;
/** A number is taken as a sign that the author already made the claim measurable. */
const vagueWord = (t: string) => (/\d/.test(t) ? undefined : VAGUE.exec(t)?.[0]);

const INSTALL = /\b(?:npm (?:i|install|add)|yarn add|pnpm (?:add|i|install)|bun add|pip install|cargo add)\s+[@\w]/;

export function validateSpec(s: Spec, registry: Registry | null): Diagnostic[] {
  const out: Diagnostic[] = [];
  const add = (code: string, message: string, extra: Partial<Diagnostic> = {}) => out.push({ code, level: RULES[code].level, message, ...extra });

  if (!s.speclab) add("W101", "No version declared", { hint: `Add: version ${VERSION}`, path: "task", needle: s.task });
  else if (s.speclab !== VERSION) add("E103", `Version ${s.speclab} is not supported`, { hint: `This validator reads ${VERSION}`, path: "version", needle: s.speclab });
  if (!s.intent.goal.trim()) add("E101", "The task has no goal", { hint: 'Add to intent: goal "..."', path: "task", needle: s.task });
  if (!s.acceptance.length) add("E102", "Nothing says when this task is done", { hint: "Add at least one require line to acceptance", path: "task", needle: s.task });

  for (const [key, known] of Object.entries(KNOWN_ENVIRONMENT)) {
    const value = s.environment[key as keyof Spec["environment"]];
    if (value && !known.includes(value)) add("W201", `${key} "${value}" is not recognized`, { hint: `Known values: ${known.join(", ")}`, path: `environment.${key}`, needle: value });
  }

  for (const rule of ["forbid", "preserve"] as const)
    s.constraints[rule].forEach((name, i) => {
      const names = VOCABULARY[rule].map((v) => v.name);
      if (!names.includes(name)) add("E201", `${rule} ${name} has no defined meaning`, { hint: `Use one of: ${names.join(", ")}`, path: `${rule}.${i}`, needle: name });
    });

  s.scope.allow.forEach((glob, i) => {
    const denied = s.scope.deny.find((d) => globToRegExp(d).test(glob.replace(/\*+/g, "x")));
    if (denied) add("E202", `allow "${glob}" never applies, because "${denied}" is denied`, { path: `allow.${i}`, needle: glob });
  });

  const pm = s.environment.package_manager;
  s.evidence.forEach((e, i) => {
    if (e.kind !== "command") return;
    const at = { path: `evidence.${i}`, needle: e.run };
    if (s.constraints.forbid.includes("dependency.add") && INSTALL.test(e.run)) add("E203", `"${e.run}" adds a package, but dependency.add is forbidden`, at);
    const used = /^(npm|yarn|pnpm|bun)\b/.exec(e.run)?.[1];
    if (used && pm && used !== pm && ["npm", "yarn", "pnpm", "bun"].includes(pm)) add("W202", `"${e.run}" uses ${used}, but the project uses ${pm}`, at);
  });

  const ids = new Set<string>();
  s.acceptance.forEach((a, i) => {
    const at = { path: `acceptance.${i}`, needle: a.id };
    if (ids.has(a.id)) add("E304", `${a.id} is declared twice`, at);
    ids.add(a.id);
    if (!s.evidence.some((e) => e.ref === a.id)) add("E301", `Nothing checks ${a.id}`, { hint: `Add to evidence: test ${a.id}`, ...at });
    const meaning = a.text || registry?.[a.id]?.title;
    if (!meaning) add("W301", `${a.id} does not say what it requires`, { hint: `Describe it: require ${a.id} "..."`, ...at });
    const vague = meaning && vagueWord(meaning);
    if (vague) add("W302", `${a.id} says "${vague}", which two people could judge differently`, { hint: "Replace it with a number, a state or an example", ...at });
  });

  s.evidence.forEach((e, i) => {
    const at = { path: `evidence.${i}`, needle: e.ref };
    if (e.ref && !ids.has(e.ref)) add("E302", `${e.kind} ${e.ref} has no matching requirement`, { hint: `Add to acceptance: require ${e.ref} "..."`, ...at });
    if (e.kind !== "test" || !registry) return;
    const entry = Object.hasOwn(registry, e.ref) ? registry[e.ref] : undefined;
    if (!entry) add("E303", `${e.ref} is not in the check registry`, { hint: "Register the test file that proves it", ...at });
    else if (inScope(entry.file, s)) add("N301", `The agent can edit ${entry.file}, the test that grades ${e.ref}`, { hint: `Add to scope: deny "${entry.file}"`, ...at });
  });

  const order: Record<Level, number> = { error: 0, warning: 1, note: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

export interface Trace {
  id: string;
  text?: string;
  checks: { evidence: Evidence; label: string; resolved: boolean }[];
  covered: boolean;
}

export function traceOf(s: Spec, registry: Registry | null): Trace[] {
  return s.acceptance.map((a) => {
    const checks = s.evidence
      .filter((e) => e.ref === a.id)
      .map((evidence) => {
        if (evidence.kind === "command") return { evidence, label: evidence.run, resolved: true };
        if (evidence.kind === "manual") return { evidence, label: evidence.how, resolved: true };
        const file = registry && Object.hasOwn(registry, a.id) ? registry[a.id].file : undefined;
        return { evidence, label: file ?? "not in the registry", resolved: !!file };
      });
    return { id: a.id, text: a.text || registry?.[a.id]?.title, checks, covered: checks.some((c) => c.resolved) };
  });
}

export function parseRegistry(src: string): { registry: Registry | null; error?: string } {
  if (!src.trim()) return { registry: {} };
  try {
    const r = registrySchema.safeParse(JSON.parse(src));
    if (r.success) return { registry: r.data };
    const issue = r.error.issues[0];
    return { registry: null, error: `${issue.path.join(".") || "Registry"}: ${issue.message}` };
  } catch (e) {
    return { registry: null, error: (e as Error).message };
  }
}

export interface Analysis {
  spec: Spec | null;
  /** False when the text could not be parsed cleanly, so it cannot be converted. */
  parsed: boolean;
  registry: Registry | null;
  diagnostics: Diagnostic[];
  trace: Trace[];
}

/** The single entry point shared by the web editor and the CLI. */
export function analyze(src: string, format: EditableFormat, registrySrc: string | null): Analysis {
  const { spec, errors, spans } = parsers[format](src);
  const reg = registrySrc === null ? { registry: null } : parseRegistry(registrySrc);
  const parsed = !!spec && !errors.length;
  const found = [...errors];
  if ("error" in reg && reg.error) found.push({ code: "E002", level: "error", message: `The check registry cannot be read. ${reg.error}` });
  if (parsed) found.push(...validateSpec(spec, reg.registry));
  const diagnostics = found.map((d) => {
    if (d.from !== undefined || d.code === "E002") return d;
    const span = d.path ? spans[d.path] : undefined;
    if (span) return { ...d, ...span };
    const at = d.needle ? src.indexOf(d.needle) : -1;
    return at < 0 ? { ...d, from: 0, to: 0 } : { ...d, from: at, to: at + d.needle!.length };
  });
  return { spec, parsed, registry: reg.registry, diagnostics, trace: spec ? traceOf(spec, reg.registry) : [] };
}
