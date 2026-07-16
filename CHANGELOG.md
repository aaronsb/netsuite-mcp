# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-07-16

### Added
- MCP Bundle packaging: `manifest.json`, `scripts/build-mcpb.sh`, and a `make mcpb` target that produces a self-contained `netsuite-mcp.mcpb` with production-only dependencies. Credentials are declared as sensitive `user_config`.
- `README.md` covering tools, installation (bundle and source), configuration, and TBA setup.
- HTTP-layer tests for `NetSuiteClient` (URL construction, OAuth header, 204 handling, `Location`-header ID extraction, SuiteQL `Prefer: transient`, error parsing) and injection-guard tests.
- GitHub Actions CI running lint, tests, and build on a Node 20/22 matrix.
- This changelog.

### Changed
- Updated dependencies: `@modelcontextprotocol/sdk` → 1.29, `@types/node` → 26, `typescript` → 5.9, `vitest` → 4.

### Fixed
- SuiteQL injection risk in saved-search queries: `recordType` and `id` interpolated into query text are now validated against a strict identifier allowlist.

### Removed
- Unused `oauth-1.0a` and `crypto-js` dependencies (OAuth signing uses Node's built-in `crypto`).

## [0.1.0]

### Added
- Initial NetSuite MCP server: `manage_netsuite_record`, `run_suiteql`, `manage_saved_search`, and `get_record_metadata` tools over the SuiteTalk REST API with OAuth 1.0a (TBA) signing.
