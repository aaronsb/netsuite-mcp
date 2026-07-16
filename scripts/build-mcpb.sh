#!/usr/bin/env bash
# Build a self-contained MCP Bundle (.mcpb) with production-only dependencies.
#
# Staging is used so the bundle ships only runtime deps — devDependencies
# (typescript, vitest) never make it into the artifact.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAGE="${ROOT}/dist-mcpb"
OUT="${ROOT}/netsuite-mcp.mcpb"

cd "${ROOT}"

echo "==> Compiling TypeScript"
npm run build

echo "==> Validating manifest"
npx --yes @anthropic-ai/mcpb@latest validate manifest.json

echo "==> Staging production bundle"
rm -rf "${STAGE}"
mkdir -p "${STAGE}"
cp -r build manifest.json package.json package-lock.json LICENSE "${STAGE}/"
[ -f README.md ] && cp README.md "${STAGE}/"

echo "==> Installing production dependencies"
(cd "${STAGE}" && npm ci --omit=dev --ignore-scripts)

echo "==> Packing ${OUT}"
npx --yes @anthropic-ai/mcpb@latest pack "${STAGE}" "${OUT}"

rm -rf "${STAGE}"
echo "==> Done: ${OUT}"
