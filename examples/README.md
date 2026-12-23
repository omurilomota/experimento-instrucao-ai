# Pilot task examples

These are the two real-world tasks reported in the project brief.

| ID | Task | Repository | Reported pilot result |
| --- | --- | --- | --- |
| T01 | Navigation regression | React-admin | 4/4 formats approved |
| T02 | Browser page title | Twenty CRM | 4/4 formats approved |

## Source and limits

The brief supplied the task descriptions and aggregate results, not the original prompts, source revisions, test files or execution logs. The `.spec`, `.json` and `.md` files here are **editorial transcriptions** of those descriptions, not recovered benchmark artifacts.

They are checked against the v0.2 grammar and validator. The manual checks are suggested ways to observe the stated outcome, not tests claimed to have been run in the pilot. No repository paths, test IDs or commands were invented. The IDs `NAV-001` and `TITLE-001` are local identifiers for these transcriptions.

The `.txt` files preserve the supplied task statements in natural language. The DSL is the canonical source for the website; JSON and Markdown are generated from it, so they cannot drift. No registry is needed because these examples describe manual evidence.

## Validate

```sh
npx esbuild cli/speclab.ts --bundle --platform=node --format=esm --outfile=bin/speclab.mjs
node bin/speclab.mjs validate examples/T01/navigation.spec
node bin/speclab.mjs validate examples/T02/page-title.spec
```

The pilot result is separate from this validation: all four formats passed these tasks in the pilot, but there was only one execution per task-format combination. No statistically significant performance advantage has been established.
