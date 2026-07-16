import type { ReadResourceResult } from "@modelcontextprotocol/sdk/types.js";

import type { CapabilitiesProvider } from "../capabilities/discovery.js";
import { renderCapabilities } from "../capabilities/discovery.js";
import type { NetSuiteClient } from "../client/netsuite-client.js";

export const CAPABILITIES_URI = "netsuite://capabilities";
const FIELDS_PREFIX = "netsuite://records/";
const FIELDS_SUFFIX = "/fields";

/** Static resources advertised by ListResources. */
export function listResources() {
  return [
    {
      uri: CAPABILITIES_URI,
      name: "NetSuite connection capabilities",
      description:
        "Discovered record types, public saved searches, and SuiteQL guidance " +
        "for the connected account. Read this first to plan queries without probing.",
      mimeType: "text/markdown",
    },
  ];
}

/** Resource templates advertised by ListResourceTemplates. */
export function listResourceTemplates() {
  return [
    {
      uriTemplate: `${FIELDS_PREFIX}{recordType}${FIELDS_SUFFIX}`,
      name: "Record type fields",
      description:
        "Field definitions for a single record type (name, type, writability) " +
        "and its SuiteQL table — one read instead of a metadata probe.",
      mimeType: "text/markdown",
    },
  ];
}

/** Resolve a resource URI to its content. Throws on unknown URIs. */
export async function readResource(
  uri: string,
  provider: CapabilitiesProvider,
  client: NetSuiteClient,
  now: number,
): Promise<ReadResourceResult> {
  if (uri === CAPABILITIES_URI) {
    const cap = await provider.get(now);
    return md(uri, renderCapabilities(cap));
  }

  const recordType = parseFieldsUri(uri);
  if (recordType) {
    const metadata = await client.getMetadata(recordType);
    return md(uri, renderFields(recordType, metadata));
  }

  throw new Error(`Unknown resource URI: ${uri}`);
}

/** Extract the record type from a `netsuite://records/{type}/fields` URI. */
function parseFieldsUri(uri: string): string | null {
  if (!uri.startsWith(FIELDS_PREFIX) || !uri.endsWith(FIELDS_SUFFIX)) {
    return null;
  }
  const raw = uri.slice(FIELDS_PREFIX.length, -FIELDS_SUFFIX.length);
  if (!raw) return null;

  let recordType: string;
  try {
    recordType = decodeURIComponent(raw);
  } catch {
    return null; // malformed percent-encoding
  }

  // Validate AFTER decoding: record types are strict identifiers, so a
  // percent-encoded separator (e.g. `%2F`) or dot-segment cannot smuggle extra
  // path segments into the metadata-catalog REST path. getMetadata interpolates
  // this value unescaped and does not sanitize it itself.
  if (!/^[A-Za-z0-9_]+$/.test(recordType)) return null;
  return recordType;
}

function renderFields(
  recordType: string,
  metadata: Record<string, unknown>,
): string {
  const lines: string[] = [];
  lines.push(`# Fields for \`${recordType}\``);
  lines.push("");

  const properties = metadata.properties as
    | Record<string, Record<string, unknown>>
    | undefined;

  if (properties && Object.keys(properties).length) {
    lines.push("| field | type | writable | label |");
    lines.push("| --- | --- | --- | --- |");
    for (const [fieldId, def] of Object.entries(properties)) {
      const type = (def.type as string) || "unknown";
      const writable = def.readOnly ? "no" : "yes";
      const label = (def.title as string) || "";
      lines.push(`| ${fieldId} | ${type} | ${writable} | ${label} |`);
    }
  } else {
    lines.push("_No field definitions returned for this record type._");
  }

  lines.push("");
  lines.push(
    `Query with SuiteQL, e.g. \`SELECT id FROM ${recordType} FETCH FIRST 10 ROWS ONLY\`.`,
  );
  return lines.join("\n");
}

function md(uri: string, text: string): ReadResourceResult {
  return { contents: [{ uri, mimeType: "text/markdown", text }] };
}
