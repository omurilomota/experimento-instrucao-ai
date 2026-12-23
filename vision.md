# SpecLab: vision

## What we are building

Give AI agents better-defined tasks.

SpecLab is an open-source, experimental specification language for coding agents. It makes intent, scope, constraints, acceptance and evidence explicit. The website explains the problem, shows tasks from our pilot, and lets developers try the specification in a playground.

The language is the core. The validator and CLI share that core. The playground is an interactive demonstration. The benchmark is the evidence, not a claim of superiority.

## What we have demonstrated

- Two real-world software engineering tasks: React-admin navigation regression (T01) and Twenty CRM browser page title (T02).
- Four representations: Natural Language, Markdown, JSON and an experimental DSL.
- Eight independent executions: one for each task-format combination.
- 8/8 successful executions and 48/48 acceptance criteria passed.
- All four formats passed both tasks.
- JSON consumed fewer tokens in this pilot.
- The experimental DSL did not demonstrate a correctness advantage.

Preliminary results. One execution per task-format combination. No statistically significant performance advantage has been established.

## What we do not claim

- That the DSL is better than JSON, Markdown or natural language.
- That the small pilot establishes a general performance advantage.
- That a valid specification proves an agent completed a task.
- That a manual check in an example was actually executed by the pilot.
- That this project is the first specification language, benchmark or editor.
- That unprovided repository revisions, harnesses, original prompts or execution logs are available.

## Sources and boundaries

The task descriptions and pilot totals come from the project brief. The DSL transcriptions in `examples/` are editorial representations of those descriptions, not recovered original benchmark artifacts. They are checked against the current grammar; that is not a claim that the original repositories were tested again.

The pilot's raw logs, per-format token totals, costs, latencies, model versions, repository revisions and exact harness were not supplied. They must not be filled with invented data. The browser can read a local run file, but never runs an agent or asks for API keys.

## Next research

Expand to more complex tasks, repeated executions, consistency and recovery after feedback. Keep the original task, repository revision, model, harness and per-run outcomes together. Report failures as well as successes.

## Scope of the website

Six main sections: Hero, The problem, Our approach, See it in practice, Research & benchmark, Get involved. The playground, documentation and benchmark explorer are separate views. No accounts, cloud execution, leaderboard or marketplace.
