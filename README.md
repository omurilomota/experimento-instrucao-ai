# SpecLab

Give AI agents better-defined tasks.

A structured specification language for coding agents. Define what an agent should accomplish, what it must preserve, and how its work can be verified.

## The project

SpecLab is an open-source experiment in expressing software tasks as inspectable contracts. It is built around intent, scope, constraints, acceptance and evidence.

The website has six main sections: Hero, The problem, Our approach, See it in practice, Research & benchmark, Get involved. The playground, documentation and benchmark explorer are separate views.

## The pilot

Two real-world tasks: React-admin navigation regression (T01) and Twenty CRM browser page title (T02). Four formats: Natural Language, Markdown, JSON and an experimental DSL. Eight executions, one per task-format combination.

- 8/8 successful executions
- 48/48 acceptance criteria passed
- 4/4 formats approved for each task
- JSON consumed fewer tokens in this pilot
- The experimental DSL did not demonstrate a correctness advantage

Preliminary results. One execution per task-format combination. No statistically significant performance advantage has been established.

## Sources of truth

- `vision.md`: what we are building and what we do not claim.
- `content.md`: the official website copy.
- `examples/`: T01 and T02, with provenance and validation notes.

The original prompts, repository revisions, harness and raw execution logs were not supplied. The specifications in `examples/` are editorial transcriptions of the reported tasks. They are validated against the current grammar, not claimed to be recovered benchmark artifacts.

## Run locally

```sh
npm install
npm run dev
npm run build
```

## CLI

```sh
npx esbuild cli/speclab.ts --bundle --platform=node --format=esm --outfile=bin/speclab.mjs
node bin/speclab.mjs validate examples/T02/page-title.spec
node bin/speclab.mjs convert examples/T02/page-title.spec --to json
node bin/speclab.mjs check spec.spec --diff changes.diff
# or read the diff straight from Git (tracked changes vs HEAD, or vs --base <rev>):
node bin/speclab.mjs check spec.spec --git --base HEAD
```

Paths quoted by Git (non-ASCII names, spaces, escapes) are decoded, so contracts behave the same
on repositories with accented file names.

## Tests

```sh
npx esbuild tests/core.test.ts --bundle --platform=node --format=esm --outfile=.cache/core.test.mjs
node --test .cache/core.test.mjs
npx esbuild tests/pilot.test.ts --bundle --platform=node --format=esm --outfile=.cache/pilot.test.mjs
node --test .cache/pilot.test.mjs
```

## Layout

- `src/core`: parser, formats, validation and diff checks; shared by browser and CLI.
- `src/pages`: public site, playground, benchmark explorer and documentation.
- `src/data/pilot.ts`: the pilot tasks and aggregate data, read from `examples/`.
- `cli`: the command line.
- `tests`: tests for the shared core.

No accounts, cloud agent execution, API keys, leaderboard or marketplace. Agent runs stay on your machine.

## Repository URL

No public project repository URL was supplied. The site offers source download and a link to create a repository, rather than an invented link. Set `VITE_GITHUB_URL` to the real repository URL when it exists.

## License

MIT
