import t01Source from "../../examples/T01/navigation.spec?raw";
import t01Text from "../../examples/T01/navigation.txt?raw";
import t02Source from "../../examples/T02/page-title.spec?raw";
import t02Text from "../../examples/T02/page-title.txt?raw";
import { parsers, printers, type Format } from "../core/formats";
import { CONCEPT_QUESTIONS, COPY } from "./content";

export interface PilotTask {
  id: "T01" | "T02";
  title: string;
  repo: string;
  repoUrl: string;
  context: string;
  description: string;
  source: string;
  natural: string;
  fileName: string;
  formats: Record<Format, string>;
}

function formats(source: string, natural: string): Record<Format, string> {
  const parsed = parsers.dsl(source);
  if (!parsed.spec || parsed.errors.length) throw new Error("A pilot transcription is not valid DSL");
  return {
    dsl: source,
    json: printers.json(parsed.spec),
    markdown: printers.markdown(parsed.spec),
    prose: natural,
  };
}

export const PILOT_TASKS: PilotTask[] = [
  {
    id: "T01",
    title: "Navigation regression",
    repo: "React-admin",
    repoUrl: "https://github.com/marmelab/react-admin",
    context: "Generic Internal Tool Template with Chakra UI",
    description: "An outdated filter update undid the user's navigation.",
    source: t01Source,
    natural: t01Text,
    fileName: "navigation.spec",
    formats: formats(t01Source, t01Text),
  },
  {
    id: "T02",
    title: "Browser page title",
    repo: "Twenty CRM",
    repoUrl: "https://github.com/twentyhq/twenty",
    context: "Twenty Reviews in 2026",
    description: "A page displays its name correctly in the interface, but the browser tab still shows a generic application title.",
    source: t02Source,
    natural: t02Text,
    fileName: "page-title.spec",
    formats: formats(t02Source, t02Text),
  },
];

export const PILOT = {
  executions: 8,
  successfulExecutions: 8,
  acceptancePassed: 48,
  acceptanceTotal: 48,
  formats: 4,
  tasks: 2,
  caveat: COPY.research.caveat,
};

export const FORMAT_TABS: { id: Format; label: string; extension: string }[] = [
  { id: "prose", label: "Natural Language", extension: "txt" },
  { id: "markdown", label: "Markdown", extension: "md" },
  { id: "json", label: "JSON", extension: "json" },
  { id: "dsl", label: "DSL", extension: "spec" },
];

export const CONCEPTS = [
  { name: "Intent", question: CONCEPT_QUESTIONS.Intent, example: "goal", description: "The desired outcome, not just a list of edits." },
  { name: "Scope", question: CONCEPT_QUESTIONS.Scope, example: "allow / deny", description: "The parts of the project that are in or out of bounds." },
  { name: "Constraints", question: CONCEPT_QUESTIONS.Constraints, example: "forbid / preserve", description: "Existing behavior and boundaries that must hold." },
  { name: "Acceptance", question: CONCEPT_QUESTIONS.Acceptance, example: "require", description: "Observable requirements for completion." },
  { name: "Evidence", question: CONCEPT_QUESTIONS.Evidence, example: "test / manual / command", description: "A concrete check linked to each requirement." },
] as const;
