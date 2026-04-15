import type { NetSuiteClient } from "../client/netsuite-client.js";
import type { ToolResponse } from "../types/index.js";
import { formatPaginationInfo } from "../utils/pagination.js";

export async function handleRecordRequest(
  client: NetSuiteClient,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const operation = args.operation as string;
  const recordType = args.recordType as string;

  switch (operation) {
    case "get":
      return handleGet(client, recordType, args);
    case "list":
      return handleList(client, recordType, args);
    case "create":
      return handleCreate(client, recordType, args);
    case "update":
      return handleUpdate(client, recordType, args);
    case "delete":
      return handleDelete(client, recordType, args);
    case "transform":
      return handleTransform(client, recordType, args);
    default:
      return errorResponse(
        `Unknown operation: ${operation}. Valid operations: get, list, create, update, delete, transform`,
      );
  }
}

async function handleGet(
  client: NetSuiteClient,
  recordType: string,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const id = args.id as string | undefined;
  if (!id) {
    return errorResponse("'id' is required for get operation");
  }

  const expand = args.expand as string[] | undefined;
  const record = await client.getRecord(recordType, id, expand);

  return textResponse(
    `${recordType} #${id}\n${formatRecord(record)}`,
  );
}

async function handleList(
  client: NetSuiteClient,
  recordType: string,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const query = args.query as string | undefined;
  const limit = (args.limit as number) || 100;
  const offset = (args.offset as number) || 0;

  const result = await client.listRecords(recordType, query, limit, offset);

  const lines: string[] = [];
  lines.push(`${recordType} records`);
  lines.push(formatPaginationInfo(result.offset, result.count, result.totalResults, result.hasMore));
  lines.push("---");

  for (const item of result.items) {
    lines.push(formatRecordSummary(item));
  }

  if (result.items.length === 0) {
    lines.push("No records found.");
  }

  return textResponse(lines.join("\n"));
}

async function handleCreate(
  client: NetSuiteClient,
  recordType: string,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const body = args.body as Record<string, unknown> | undefined;
  if (!body) {
    return errorResponse("'body' is required for create operation");
  }

  const result = await client.createRecord(recordType, body);

  return textResponse(
    `Created ${recordType} successfully\n${formatRecord(result)}`,
  );
}

async function handleUpdate(
  client: NetSuiteClient,
  recordType: string,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const id = args.id as string | undefined;
  const body = args.body as Record<string, unknown> | undefined;

  if (!id) {
    return errorResponse("'id' is required for update operation");
  }
  if (!body) {
    return errorResponse("'body' is required for update operation");
  }

  const result = await client.updateRecord(recordType, id, body);

  return textResponse(
    `Updated ${recordType} #${id} successfully\n${formatRecord(result)}`,
  );
}

async function handleDelete(
  client: NetSuiteClient,
  recordType: string,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const id = args.id as string | undefined;
  if (!id) {
    return errorResponse("'id' is required for delete operation");
  }

  await client.deleteRecord(recordType, id);

  return textResponse(`Deleted ${recordType} #${id} successfully`);
}

async function handleTransform(
  client: NetSuiteClient,
  recordType: string,
  args: Record<string, unknown>,
): Promise<ToolResponse> {
  const id = args.id as string | undefined;
  const transformTo = args.transformTo as string | undefined;

  if (!id) {
    return errorResponse("'id' is required for transform operation");
  }
  if (!transformTo) {
    return errorResponse("'transformTo' is required for transform operation");
  }

  const body = args.body as Record<string, unknown> | undefined;
  const result = await client.transformRecord(recordType, id, transformTo, body || undefined);

  return textResponse(
    `Transformed ${recordType} #${id} to ${transformTo}\n${formatRecord(result)}`,
  );
}

function formatRecord(record: Record<string, unknown>): string {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(record)) {
    if (value === null || value === undefined) continue;
    if (typeof value === "object") {
      lines.push(`${key}: ${JSON.stringify(value)}`);
    } else {
      lines.push(`${key}: ${value}`);
    }
  }
  return lines.join("\n");
}

function formatRecordSummary(record: Record<string, unknown>): string {
  const id = record.id || record.internalid || "?";
  const name =
    record.companyname ||
    record.entityid ||
    record.name ||
    record.title ||
    record.tranid ||
    "";
  return `#${id} | ${name}`;
}

function textResponse(text: string): ToolResponse {
  return { content: [{ type: "text", text }] };
}

function errorResponse(text: string): ToolResponse {
  return { content: [{ type: "text", text }], isError: true };
}
