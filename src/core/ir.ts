import { z } from "zod";

export const VERSION = "0.2";

/** Every format parses into, and prints from, this one structure. */
const ID = /^[A-Z][A-Z0-9_]*-\d+$/;
const TASK = /^[a-z][\w-]*(\.[\w-]+)*$/i;

export const isCriterionId = (s: string) => ID.test(s);
export const isTaskName = (s: string) => TASK.test(s);

const criterionId = z.string().regex(ID, "Expected an ID like FILTERS-001");
const text = z.string();

export const ENVIRONMENT_KEYS = ["runtime", "language", "framework", "package_manager"] as const;
export type EnvironmentKey = (typeof ENVIRONMENT_KEYS)[number];

export const KNOWN_ENVIRONMENT: Partial<Record<EnvironmentKey, string[]>> = {
  runtime: ["node", "deno", "bun", "browser", "python", "go", "rust", "jvm", "dotnet", "ruby", "php"],
  package_manager: ["npm", "yarn", "pnpm", "bun", "pip", "uv", "poetry", "cargo", "go", "maven", "gradle"],
};

export const specSchema = z.strictObject({
  speclab: text.default(""),
  task: text.regex(TASK, "Expected a dotted name like dashboard.filters"),
  intent: z
    .strictObject({ goal: text.default(""), context: z.array(text).default([]) })
    .default({ goal: "", context: [] }),
  environment: z
    .strictObject({
      runtime: text.optional(),
      language: text.optional(),
      framework: text.optional(),
      package_manager: text.optional(),
    })
    .default({}),
  scope: z
    .strictObject({ allow: z.array(text).default([]), deny: z.array(text).default([]) })
    .default({ allow: [], deny: [] }),
  constraints: z
    .strictObject({ forbid: z.array(text).default([]), preserve: z.array(text).default([]) })
    .default({ forbid: [], preserve: [] }),
  acceptance: z.array(z.strictObject({ id: criterionId, text: text.optional() })).default([]),
  evidence: z
    .array(
      z.discriminatedUnion("kind", [
        z.strictObject({ kind: z.literal("test"), ref: criterionId }),
        z.strictObject({ kind: z.literal("manual"), ref: criterionId, how: text }),
        z.strictObject({ kind: z.literal("command"), ref: criterionId.optional(), run: text }),
      ]),
    )
    .default([]),
});

export type Spec = z.infer<typeof specSchema>;
export type Evidence = Spec["evidence"][number];

export const registrySchema = z.record(
  z.string().regex(ID, "Expected an ID like FILTERS-001"),
  z.strictObject({ file: z.string().min(1), title: z.string().optional() }),
);
export type Registry = z.infer<typeof registrySchema>;

export interface VocabularyTerm {
  name: string;
  meaning: string;
  /** Whether a git diff alone is enough to detect a violation. */
  diff: boolean;
}

export const VOCABULARY: Record<"forbid" | "preserve", VocabularyTerm[]> = {
  forbid: [
    { name: "dependency.add", meaning: "No new packages in package.json", diff: true },
    { name: "dependency.remove", meaning: "No packages dropped from package.json", diff: true },
    { name: "file.create", meaning: "No new files", diff: true },
    { name: "file.delete", meaning: "No deleted files", diff: true },
    { name: "schema.change", meaning: "No changes to the stored data model", diff: false },
    { name: "network.call", meaning: "No new outbound requests", diff: false },
  ],
  preserve: [
    { name: "public_api", meaning: "Exported signatures and routes keep working", diff: false },
    { name: "behavior", meaning: "Observable behavior stays the same", diff: false },
    { name: "tests", meaning: "Existing test files are not modified", diff: true },
    { name: "styles", meaning: "Visual appearance stays the same", diff: false },
  ],
};

export function emptySpec(): Spec {
  return {
    speclab: "",
    task: "untitled",
    intent: { goal: "", context: [] },
    environment: {},
    scope: { allow: [], deny: [] },
    constraints: { forbid: [], preserve: [] },
    acceptance: [],
    evidence: [],
  };
}

export type Level = "error" | "warning" | "note";

export interface Diagnostic {
  code: string;
  level: Level;
  message: string;
  hint?: string;
  /** Address inside the spec, for example "acceptance.0". */
  path?: string;
  /** Text to look for when the format has no exact source positions. */
  needle?: string;
  from?: number;
  to?: number;
}

export type Span = { from: number; to: number };

export interface ParseResult {
  /** Null when nothing usable could be read. */
  spec: Spec | null;
  errors: Diagnostic[];
  spans: Record<string, Span>;
}

export interface Field {
  group: string;
  key: string;
  /** The value a reader would need to find in plain text. */
  literal: string;
}

/** Breaks a spec into atomic facts so two versions can be compared. */
export function fieldsOf(s: Spec): Field[] {
  const out: Field[] = [];
  const add = (group: string, key: string, literal: string) => out.push({ group, key: `${key}=${literal}`, literal });
  if (s.intent.goal) add("Goal and context", "goal", s.intent.goal);
  s.intent.context.forEach((c) => add("Goal and context", "context", c));
  for (const k of ENVIRONMENT_KEYS) if (s.environment[k]) add("Environment", k, s.environment[k]!);
  s.scope.allow.forEach((g) => add("Scope", "allow", g));
  s.scope.deny.forEach((g) => add("Scope", "deny", g));
  s.constraints.forbid.forEach((c) => add("Constraints", "forbid", c));
  s.constraints.preserve.forEach((c) => add("Constraints", "preserve", c));
  s.acceptance.forEach((a) => add("Requirements", a.id, a.text ?? a.id));
  s.evidence.forEach((e) => {
    if (e.kind === "test") add("Evidence", "test", e.ref);
    else if (e.kind === "manual") add("Evidence", `manual ${e.ref}`, e.how);
    else add("Evidence", `command ${e.ref ?? ""}`, e.run);
  });
  return out;
}
