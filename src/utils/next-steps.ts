/**
 * Operation-aware "Next steps" hints appended to tool responses.
 *
 * Ported in spirit from jira-cloud's next-steps pattern: every result teaches
 * the agent what to reach for next, with ready-to-use argument JSON, so it
 * doesn't have to re-derive the reasoning order (or re-probe the environment).
 */

export interface NextStep {
  /** The tool to call next, if any. */
  tool?: string;
  /** Human-readable description of the suggested next action. */
  description: string;
  /** Copy-paste argument object for `tool`. */
  example?: Record<string, unknown>;
}

/** Render steps as a Markdown "Next steps" block. Empty input → "". */
export function formatSteps(steps: NextStep[]): string {
  if (!steps.length) return "";
  const lines = ["", "**Next steps:**"];
  for (const step of steps) {
    let line = `- ${step.description}`;
    if (step.tool) line += ` — \`${step.tool}\``;
    if (step.example) line += ` \`${JSON.stringify(step.example)}\``;
    lines.push(line);
  }
  return lines.join("\n");
}

/** Append a Next-steps block to an existing response body. */
export function withSteps(body: string, steps: NextStep[]): string {
  const block = formatSteps(steps);
  return block ? `${body}\n${block}` : body;
}
