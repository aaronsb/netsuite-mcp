import type { NetSuiteClient } from "../client/netsuite-client.js";
import type { ToolResponse } from "../types/index.js";

export async function handleMetadataRequest(
  client: NetSuiteClient,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const operation = args.operation as string;

  switch (operation) {
    case "get":
      return handleGet(client, args);
    case "list":
      return handleListTypes(client);
    default:
      return {
        content: [
          {
            type: "text",
            text: `Unknown operation: ${operation}. Valid operations: get, list`,
          },
        ],
        isError: true,
      };
  }
}

async function handleGet(
  client: NetSuiteClient,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const recordType = args.recordType as string | undefined;
  if (!recordType) {
    return {
      content: [
        { type: "text", text: "'recordType' is required for get operation" },
      ],
      isError: true,
    };
  }

  const metadata = await client.getMetadata(recordType);

  const lines: string[] = [];
  lines.push(`Metadata for ${recordType}`);
  lines.push("---");

  // Extract properties (field definitions) from the JSON Schema response
  const properties = metadata.properties as
    | Record<string, Record<string, unknown>>
    | undefined;

  if (properties) {
    lines.push("Fields:");
    for (const [fieldId, fieldDef] of Object.entries(properties)) {
      const title = (fieldDef.title as string) || fieldId;
      const type = (fieldDef.type as string) || "unknown";
      const nullable = fieldDef.nullable ? " (nullable)" : "";
      const readOnly = fieldDef.readOnly ? " [read-only]" : "";
      lines.push(`  ${fieldId}: ${type}${nullable}${readOnly} — ${title}`);
    }
  }

  // Extract sublists
  const links = metadata.links as
    | Array<{ rel: string; href: string }>
    | undefined;
  if (links) {
    const sublists = links.filter(
      (l) => l.rel && l.rel !== "self" && l.rel !== "metadata-catalog",
    );
    if (sublists.length > 0) {
      lines.push("");
      lines.push("Sublists:");
      for (const link of sublists) {
        lines.push(`  ${link.rel}: ${link.href}`);
      }
    }
  }

  return { content: [{ type: "text", text: lines.join("\n") }] };
}

async function handleListTypes(
  client: NetSuiteClient,
): Promise<ToolResponse> {
  const catalog = await client.listRecordTypes();

  const lines: string[] = [];
  lines.push("Available Record Types");
  lines.push("---");

  // The metadata-catalog returns a JSON Schema with "items" or links
  const items = catalog.items as
    | Array<{ name: string; href: string }>
    | undefined;

  if (items) {
    for (const item of items) {
      lines.push(`${item.name}: ${item.href}`);
    }
  } else {
    // Fallback: dump keys
    const links = catalog.links as
      | Array<{ rel: string; href: string }>
      | undefined;
    if (links) {
      for (const link of links) {
        lines.push(`${link.rel}: ${link.href}`);
      }
    } else {
      lines.push(JSON.stringify(catalog, null, 2));
    }
  }

  return { content: [{ type: "text", text: lines.join("\n") }] };
}
