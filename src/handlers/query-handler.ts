import type { NetSuiteClient } from "../client/netsuite-client.js";
import type { ToolResponse } from "../types/index.js";
import type { NextStep } from "../utils/next-steps.js";
import { withSteps } from "../utils/next-steps.js";
import { formatPaginationInfo } from "../utils/pagination.js";

export async function handleQueryRequest(
  client: NetSuiteClient,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const query = args.query as string | undefined;
  if (!query) {
    return {
      content: [{ type: "text", text: "'query' is required" }],
      isError: true,
    };
  }

  const limit = (args.limit as number) || 100;
  const offset = (args.offset as number) || 0;

  const result = await client.runSuiteQL(query, limit, offset);

  const lines: string[] = [];
  lines.push("SuiteQL Results");
  lines.push(formatPaginationInfo(result.offset, result.count, result.totalResults, result.hasMore));
  lines.push("---");

  if (result.items.length === 0) {
    lines.push("No results found.");
    return { content: [{ type: "text", text: lines.join("\n") }] };
  }

  // Build column headers from first row
  const columns = Object.keys(result.items[0]);
  lines.push(columns.join(" | "));
  lines.push(columns.map(() => "---").join(" | "));

  // Data rows
  for (const row of result.items) {
    const values = columns.map((col) => {
      const val = row[col];
      if (val === null || val === undefined) return "";
      return String(val);
    });
    lines.push(values.join(" | "));
  }

  const steps: NextStep[] = [];
  if (result.hasMore) {
    steps.push({
      tool: "run_suiteql",
      description: "Fetch the next page",
      // Echo the effective page size (runSuiteQL caps limit at 1000) so the
      // suggested offset stride matches the count the page actually advanced by.
      example: { query, limit: Math.min(limit, 1000), offset: offset + result.count },
    });
  }

  return { content: [{ type: "text", text: withSteps(lines.join("\n"), steps) }] };
}
