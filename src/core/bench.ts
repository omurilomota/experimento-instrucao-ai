import { z } from "zod";
import { FORMATS, type Format } from "./formats";

const count = z.number().int().nonnegative();
const amount = z.number().nonnegative();

export const runsSchema = z.strictObject({
  name: z.string().optional(),
  runs: z
    .array(
      z
        .strictObject({
          task: z.string(),
          format: z.enum(["dsl", "json", "markdown", "prose"]),
          model: z.string().optional(),
          criteriaPassed: count,
          criteriaTotal: count.min(1),
          inputTokens: count.optional(),
          outputTokens: count.optional(),
          costUsd: amount.optional(),
          latencyMs: amount.optional(),
        })
        .refine((r) => r.criteriaPassed <= r.criteriaTotal, "criteriaPassed is larger than criteriaTotal"),
    )
    .min(1),
});
export type RunFile = z.infer<typeof runsSchema>;

export interface FormatSummary {
  format: Format;
  label: string;
  runs: number;
  fullPasses: number;
  passed: number;
  total: number;
  tokens?: number;
  cost?: number;
  latency?: number;
}

const mean = (values: (number | undefined)[]) => {
  const known = values.filter((v) => v !== undefined);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : undefined;
};

export function summarize(file: RunFile): FormatSummary[] {
  return FORMATS.flatMap(({ id, label }) => {
    const runs = file.runs.filter((r) => r.format === id);
    if (!runs.length) return [];
    return {
      format: id,
      label,
      runs: runs.length,
      fullPasses: runs.filter((r) => r.criteriaPassed === r.criteriaTotal).length,
      passed: runs.reduce((n, r) => n + r.criteriaPassed, 0),
      total: runs.reduce((n, r) => n + r.criteriaTotal, 0),
      tokens: mean(runs.map((r) => (r.inputTokens === undefined || r.outputTokens === undefined ? undefined : r.inputTokens + r.outputTokens))),
      cost: mean(runs.map((r) => r.costUsd)),
      latency: mean(runs.map((r) => r.latencyMs)),
    };
  });
}

/** Lowest success rate still compatible with n passes out of n (one-sided, 95%). */
export const floorAfterPerfect = (n: number) => 0.05 ** (1 / n);

/** Runs per format needed to detect p1 vs p2 (two-sided 5% test, 80% power). */
export function runsNeeded(p1: number, p2: number): number {
  const d = Math.abs(p1 - p2);
  if (!d) return Infinity;
  const avg = (p1 + p2) / 2;
  const n = (1.96 * Math.sqrt(2 * avg * (1 - avg)) + 0.8416 * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2 / d ** 2;
  return Math.ceil(n);
}
