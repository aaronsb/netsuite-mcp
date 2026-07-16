import { describe, expect, it, vi } from "vitest";

import type { NetSuiteClient } from "../client/netsuite-client.js";

import {
  CapabilitiesProvider,
  COMMON_RECORD_TYPES,
  renderCapabilities,
} from "./discovery.js";

function mockClient(overrides: Partial<NetSuiteClient> = {}): NetSuiteClient {
  return {
    listRecordTypes: vi.fn().mockResolvedValue({
      items: [
        { name: "customer", href: "/x/customer" },
        { name: "invoice", href: "/x/invoice" },
      ],
    }),
    listSavedSearches: vi.fn().mockResolvedValue({
      items: [{ id: "100", title: "Active Customers", recordtype: "customer" }],
      hasMore: false,
      offset: 0,
      count: 1,
    }),
    ...overrides,
  } as unknown as NetSuiteClient;
}

describe("CapabilitiesProvider", () => {
  it("discovers record types and saved searches", async () => {
    const client = mockClient();
    const cap = await new CapabilitiesProvider(client, "12345_SB1").get(1000);

    expect(cap.accountId).toBe("12345_SB1");
    expect(cap.recordTypes.map((r) => r.name)).toEqual(["customer", "invoice"]);
    expect(cap.savedSearches[0]).toEqual({
      id: "100",
      title: "Active Customers",
      recordType: "customer",
    });
    expect(cap.notes).toEqual([]);
  });

  it("caches within the TTL and only discovers once", async () => {
    const client = mockClient();
    const provider = new CapabilitiesProvider(client, "acct");

    await provider.get(1000);
    await provider.get(1000 + 60_000); // still within 10-min TTL

    expect(client.listRecordTypes).toHaveBeenCalledTimes(1);
  });

  it("re-discovers after the TTL expires", async () => {
    const client = mockClient();
    const provider = new CapabilitiesProvider(client, "acct");

    await provider.get(1000);
    await provider.get(1000 + 11 * 60 * 1000); // past TTL

    expect(client.listRecordTypes).toHaveBeenCalledTimes(2);
  });

  it("falls back to common record types and notes the failure", async () => {
    const client = mockClient({
      listRecordTypes: vi.fn().mockRejectedValue(new Error("403 forbidden")),
    });
    const cap = await new CapabilitiesProvider(client, "acct").get(1000);

    expect(cap.recordTypes.map((r) => r.name)).toEqual([...COMMON_RECORD_TYPES]);
    expect(cap.notes.join(" ")).toMatch(/Could not list record types/);
  });

  it("falls back to common types when the catalog has no named entries", async () => {
    const client = mockClient({
      listRecordTypes: vi.fn().mockResolvedValue({ items: [{ href: "/x" }, {}] }),
    });
    const cap = await new CapabilitiesProvider(client, "acct").get(1000);

    expect(cap.recordTypes.map((r) => r.name)).toEqual([...COMMON_RECORD_TYPES]);
    expect(cap.notes.join(" ")).toMatch(/no usable entries/);
  });

  it("degrades to empty saved searches without throwing", async () => {
    const client = mockClient({
      listSavedSearches: vi.fn().mockRejectedValue(new Error("no access")),
    });
    const cap = await new CapabilitiesProvider(client, "acct").get(1000);

    expect(cap.savedSearches).toEqual([]);
    expect(cap.notes.join(" ")).toMatch(/Could not list saved searches/);
  });
});

describe("renderCapabilities", () => {
  it("renders account, record types, and saved searches", () => {
    const md = renderCapabilities({
      accountId: "12345_SB1",
      recordTypes: [{ name: "customer" }, { name: "invoice" }],
      savedSearches: [{ id: "100", title: "Active Customers", recordType: "customer" }],
      notes: [],
      discoveredAt: 0,
    });

    expect(md).toContain("# NetSuite connection capabilities");
    expect(md).toContain("**Account:** 12345_SB1");
    expect(md).toContain("`customer`");
    expect(md).toContain("| 100 | Active Customers | customer |");
  });
});
