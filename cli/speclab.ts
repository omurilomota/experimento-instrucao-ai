import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { FORMATS, analyze, checkDiff, printers, type EditableFormat, type Format } from "../src/core";

const HELP = `speclab - contracts for coding agents

  speclab validate <file> [--registry <file>] [--json]
  speclab convert <file> --to dsl|json|markdown|prose
  speclab check <file> --diff <file|->
  speclab check <file> --git [--base <rev>]

The format comes from the extension: .spec, .json or .md
--git reads the tracked changes directly from Git (working tree and index
against HEAD, or against --base <rev>) instead of a diff file.
The registry defaults to speclab.registry.json next to the contract.
Exit codes: 0 fine, 1 problems found, 2 wrong usage.`;

function stop(message: string): never {
  console.error(message);
  process.exit(2);
}
const read = (path: string) => {
  try {
    return readFileSync(path === "-" ? 0 : path, "utf8");
  } catch {
    return stop(`Cannot read ${path}`);
  }
};

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      registry: { type: "string" },
      to: { type: "string" },
      diff: { type: "string" },
      git: { type: "boolean" },
      base: { type: "string" },
      json: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  const [command, file] = positionals;
  if (values.help || !command) return console.log(HELP);
  if (!["validate", "convert", "check"].includes(command)) stop(`Unknown command "${command}"\n\n${HELP}`);
  if (!file) stop(`${command} needs a file\n\n${HELP}`);

  const format = FORMATS.find((f) => f.id !== "prose" && file.endsWith(`.${f.extension}`))?.id as EditableFormat | undefined;
  if (!format) stop(`${basename(file)} should end in .spec, .json or .md`);
  const src = read(file);
  const beside = join(dirname(file), "speclab.registry.json");
  const registryPath = values.registry ?? (existsSync(beside) ? beside : undefined);
  const result = analyze(src, format, registryPath ? read(registryPath) : null);
  const where = (from = 0) => {
    const before = src.slice(0, from).split("\n");
    return `${before.length}:${before[before.length - 1].length + 1}`;
  };
  const failed = result.diagnostics.some((d) => d.level === "error");

  if (command === "validate") {
    if (values.json) console.log(JSON.stringify({ valid: !failed, diagnostics: result.diagnostics, trace: result.trace }, null, 2));
    else {
      for (const d of result.diagnostics) console.log(`${file}:${where(d.from)}  ${d.level} ${d.code}  ${d.message}${d.hint ? `\n    ${d.hint}` : ""}`);
      if (!registryPath && result.spec?.evidence.some((e) => e.kind === "test")) console.log("No registry found, so test references were not resolved.");
      else if (result.parsed) console.log(`${result.trace.filter((t) => t.covered).length} of ${result.trace.length} requirements can be checked.`);
    }
    process.exitCode = failed ? 1 : 0;
    return;
  }

  if (!result.spec || !result.parsed) {
    console.error(`${file} has syntax errors. Run: speclab validate ${file}`);
    process.exitCode = 1;
    return;
  }
  if (command === "convert") {
    if (!FORMATS.some((f) => f.id === values.to)) stop("--to must be dsl, json, markdown or prose");
    process.stdout.write(printers[values.to as Format](result.spec));
    return;
  }
  if (values.git && values.diff) stop("use either --diff or --git, not both");
  if (values.base && !values.git) stop("--base requires --git");
  if (!values.diff && !values.git) stop("check needs --diff <file> (or - for a pipe) or --git [--base <rev>]");
  let diffText: string;
  if (values.git) {
    const range = values.base ?? "HEAD";
    try {
      diffText = execFileSync("git", ["diff", "--no-color", "--find-renames", range], {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      });
    } catch (e) {
      stop(`git diff ${range} failed: ${((e as Error).message ?? "").split("\n")[0]}`);
    }
  } else {
    diffText = read(values.diff!);
  }
  const findings = checkDiff(result.spec, diffText);
  if (!findings.length) console.log("Nothing to check: the diff is empty or the contract sets no limits.");
  for (const f of findings) console.log(`${f.result.padEnd(8)} ${f.rule}  ${f.detail}`);
  process.exitCode = findings.some((f) => f.result === "broken") ? 1 : 0;
}

try {
  main();
} catch (e) {
  stop((e as Error).message);
}
