import { VERSION, emptySpec, type Spec } from "./ir";

/**
 * Turns a plain request into a first draft, in English or Portuguese.
 * Fixed rules, no model: it separates what was said and never invents evidence.
 */
const VERB =
  "(?:add|allow|avoid|build|create|do not|don't|ensure|export|fix|handle|implement|keep|maintain|make|move|preserve|prevent|remove|rename|replace|return|show|support|update|use|validate|write|without|" +
  "não|sem|mantenha|preserve|adicione|garanta|evite|[a-zà-ú]{2,}(?:ar|er|ir))";
const CLAUSE = new RegExp(`[.;!?](?:\\s+|$)|\\n+|,\\s*(?:and\\s+|e\\s+)?(?=${VERB}\\b)|\\s+(?:and|e)\\s+(?=${VERB}\\b)`, "i");

const KEEP = /\b(?:preserv\w*|keep\w*|maintain\w*|mant\w+|(?:do not|don't|without) (?:break|chang)\w*|(?:não|sem) (?:quebr|alter|mud)\w*)/i;
const NEGATIVE = /(?:^|\s)(?:no|not|don't|never|without|avoid|não|sem|evit\w+|nenhuma?)(?:\s|$)/i;
const STOP = new Set(
  "a an the of for to in on with and or that this page feature new uma um o os as de do da dos das para em no na com e ou que página pagina tela nova novo existing existente add build create fix implement make update adicionar construir criar corrigir implementar fazer atualizar".split(" "),
);
const FRAMEWORKS = ["react", "vue", "svelte", "angular", "next.js", "express", "django", "rails", "laravel", "fastapi"];

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const has = (text: string, word: string) => new RegExp(`(^|[^\\w])${word.replace(".", "\\.")}([^\\w]|$)`, "i").test(text);

export function draftFromText(input: string): Spec | null {
  const clauses = input.split(CLAUSE).map((c) => c?.trim().replace(/[.,;]+$/, "")).filter(Boolean);
  if (!clauses.length) return null;
  const spec = emptySpec();
  spec.speclab = VERSION;
  spec.intent.goal = clauses[0];

  const words = (plain(clauses[0]).toLowerCase().match(/[a-z][a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w));
  spec.task = words.slice(0, 2).join(".") || "new.task";
  const prefix = (words.slice(0, 2).at(-1) ?? "task").toUpperCase();

  const push = (list: string[], v: string) => void (list.includes(v) || list.push(v));
  for (const clause of clauses.slice(1)) {
    if (NEGATIVE.test(clause) && /dependenc|dependênc|packages?\b|pacotes?\b|librar|bibliotec/i.test(clause)) push(spec.constraints.forbid, "dependency.add");
    else if (KEEP.test(clause) && /\bapi\b/i.test(clause)) push(spec.constraints.preserve, "public_api");
    else if (KEEP.test(clause) && /schema|database|banco/i.test(clause)) push(spec.constraints.forbid, "schema.change");
    else if (KEEP.test(clause) && /\btest/i.test(clause)) push(spec.constraints.preserve, "tests");
    else if (KEEP.test(clause) && /behaviou?r|comportamento/i.test(clause)) push(spec.constraints.preserve, "behavior");
    else spec.acceptance.push({ id: `${prefix}-${String(spec.acceptance.length + 1).padStart(3, "0")}`, text: clause[0].toUpperCase() + clause.slice(1) });
  }

  const framework = FRAMEWORKS.find((f) => has(input, f));
  if (framework) spec.environment.framework = framework;
  const pm = ["yarn", "pnpm", "npm"].find((p) => has(input, p));
  if (pm) spec.environment.package_manager = pm;
  return spec;
}
