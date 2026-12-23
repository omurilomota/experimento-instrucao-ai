import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EXAMPLES,
  SAMPLE_DIFF,
  STARTER,
  analyze,
  checkDiff,
  compareFormats,
  draftFromText,
  floorAfterPerfect,
  globToRegExp,
  parsers,
  printers,
  runsNeeded,
} from "../src/core";

const codes = (src: string, registry: string | null = "{}") => analyze(src, "dsl", registry).diagnostics.map((d) => d.code);
const wrap = (body: string) => `task a.b {\n version 0.2\n intent { goal "Done" }\n ${body}\n}`;

test("starter leaves exactly one requirement unchecked", () => {
  const a = analyze(STARTER.source, "dsl", STARTER.registry);
  assert.deepEqual(a.diagnostics.map((d) => d.code), ["E301"]);
  assert.equal(a.trace.filter((t) => t.covered).length, 2);
  const d = a.diagnostics[0];
  assert.match(STARTER.source.slice(d.from, d.to), /^require FILTERS-003/);
});

for (const e of EXAMPLES)
  test(`example ${e.id} is clean and survives every format`, () => {
    const a = analyze(e.source, "dsl", e.registry);
    assert.deepEqual(a.diagnostics, []);
    assert.equal(printers.dsl(a.spec!), e.source);
    for (const f of ["dsl", "json", "markdown"] as const) assert.deepEqual(parsers[f](printers[f](a.spec!)).spec, a.spec);
    for (const g of compareFormats(a.spec!)) assert.equal(g.kept.json, g.total);
  });

test("one typo gives one error", () => {
  assert.deepEqual(codes(wrap(`scope { alow "x" }`)), ["E001"]);
  assert.deepEqual(codes(wrap(`scoop {\n allow "x"\n deny "y"\n }`)), ["E001"]);
  assert.deepEqual(codes(wrap(`scoop { allow "x" }`)), ["E001"]);
  assert.deepEqual(codes(wrap(`acceptance {\n require nope\n }`)), ["E001"]);
  assert.deepEqual(codes(wrap(`scope {\n allow "x\n deny "y"\n }`)), ["E001"]);
});

test("odd input never throws", () => {
  for (const s of ["", "task", "task {", "task a {", "}", "task a { toString { } }", "task a { intent {", "é"]) assert.ok(analyze(s, "dsl", "{}").diagnostics.length, s);
  for (const s of ["", "[]", "null", "{", '{"task":1}']) assert.ok(analyze(s, "json", "{}").diagnostics.length, s);
  assert.ok(codes(STARTER.source, "[1").includes("E002"));
});

test("semantic rules", () => {
  assert.ok(codes(wrap(`constraints { forbid magic }`)).includes("E201"));
  assert.ok(codes(wrap(`scope {\n allow "src/a/**"\n deny "src/**"\n}`)).includes("E202"));
  assert.ok(codes(wrap(`constraints { forbid dependency.add }\n evidence { command "npm install zod" }`)).includes("E203"));
  assert.ok(codes(wrap(`evidence { test A-1 }`)).includes("E302"));
  assert.ok(codes(wrap(`acceptance { require A-1 "x" }\n evidence { test A-1 }`)).includes("E303"));
  assert.ok(codes(wrap(`acceptance { require A-1 }`)).includes("W301"));
  assert.ok(codes(wrap(`acceptance { require A-1 "Page is fast" }`)).includes("W302"));
  assert.ok(!codes(wrap(`acceptance { require A-1 "Fast: under 200 ms" }`)).includes("W302"));
  assert.ok(codes(wrap(`acceptance { require A-1 "x" }\n evidence { test A-1 }`), `{"A-1":{"file":"t/a.ts"}}`).includes("N301"));
});

test("globs", () => {
  assert.ok(globToRegExp("src/**/*.test.ts").test("src/a.test.ts"));
  assert.ok(globToRegExp("src/**").test("src/a/b.ts"));
  assert.ok(!globToRegExp("src/*").test("src/a/b.ts"));
});

test("diff check finds the broken rules", () => {
  const { spec } = analyze(STARTER.source, "dsl", null);
  const broken = (d: string) => checkDiff(spec!, d).filter((f) => f.result === "broken").map((f) => `${f.rule}: ${f.detail}`);
  assert.deepEqual(broken(SAMPLE_DIFF), ["deny: packages/dashboard/tests/filters.reload.test.ts", "forbid dependency.add: localforage"]);
  assert.deepEqual(broken("M\tother/x.ts"), ["allow: other/x.ts"]);
  assert.deepEqual(broken("packages/dashboard/src/a.ts"), []);
  assert.deepEqual(checkDiff(spec!, ""), []);
});

test("drafts the Portuguese request without inventing evidence", () => {
  const s = draftFromText("Implementar uma página de gerenciamento de produtos. Preservar a API existente, adicionar filtros e garantir responsividade.")!;
  assert.equal(s.task, "gerenciamento.produtos");
  assert.deepEqual(s.constraints.preserve, ["public_api"]);
  assert.deepEqual(s.acceptance.map((a) => a.text), ["Adicionar filtros", "Garantir responsividade"]);
  assert.deepEqual(s.evidence, []);
  assert.deepEqual(codes(printers.dsl(s)).sort(), ["E301", "E301", "W302"]);
});

test("drafts an English request", () => {
  const s = draftFromText("Add CSV export to the React reports page. Don't add new dependencies, keep the API stable and show an error when the export fails")!;
  assert.deepEqual(s.constraints, { forbid: ["dependency.add"], preserve: ["public_api"] });
  assert.equal(s.acceptance.length, 1);
  assert.equal(s.environment.framework, "react");
  assert.equal(draftFromText("  "), null);
});

test("statistics", () => {
  assert.equal(Math.round(floorAfterPerfect(8) * 100), 69);
  assert.equal(runsNeeded(0.9, 0.8), 199);
});
