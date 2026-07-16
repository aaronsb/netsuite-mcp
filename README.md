# netsuite-mcp

An [MCP](https://modelcontextprotocol.io) server for the NetSuite **SuiteTalk REST API** and **SuiteQL**. It lets an MCP client (Claude Desktop, Claude Code, etc.) read and manage NetSuite records, run ad-hoc SuiteQL, execute saved searches, and inspect record metadata.

Authentication uses NetSuite **token-based authentication (TBA)** — OAuth 1.0a with HMAC-SHA256 signing.

## Tools

| Tool | Description |
|---|---|
| `manage_netsuite_record` | CRUD + `transform` on any record type (customer, invoice, salesOrder, …) via the REST record API. |
| `run_suiteql` | Execute a SuiteQL query with pagination (`limit`/`offset`). |
| `manage_saved_search` | List public saved searches or run one by internal ID / scriptid. |
| `get_record_metadata` | Inspect a record type's fields and sublists, or list all record types. |

## Requirements

- Node.js **≥ 20**
- A NetSuite account with the REST Web Services feature enabled
- A TBA integration record + access token (see [Authentication setup](#authentication-setup))

## Installation

### Option A — MCP Bundle (recommended for Claude Desktop)

Download `netsuite-mcp.mcpb` from the [latest release](https://github.com/aaronsb/netsuite-mcp/releases) and open it with Claude Desktop (Settings → Extensions). Claude Desktop will prompt for your five NetSuite credentials and store the secrets in the OS keychain.

To build the bundle yourself:

```bash
make mcpb          # produces netsuite-mcp.mcpb
```

### Option B — From source

```bash
git clone https://github.com/aaronsb/netsuite-mcp.git
cd netsuite-mcp
make install
make build
```

Then register it with your MCP client. Example (`.mcp.json` / Claude Code):

```json
{
  "mcpServers": {
    "netsuite": {
      "command": "node",
      "args": ["/absolute/path/to/netsuite-mcp/build/index.js"],
      "env": {
        "NETSUITE_ACCOUNT_ID": "1234567",
        "NETSUITE_CONSUMER_KEY": "…",
        "NETSUITE_CONSUMER_SECRET": "…",
        "NETSUITE_TOKEN_ID": "…",
        "NETSUITE_TOKEN_SECRET": "…"
      }
    }
  }
}
```

## Configuration

All configuration is via environment variables. Copy `.env.example` to `.env` for local development.

| Variable | Description |
|---|---|
| `NETSUITE_ACCOUNT_ID` | Account ID, e.g. `1234567` or `1234567_SB1` for a sandbox. |
| `NETSUITE_CONSUMER_KEY` | Integration record consumer key. |
| `NETSUITE_CONSUMER_SECRET` | Integration record consumer secret. |
| `NETSUITE_TOKEN_ID` | Access token ID. |
| `NETSUITE_TOKEN_SECRET` | Access token secret. |

The account ID also determines the API host: `https://<account-id>.suitetalk.api.netsuite.com` (underscores are converted to hyphens).

## Authentication setup

1. In NetSuite, enable **Setup → Company → Enable Features → SuiteCloud → REST Web Services** and **Token-Based Authentication**.
2. Create an **Integration record** (Setup → Integration → Manage Integrations → New) with Token-Based Authentication enabled. Record the **Consumer Key** and **Consumer Secret**.
3. Create an **Access Token** (Setup → Users/Roles → Access Tokens → New) for the integration + a user + a role with the needed permissions. Record the **Token ID** and **Token Secret**.
4. Supply all five values via the environment variables above.

> **Security:** these five values grant API access to your NetSuite account. Never commit them. `.env` and `.mcp.json` are gitignored. When distributing via the `.mcpb` bundle, the secrets are entered by the end user and stored by the client, not baked into the artifact.

## Development

```bash
make install      # install dependencies
make build        # compile TypeScript to build/
make dev          # watch mode
make test         # run the vitest suite
make lint         # type-check without emitting
make mcpb         # build the .mcpb bundle
make help         # list all targets
```

## License

[MIT](./LICENSE)
