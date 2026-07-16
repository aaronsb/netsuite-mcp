import type { NetSuiteClient } from "../client/netsuite-client.js";

/**
 * Front-loaded environment discovery.
 *
 * The recon tax we're attacking: agents call `get_record_metadata` / list
 * record types / probe saved searches before every real query. This provider
 * runs that discovery ONCE, caches it, and exposes it as the readable
 * `netsuite://capabilities` resource so the agent can read the environment
 * instead of probing it.
 *
 * Discovery is best-effort and degrades gracefully — a role that lacks
 * metadata-catalog or saved-search access still yields a useful (partial)
 * document with the failures noted, rather than an error.
 */

/** A NetSuite record type the connection can reach. */
export interface DiscoveredRecordType {
  name: string;
}

/** A public saved search discovered via SuiteQL. */
export interface DiscoveredSavedSearch {
  id: string;
  title: string;
  recordType?: string;
}

export interface Capabilities {
  accountId: string;
  recordTypes: DiscoveredRecordType[];
  savedSearches: DiscoveredSavedSearch[];
  /** Non-fatal problems encountered during discovery (permissions, etc.). */
  notes: string[];
  /** Epoch ms when this snapshot was built (injected, since scripts can't clock). */
  discoveredAt: number;
}

/**
 * Record types worth surfacing even when the metadata catalog is large or
 * unavailable — the ones agents reach for most. Purely a hint; the live
 * catalog (when reachable) is authoritative.
 */
export const COMMON_RECORD_TYPES = [
  "customer",
  "contact",
  "vendor",
  "employee",
  "salesOrder",
  "invoice",
  "purchaseOrder",
  "vendorBill",
  "creditMemo",
  "journalEntry",
  "inventoryItem",
  "assemblyItem",
  "account",
  "subsidiary",
  "location",
] as const;

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export class CapabilitiesProvider {
  private client: NetSuiteClient;
  private accountId: string;
  private cache: Capabilities | null = null;
  private inflight: Promise<Capabilities> | null = null;

  constructor(client: NetSuiteClient, accountId: string) {
    this.client = client;
    this.accountId = accountId;
  }

  /** Return cached capabilities, discovering (once) if stale or absent. */
  async get(now: number, force = false): Promise<Capabilities> {
    if (!force && this.cache && now - this.cache.discoveredAt < CACHE_TTL_MS) {
      return this.cache;
    }
    // Coalesce concurrent callers onto a single discovery run — but a forced
    // refresh must start its own run rather than join an in-flight non-forced one.
    if (force || !this.inflight) {
      const run = this.discover(now);
      this.inflight = run;
      // Only clear if we're still the current run (a later force may have replaced us).
      run.finally(() => {
        if (this.inflight === run) this.inflight = null;
      });
    }
    this.cache = await this.inflight;
    return this.cache;
  }

  private async discover(now: number): Promise<Capabilities> {
    const notes: string[] = [];

    // The two calls are independent; run them concurrently to halve cold-cache latency.
    const [recordTypes, savedSearches] = await Promise.all([
      this.discoverRecordTypes(notes),
      this.discoverSavedSearches(notes),
    ]);

    return {
      accountId: this.accountId,
      recordTypes,
      savedSearches,
      notes,
      discoveredAt: now,
    };
  }

  private async discoverRecordTypes(
    notes: string[],
  ): Promise<DiscoveredRecordType[]> {
    try {
      const catalog = await this.client.listRecordTypes();
      const items = catalog.items as Array<{ name?: string }> | undefined;
      const named = (items ?? [])
        .filter((i) => i.name)
        .map((i) => ({ name: i.name as string }));
      if (named.length) {
        return named;
      }
      notes.push(
        "Record-type catalog returned no usable entries; showing common types only.",
      );
    } catch (error) {
      notes.push(
        `Could not list record types (${errMsg(error)}); showing common types only.`,
      );
    }
    return COMMON_RECORD_TYPES.map((name) => ({ name }));
  }

  private async discoverSavedSearches(
    notes: string[],
  ): Promise<DiscoveredSavedSearch[]> {
    try {
      const result = await this.client.listSavedSearches(undefined, 200, 0);
      return result.items.map((row) => ({
        id: String(row.id ?? ""),
        title: String(row.title ?? ""),
        recordType: row.recordtype ? String(row.recordtype) : undefined,
      }));
    } catch (error) {
      notes.push(`Could not list saved searches (${errMsg(error)}).`);
      return [];
    }
  }
}

function errMsg(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Render a capabilities snapshot as the `netsuite://capabilities` document. */
export function renderCapabilities(cap: Capabilities): string {
  const lines: string[] = [];
  lines.push("# NetSuite connection capabilities");
  lines.push("");
  lines.push(
    "Read this first. It is the discovered state of the connected NetSuite " +
      "account, so you can plan a query without probing the environment.",
  );
  lines.push("");
  lines.push(`- **Account:** ${cap.accountId}`);
  lines.push(`- **Record types discovered:** ${cap.recordTypes.length}`);
  lines.push(`- **Public saved searches discovered:** ${cap.savedSearches.length}`);
  lines.push("");

  lines.push("## SuiteQL");
  lines.push(
    "- Use `run_suiteql` for reads across record types (SQL-92: joins, " +
      "aggregations, filters). Max 1000 rows/page; paginate with `limit`/`offset`.",
  );
  lines.push(
    "- For a record type's exact fields, read " +
      "`netsuite://records/{recordType}/fields` instead of calling metadata per query.",
  );
  lines.push("");

  lines.push("## Record types");
  if (cap.recordTypes.length) {
    const names = cap.recordTypes.map((r) => r.name).sort();
    lines.push(names.map((n) => `\`${n}\``).join(", "));
  } else {
    lines.push("_None discovered._");
  }
  lines.push("");

  lines.push("## Public saved searches");
  if (cap.savedSearches.length) {
    lines.push("| id | title | record type |");
    lines.push("| --- | --- | --- |");
    for (const s of cap.savedSearches) {
      lines.push(`| ${s.id} | ${s.title} | ${s.recordType ?? ""} |`);
    }
    lines.push("");
    lines.push(
      "Run one with `manage_saved_search` `{ operation: \"run\", id: \"<id>\" }`.",
    );
  } else {
    lines.push("_None discovered (or the role lacks access)._");
  }
  lines.push("");

  if (cap.notes.length) {
    lines.push("## Discovery notes");
    for (const n of cap.notes) lines.push(`- ${n}`);
    lines.push("");
  }

  return lines.join("\n");
}
