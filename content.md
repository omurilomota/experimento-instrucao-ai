# SpecLab: website copy

This is the editorial source for the public website. Keep claims and limitations together. Use English for the site.

## 01 — Hero

Give AI agents better-defined tasks.

A structured specification language for coding agents.

Define what an agent should accomplish, what it must preserve, and how its work can be verified.

- Explore the specification
- View the benchmark

## 02 — The problem

A task is more than a prompt.

Software development tasks often involve more than describing what needs to be built.

They come with constraints, existing behavior, dependencies, acceptance criteria and expectations that are easy to overlook.

We are exploring a structured way to express these requirements so that they can be inspected, validated and tested.

## 03 — Our approach

Make requirements explicit.

We are developing a specification language built around five fundamental concepts:

- Intent — What needs to be accomplished?
- Scope — Where can the agent make changes?
- Constraints — What must the agent avoid?
- Acceptance — What defines a successful result?
- Evidence — How can completion be verified?

The goal is to turn development tasks into structured, inspectable contracts.

## 04 — See it in practice

From a real issue to a structured specification.

### T01 — Navigation regression

Repository: React-admin.

Reference context: Generic Internal Tool Template with Chakra UI.

An outdated filter update undid the user's navigation.

4/4 formats approved.

### T02 — Browser page title

Repository: Twenty CRM.

Reference context: Twenty Reviews in 2026.

A page displays its name correctly in the interface, but the browser tab still shows a generic application title.

A coding agent needs to understand the desired behavior and the conditions that define a correct implementation.

Instead of relying exclusively on a paragraph of instructions, we can represent the task using explicit requirements and verification criteria.

Our pilot tested different representations of this same task:

Natural Language · Markdown · JSON · Experimental DSL

4/4 formats approved.

- Explore the example

The task descriptions and results come from the pilot brief. The specifications shown are editorial transcriptions, validated against the current grammar; they are not recovered original prompts or test files.

## 05 — Research & benchmark

Research, not assumptions.

Does the way we describe a task influence how an AI agent performs?

We are testing this question with real software repositories and independent agent executions.

Our first pilot:

- 8/8 successful executions
- 48/48 acceptance criteria passed
- 4 specification formats
- 2 validated real-world tasks

Preliminary results. One execution per task-format combination. No statistically significant performance advantage has been established.

JSON consumed fewer tokens in this pilot. Our experimental DSL did not demonstrate a correctness advantage.

This is preliminary research, not a claim of superiority.

We are expanding the benchmark to investigate more complex tasks, consistency and recovery after feedback.

- Explore benchmark results

## 06 — Get involved

Built in the open.

The specification, validator, experiments and documentation are developed openly.

We welcome developers interested in AI agents, programming languages, software verification and experimental research.

- View on GitHub
- Read the documentation
- Open playground

A public repository URL has not been supplied. Do not invent one; provide source download and a link to create a repository on GitHub instead.
