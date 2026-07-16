---
status: Draft
date: 2026-07-16
deciders:
  - aaronsb
  - claude
related: []
---

# ADR-200: Reduce reconnaissance tax via capabilities resource and next-steps hints

## Context

The server exposes four tools (`manage_netsuite_record`, `run_suiteql`,
`manage_saved_search`, `get_record_metadata`) and nothing else. In practice an
agent asked to do real work — "find overdue invoices", "list customers in X" —
must first *reconnoiter the environment*: call `get_record_metadata` to learn
which record types exist, probe a type's fields, list saved searches, and only
then form the actual query. This "reconnaissance tax" is paid on nearly every
task, costs multiple round-trips, and pushes discovery reasoning into every
conversation instead of being answered once.

A survey of `aaronsb/jira-cloud` (a sibling MCP server) showed it avoids this by
front-loading discovery into MCP **resources** the agent reads instead of
probes, and by attaching operation-aware **"next steps"** to every tool result
so the agent doesn't re-derive what to call next. Our server currently declares
only the `tools` capability — no `resources`, no `prompts` — so the agent has no
readable environment surface at all.

## Decision

Add an MCP `resources` surface and response-level guidance that let the agent
read the environment rather than probe it:

1. **`netsuite://capabilities` resource.** A `CapabilitiesProvider`
   (`src/capabilities/discovery.ts`) discovers record types (metadata catalog)
   and public saved searches once, caches the result (10-minute TTL), and
   renders a Markdown document with SuiteQL guidance. Discovery is warmed in the
   background at startup and **degrades gracefully**: when the role lacks
   catalog/search access, it falls back to a curated common-record-type list and
   records the failure as a note rather than erroring.

2. **`netsuite://records/{recordType}/fields` resource template.** Returns one
   record type's fields (name, type, writability) in a single read — the
   readable analogue of `get_record_metadata get`, so routine field lookups stop
   being tool calls.

3. **Operation-aware "next steps"** (`src/utils/next-steps.ts`). Tool responses
   append a `Next steps` block with copy-paste argument JSON — saved-search
   `list` → `run`, SuiteQL results → next page. Additive text; never changes the
   primary payload.

4. **Description signposting.** All four tool descriptions name the resource to
   read first (`netsuite://capabilities`, and the fields template).

This ADR is written **after** a working prototype (branch
`feat/reasoning-order-prototype`), verified by unit tests and a stdio protocol
smoke test. Live-data validation against a real account is pending a valid
NetSuite TBA token.

## Consequences

### Positive

- The environment is discovered once and read as a resource, removing the
  probe-before-every-task loop and the round-trips it costs.
- Discovery reasoning is answered in one place (the capabilities doc) instead of
  being re-litigated per conversation.
- Next-steps and signposting steer reasoning order without prompt engineering in
  the client.
- Graceful degradation means a low-privilege role still gets a useful document.

### Negative

- New surface to maintain: a discovery/render module, resource handlers, and the
  `resources` capability declaration.
- The capabilities snapshot can be up to 10 minutes stale; a saved search created
  mid-session may not appear until the cache refreshes.
- The startup catalog/search calls add two API requests per cold start (best
  effort, non-fatal).

### Neutral

- Declaring `resources` changes the server's advertised capabilities; MCP clients
  that ignore resources are unaffected.
- Establishes a pattern that later work can extend (IDs+labels in payloads, MCP
  `prompts` for recurring workflows, more next-steps coverage).

## Alternatives Considered

- **Do nothing / rely on `get_record_metadata`.** Rejected: it is exactly the
  probe that creates the tax; keeping it as the only discovery path preserves the
  problem.
- **Bake discovery into every tool response instead of a resource.** Rejected:
  bloats every payload and still requires a tool *call* to obtain; a resource is
  read on demand and cached.
- **Static bundled catalog of record types/fields.** Rejected: NetSuite accounts
  differ (custom records, custom fields, per-role visibility); a static catalog
  is wrong for most accounts. Live discovery with a curated fallback is accurate
  where it can be and honest where it can't.
- **MCP `prompts` for whole workflows (e.g. AR aging).** Deferred, not rejected:
  complementary and a good follow-up, but heavier than the capabilities resource
  and not required to remove the core recon tax.
