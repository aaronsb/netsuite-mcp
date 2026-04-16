# LLM Installation Guide for NetSuite MCP Server

Installation and configuration guide for `@aaronsb/netsuite-mcp`.

## Installation

Add to MCP settings (no install required — uses npx):

```json
{
  "mcpServers": {
    "netsuite": {
      "command": "npx",
      "args": ["-y", "@aaronsb/netsuite-mcp"],
      "env": {
        "NETSUITE_ACCOUNT_ID": "<your-account-id>",
        "NETSUITE_CONSUMER_KEY": "<your-consumer-key>",
        "NETSUITE_CONSUMER_SECRET": "<your-consumer-secret>",
        "NETSUITE_TOKEN_ID": "<your-token-id>",
        "NETSUITE_TOKEN_SECRET": "<your-token-secret>"
      }
    }
  }
}
```

## Required Environment Variables

| Variable | Description | How to get it |
|----------|-------------|---------------|
| `NETSUITE_ACCOUNT_ID` | NetSuite account ID | Setup > Company > Company Information (e.g., `1234567` or `1234567_SB1` for sandbox) |
| `NETSUITE_CONSUMER_KEY` | OAuth 1.0 consumer key | Setup > Integration > Manage Integrations > New |
| `NETSUITE_CONSUMER_SECRET` | OAuth 1.0 consumer secret | Shown once when creating the integration record |
| `NETSUITE_TOKEN_ID` | OAuth 1.0 token ID | Setup > Users/Roles > Access Tokens > New |
| `NETSUITE_TOKEN_SECRET` | OAuth 1.0 token secret | Shown once when creating the access token |

## Tools

The server exposes 4 tools:

| Tool | Operations |
|------|-----------|
| `manage_netsuite_record` | `get`, `create`, `update`, `delete`, `list` — CRUD on any SuiteTalk record type |
| `run_suiteql` | Execute SuiteQL queries (SQL-like syntax for NetSuite data) |
| `manage_saved_search` | `execute`, `list` — run or list saved searches |
| `get_record_metadata` | Get field definitions, sublists, and relationships for a record type |

## Multiple Instances

```json
{
  "mcpServers": {
    "netsuite-prod": {
      "command": "npx",
      "args": ["-y", "@aaronsb/netsuite-mcp"],
      "env": {
        "NETSUITE_ACCOUNT_ID": "1234567",
        "NETSUITE_CONSUMER_KEY": "<prod-key>",
        "NETSUITE_CONSUMER_SECRET": "<prod-secret>",
        "NETSUITE_TOKEN_ID": "<prod-token>",
        "NETSUITE_TOKEN_SECRET": "<prod-token-secret>"
      }
    },
    "netsuite-sandbox": {
      "command": "npx",
      "args": ["-y", "@aaronsb/netsuite-mcp"],
      "env": {
        "NETSUITE_ACCOUNT_ID": "1234567_SB1",
        "NETSUITE_CONSUMER_KEY": "<sandbox-key>",
        "NETSUITE_CONSUMER_SECRET": "<sandbox-secret>",
        "NETSUITE_TOKEN_ID": "<sandbox-token>",
        "NETSUITE_TOKEN_SECRET": "<sandbox-token-secret>"
      }
    }
  }
}
```

## Verification

After setup, try: `get_record_metadata` with `recordType: "customer"` to confirm connectivity.
