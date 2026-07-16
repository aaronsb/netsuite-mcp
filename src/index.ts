#!/usr/bin/env node
import { createRequire } from 'module';

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import { CapabilitiesProvider } from "./capabilities/discovery.js";
import { NetSuiteClient, NetSuiteError } from "./client/netsuite-client.js";
import { handleMetadataRequest } from "./handlers/metadata-handler.js";
import { handleQueryRequest } from "./handlers/query-handler.js";
import { handleRecordRequest } from "./handlers/record-handler.js";
import {
  listResources,
  listResourceTemplates,
  readResource,
} from "./handlers/resource-handler.js";
import { handleSearchRequest } from "./handlers/search-handler.js";
import { toolSchemas } from "./schemas/tool-schemas.js";
import type { NetSuiteConfig, ToolResponse } from "./types/index.js";

function loadConfig(): NetSuiteConfig {
  const required = [
    ["NETSUITE_ACCOUNT_ID", "accountId"],
    ["NETSUITE_CONSUMER_KEY", "consumerKey"],
    ["NETSUITE_CONSUMER_SECRET", "consumerSecret"],
    ["NETSUITE_TOKEN_ID", "tokenId"],
    ["NETSUITE_TOKEN_SECRET", "tokenSecret"],
  ] as const;

  const missing = required
    .filter(([envVar]) => !process.env[envVar])
    .map(([envVar]) => envVar);

  if (missing.length > 0) {
    console.error(
      `Missing required environment variables:\n${missing.map((v) => `  - ${v}`).join("\n")}`,
    );
    process.exit(1);
  }

  return {
    accountId: process.env.NETSUITE_ACCOUNT_ID!,
    consumerKey: process.env.NETSUITE_CONSUMER_KEY!,
    consumerSecret: process.env.NETSUITE_CONSUMER_SECRET!,
    tokenId: process.env.NETSUITE_TOKEN_ID!,
    tokenSecret: process.env.NETSUITE_TOKEN_SECRET!,
  };
}

const require = createRequire(import.meta.url);
let version = '0.0.0';
try { version = require('../package.json').version; } catch { /* MCPB bundle — version unavailable */ }

class NetSuiteServer {
  private server: Server;
  private client: NetSuiteClient;
  private capabilities: CapabilitiesProvider;

  constructor(config: NetSuiteConfig) {
    this.client = new NetSuiteClient(config);
    this.capabilities = new CapabilitiesProvider(this.client, config.accountId);

    this.server = new Server(
      {
        name: "netsuite-mcp",
        version,
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
      },
    );

    this.setupHandlers();
    this.setupResourceHandlers();
    this.setupErrorHandling();
  }

  private setupHandlers(): void {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: Object.entries(toolSchemas).map(([name, schema]) => ({
        name,
        description: schema.description,
        inputSchema: schema.inputSchema,
      })),
    }));

    // Dispatch tool calls
    const toolHandlers: Record<
      string,
      (client: NetSuiteClient, args: Record<string, unknown>) => Promise<ToolResponse>
    > = {
      manage_netsuite_record: handleRecordRequest,
      run_suiteql: handleQueryRequest,
      manage_saved_search: handleSearchRequest,
      get_record_metadata: handleMetadataRequest,
    };

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      const handler = toolHandlers[name];

      if (!handler) {
        return {
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
          isError: true,
        };
      }

      try {
        return await handler(this.client, args || {});
      } catch (error) {
        if (error instanceof NetSuiteError) {
          return {
            content: [
              {
                type: "text",
                text: formatNetSuiteError(error),
              },
            ],
            isError: true,
          };
        }

        const message =
          error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text", text: `Error: ${message}` }],
          isError: true,
        };
      }
    });
  }

  private setupResourceHandlers(): void {
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: listResources(),
    }));

    this.server.setRequestHandler(
      ListResourceTemplatesRequestSchema,
      async () => ({ resourceTemplates: listResourceTemplates() }),
    );

    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;
      return readResource(uri, this.capabilities, this.client, Date.now());
    });
  }

  private setupErrorHandling(): void {
    this.server.onerror = (error) => {
      console.error("[netsuite-mcp] Server error:", error);
    };

    process.on("SIGINT", async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("[netsuite-mcp] Server started on stdio transport");

    // Warm the capabilities cache in the background so the first read of
    // netsuite://capabilities is instant. Best-effort — failures are surfaced
    // in the resource document, not fatal to startup.
    this.capabilities.get(Date.now()).then(
      (cap) =>
        console.error(
          `[netsuite-mcp] Discovered ${cap.recordTypes.length} record types, ` +
            `${cap.savedSearches.length} saved searches`,
        ),
      (error) => console.error("[netsuite-mcp] Capability warm-up failed:", error),
    );
  }
}

function formatNetSuiteError(error: NetSuiteError): string {
  const lines = [`NetSuite API Error (${error.statusCode}): ${error.message}`];

  switch (error.statusCode) {
    case 400:
      lines.push(
        "Hint: Check field names and values. Use get_record_metadata to inspect valid fields.",
      );
      break;
    case 401:
      lines.push(
        "Hint: Authentication failed. Verify your NETSUITE_* environment variables.",
      );
      break;
    case 403:
      lines.push(
        "Hint: Permission denied. The integration role may lack access to this record type.",
      );
      break;
    case 404:
      lines.push(
        "Hint: Record not found. Verify the record type and ID are correct.",
      );
      break;
    case 429:
      lines.push(
        "Hint: Rate limited by NetSuite. Wait a moment and try again.",
      );
      break;
  }

  return lines.join("\n");
}

// --- Main ---

const config = loadConfig();
const server = new NetSuiteServer(config);
server.run().catch((error) => {
  console.error("[netsuite-mcp] Fatal error:", error);
  process.exit(1);
});
