import type { NetSuiteClient } from "../client/netsuite-client.js";
import type { ToolResponse } from "../types/index.js";
import { formatPaginationInfo } from "../utils/pagination.js";

export async function handleSearchRequest(
  client: NetSuiteClient,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const operation = args.operation as string;

  switch (operation) {
    case "list":
      return handleList(client, args);
    case "run":
      return handleRun(client, args);
    default:
      return {
        content: [
          {
            type: "text",
            text: `Unknown operation: ${operation}. Valid operations: list, run`,
          },
        ],
        isError: true,
      };
  }
}

async function handleList(
  client: NetSuiteClient,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const recordType = args.recordType as string | undefined;
  const limit = (args.limit as number) || 100;
  const offset = (args.offset as number) || 0;

  const result = await client.listSavedSearches(recordType, limit, offset);

  const lines: string[] = [];
  lines.push("Saved Searches");
  lines.push(formatPaginationInfo(result.offset, result.count, result.totalResults, result.hasMore));
  lines.push("---");

  if (result.items.length === 0) {
    lines.push("No saved searches found.");
  } else {
    for (const search of result.items) {
      lines.push(`#${search.id} | ${search.title} | ${search.recordtype || "N/A"}`);
    }
  }

  return { content: [{ type: "text", text: lines.join("\n") }] };
}

async function handleRun(
  client: NetSuiteClient,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const id = args.id as string | undefined;
  if (!id) {
    return {
      content: [{ type: "text", text: "'id' is required for run operation" }],
      isError: true,
    };
  }

  const limit = (args.limit as number) || 100;
  const offset = (args.offset as number) || 0;

  const result = await client.runSavedSearch(id, limit, offset);

  const lines: string[] = [];
  lines.push(`Saved Search #${id} Results`);
  lines.push(formatPaginationInfo(result.offset, result.count, result.totalResults, result.hasMore));
  lines.push("---");

  if (result.items.length === 0) {
    lines.push("No results found.");
  } else {
    const columns = Object.keys(result.items[0]);
    lines.push(columns.join(" | "));
    lines.push(columns.map(() => "---").join(" | "));

    for (const row of result.items) {
      const values = columns.map((col) => {
        const val = row[col];
        if (val === null || val === undefined) return "";
        return String(val);
      });
      lines.push(values.join(" | "));
    }
  }

  return { content: [{ type: "text", text: lines.join("\n") }] };
}
