import { useEffect, type ReactNode } from "react";
import { KNOWN_ENVIRONMENT, RULES, VERSION, VOCABULARY } from "../core";
import { cn } from "../utils/cn";

const SECTIONS = [
  ["language", "Language"],
  ["constraints", "Constraints"],
  ["registry", "Registry"],
  ["rules", "Validator rules"],
  ["cli", "Command line"],
  ["agents", "Use with an agent"],
  ["related", "Related projects"],
  ["limits", "Limits"],
  ["contributing", "Contributing"],
] as const;

const Code = ({ children }: { children: string }) => (
  <pre tabIndex={0} className="code mt-4 overflow-x-auto border border-rule bg-sheet p-4">
    {children}
  </pre>
);
const C = ({ children }: { children: ReactNode }) => <code className="code rounded-sm bg-tint px-1 py-0.5 [overflow-wrap:anywhere]">{children}</code>;

function Section({ id, children }: { id: (typeof SECTIONS)[number][0]; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-rule pt-8 pb-12 first:border-0 first:pt-0">
      <h2 className="text-3xl">{SECTIONS.find((s) => s[0] === id)![1]}</h2>
      {children}
    </section>
  );
}

const GRAMMAR = `file         = "task" NAME "{" { version | block } "}"
version      = "version" NUMBER
block        = intent | environment | scope
             | constraints | acceptance | evidence

intent       = "intent" "{" { "goal" TEXT | "context" TEXT } "}"
environment  = "environment" "{" { ENV_KEY TEXT } "}"
scope        = "scope" "{" { "allow" GLOB | "deny" GLOB } "}"
constraints  = "constraints" "{" { "forbid" TERM | "preserve" TERM } "}"
acceptance   = "acceptance" "{" { "require" ID [ TEXT ] } "}"
evidence     = "evidence" "{" { "test" ID
                              | "manual" ID TEXT
                              | "command" [ ID ] TEXT } "}"

NAME         = dashboard.filters
ID           = FILTERS-001
ENV_KEY      = runtime | language | framework | package_manager
TEXT, GLOB   = "in double quotes"
comment      = # to the end of the line`;

