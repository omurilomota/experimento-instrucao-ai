import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { analyze, parsers, printers } from "../src/core";

for (const [id, name] of [["T01", "navigation"], ["T02", "page-title"]]) {
  const base = join(process.cwd(), "examples", id, name);
  test(`${id}: the editorial specification is valid and has manual evidence`, () => {
    const src = readFileSync(`${base}.spec`, "utf8");
    const a = analyze(src, "dsl", "{}\n");
    assert.equal(a.parsed, true);
    assert.deepEqual(a.diagnostics, []);
    assert.equal(a.trace.length, 1);
    assert.equal(a.trace[0].covered, true);
    assert.equal(a.trace[0].checks[0].evidence.kind, "manual");
    assert.ok(readFileSync(`${base}.txt`, "utf8").trim());
  });
  test(`${id}: JSON and Markdown are exactly the canonical DSL representation`, () => {
    const src = readFileSync(`${base}.spec`, "utf8");
    const spec = parsers.dsl(src).spec!;
    const json = readFileSync(`${base}.json`, "utf8");
    const md = readFileSync(`${base}.md`, "utf8");
    assert.equal(json, printers.json(spec));
    assert.equal(md, printers.markdown(spec));
    assert.deepEqual(parsers.json(json).spec, spec);
    assert.deepEqual(parsers.markdown(md).spec, spec);
  });
}
