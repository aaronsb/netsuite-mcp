.PHONY: build test dev clean install lint start help mcpb

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-15s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies
	npm install

build: ## Build TypeScript to build/
	npx tsc

dev: ## Watch mode - rebuild on changes
	npx tsc --watch

test: ## Run unit tests
	npx vitest run

test-watch: ## Run tests in watch mode
	npx vitest

mcpb: ## Build the .mcpb bundle (production deps only)
	bash scripts/build-mcpb.sh

clean: ## Remove build artifacts
	rm -rf build node_modules/.cache dist-mcpb *.mcpb

distclean: clean ## Remove build artifacts and node_modules
	rm -rf node_modules

start: build ## Build and start the MCP server
	node build/index.js

lint: ## Type-check without emitting
	npx tsc --noEmit