export function Docs({ section }: { section?: string }) {
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView();
  }, [section]);

  return (
    <>
      <header className="pt-6 lg:pt-10">
        <h1 className="text-4xl leading-[1.05] sm:text-5xl">Documentation</h1>
        <p className="mt-4 max-w-[38rem] text-lg leading-snug text-mute">Language version {VERSION}. It is an experiment, so expect the grammar to change.</p>
      </header>
      <div className="mt-10 grid gap-x-14 gap-y-8 lg:grid-cols-[13rem_minmax(0,46rem)]">
        <nav aria-label="Documentation" className="lg:sticky lg:top-6 lg:self-start">
          <ul className="grid grid-cols-2 gap-x-4 lg:block">
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#/docs/${id}`}
                  onClick={() => document.getElementById(id)?.scrollIntoView()}
                  aria-current={section === id ? "true" : undefined}
                  className={cn("block py-1.5 hover:underline", section === id ? "font-semibold" : "text-mute")}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">
          <Section id="language">
            <p className="mt-3">
              A contract holds one task. Its main job is to connect each requirement to something that can prove it. The DSL, JSON and Markdown versions carry the same information, so use whichever fits your tools.
            </p>
            <Code>{GRAMMAR}</Code>
            <p className="mt-4">Blocks can come in any order and can be left out. Each statement stays on one line. Without an allow rule, every path is allowed except the denied ones.</p>
            <p className="mt-3">
              Known runtimes: {KNOWN_ENVIRONMENT.runtime!.join(", ")}. Known package managers: {KNOWN_ENVIRONMENT.package_manager!.join(", ")}. Other values give a warning.
            </p>
          </Section>

          <Section id="constraints">
            <p className="mt-3">Constraints come from a fixed list, so that each one has a single meaning. Some can be proven from a diff alone. The rest need a test or a reviewer.</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[34rem] border-collapse text-left">
                <thead>
                  <tr className="border-b-2 border-ink">
                    <th className="py-2 pr-4 font-medium text-mute">Constraint</th>
                    <th className="py-2 pr-4 font-medium text-mute">Meaning</th>
                    <th className="py-2 font-medium text-mute">From a diff</th>
                  </tr>
                </thead>
                <tbody>
                  {(["forbid", "preserve"] as const).flatMap((rule) =>
                    VOCABULARY[rule].map((t) => (
                      <tr key={rule + t.name} className="border-b border-rule align-top">
                        <td className="code py-2.5 pr-4 whitespace-nowrap">
                          {rule} {t.name}
                        </td>
                        <td className="py-2.5 pr-4">{t.meaning}</td>
                        <td className={cn("py-2.5", t.diff ? "text-green" : "text-mute")}>{t.diff ? "Yes" : "No"}</td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="registry">
            <p className="mt-3">
              <C>test FILTERS-001</C> is a reference. The registry says which file it points to. Without an entry, the reference is an error.
            </p>
            <Code>{`{
  "FILTERS-001": {
    "file": "tests/filters.reload.test.ts",
    "title": "Filters survive a page reload"
  }
}`}</Code>
            <p className="mt-4">
              Save it as <C>speclab.registry.json</C> beside your contracts. The title is optional and is used when the requirement has no text of its own. The validator checks that the entry exists. It does not open the file or run the test.
            </p>
          </Section>

          <Section id="rules">
            <p className="mt-3">Errors make a contract invalid. Warnings and notes do not.</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <tbody>
                  {Object.entries(RULES).map(([code, r]) => (
                    <tr key={code} className="border-b border-rule align-top">
                      <td className="code py-2.5 pr-4">{code}</td>
                      <td className="py-2.5 pr-4">{r.title}</td>
                      <td className={cn("py-2.5 capitalize", { error: "text-red", warning: "text-amber", note: "text-mute" }[r.level])}>{r.level}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="cli">
            <p className="mt-3">The command line uses the same parser and validator as this page. It is not on npm yet, so build it from a copy of the source:</p>
            <Code>{`npm install
npx esbuild cli/speclab.ts --bundle --platform=node \\
  --format=esm --outfile=bin/speclab.mjs`}</Code>
            <Code>{`# Validate, with the registry beside the file
node bin/speclab.mjs validate filters.spec

# Convert between formats
node bin/speclab.mjs convert filters.spec --to json

# Compare what changed with what was allowed
git diff main | node bin/speclab.mjs check filters.spec --diff -`}</Code>
            <p className="mt-4">
              It exits with 1 when a contract is invalid or a rule was broken, so it can stop a CI job. Add <C>--json</C> to <C>validate</C> for machine-readable output.
            </p>
          </Section>

          <Section id="agents">
            <ol className="mt-3 list-decimal space-y-2 pl-5 marker:text-mute">
              <li>Wirement some evidence.</li>
              <li>Write the tests first, and deny the agent access to them in scope.</li>
              <li>
                Press <b className="font-semibold">Copy for agent</b> in the playground and paste the result into your coding agent. Any agent that reads text will do.
              </li>
              <li>Run the tests, then check the diff against the contract.</li>
            </ol>
          </Section>

          <Section id="related">
            <p className="mt-3">Other projects cover nearby ground. If one of them fits your problem better, use it.</p>
            <dl className="mt-4 space-y-4">
              {[
                ["OpenSpec", "https://github.com/Fission-AI/OpenSpec", "Specs in plain Markdown, versioned beside the code, with a proposal and task folder for every change."],
                ["Open Agent Spec", "https://github.com/prime-vector/open-agent-spec", "YAML contracts that define an agent, its prompts and its input and output schemas, with a CLI to run them."],
                ["AgentSPEX", "https://arxiv.org/abs/2604.13346", "A language for agent workflows with explicit steps, branches and state, plus a harness and a visual editor."],
              ].map(([name, url, text]) => (
                <div key={name}>
                  <dt>
                    <a className="link font-semibold" href={url} target="_blank" rel="noreferrer">
                      {name}
                    </a>
                  </dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4">SpecLab is about one coding task at a time: whether each requirement can be checked, and whether the way it is written changes the result.</p>
          </Section>

          <Section id="contributing">
            <p className="mt-3">Start with a real task and a result that can be inspected. We welcome work on the language, validator, documentation and benchmark.</p>
            <ul className="mt-4 list-disc space-y-2 pl-5 marker:text-mute">
              <li>Share a failing case with the repository revision, task description and expected behavior.</li>
              <li>Keep task descriptions, acceptance criteria and evidence together. Do not invent test references.</li>
              <li>Report the model, harness, format and outcome for each benchmark run. Publish failures as well as successes.</li>
              <li>When changing the grammar, add a core test and update the documentation in the same change.</li>
            </ul>
            <p className="mt-4">The source archive includes the website, CLI, validator and examples. <a href="#/get-involved" className="link">Get the source</a>.</p>
          </Section>

          <Section id="limits">
            <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-mute">
              <li>There is no evidence yet that the DSL improves results. See the <a className="link" href="#/benchmark">benchmark</a>.</li>
              <li>A valid contract can still have a weak test behind it. The validator sees the link, not the quality.</li>
              <li>The check for vague wording is a word list in English and Portuguese. It misses things.</li>
              <li>Dependency rules only read package.json. Other ecosystems are not covered yet.</li>
              <li>Drafting from plain text splits sentences with fixed rules. Read the result before you use it.</li>
            </ul>
          </Section>
        </div>
      </div>
    </>
  );
}
