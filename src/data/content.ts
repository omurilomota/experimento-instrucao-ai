import markdown from "../../content.md?raw";

/** The website reads its copy from the editorial source, not a second set of strings. */
const lines = markdown.split("\n").map((line) => line.trim());
const line = (prefix: string) => {
  const found = lines.find((l) => l.startsWith(prefix));
  if (!found) throw new Error(`Missing official copy: ${prefix}`);
  return found;
};
const plain = (prefix: string) => line(prefix).replace(/^- /, "");

export const COPY = {
  hero: {
    title: plain("Give AI agents"),
    subtitle: plain("A structured specification"),
    description: plain("Define what an agent"),
    explore: plain("- Explore the specification"),
    benchmark: plain("- View the benchmark"),
  },
  problem: {
    title: plain("A task is more"),
    first: plain("Software development tasks"),
    second: plain("They come with constraints"),
    third: plain("We are exploring a structured"),
  },
  approach: {
    title: plain("Make requirements explicit"),
    intro: plain("We are developing a specification"),
    conclusion: plain("The goal is to turn"),
  },
  practice: {
    title: plain("From a real issue"),
    intro: plain("A coding agent needs"),
    second: plain("Instead of relying"),
    formats: plain("Natural Language ·"),
    provenance: plain("The task descriptions and results"),
    explore: plain("- Explore the example"),
  },
  research: {
    title: plain("Research, not assumptions"),
    question: plain("Does the way"),
    method: plain("We are testing"),
    caveat: plain("Preliminary results"),
    finding: plain("JSON consumed"),
    disclaimer: plain("This is preliminary research"),
    future: plain("We are expanding"),
    explore: plain("- Explore benchmark results"),
  },
  involved: {
    title: plain("Built in the open"),
    intro: plain("The specification, validator"),
    welcome: plain("We welcome"),
    github: plain("- View on GitHub"),
    docs: plain("- Read the documentation"),
    playground: plain("- Open playground"),
  },
};

export const CONCEPT_QUESTIONS = Object.fromEntries(
  lines.filter((l) => /^- (Intent|Scope|Constraints|Acceptance|Evidence) — /.test(l)).map((l) => {
    const [name, question] = l.slice(2).split(" — ");
    return [name, question];
  }),
) as Record<"Intent" | "Scope" | "Constraints" | "Acceptance" | "Evidence", string>;
