import { describe, it, expect, vi, beforeEach } from "vitest";
import { handleRecordRequest } from "../src/handlers/record-handler.js";
import { handleQueryRequest } from "../src/handlers/query-handler.js";
import { handleSearchRequest } from "../src/handlers/search-handler.js";
import { handleMetadataRequest } from "../src/handlers/metadata-handler.js";
import type { NetSuiteClient } from "../src/client/netsuite-client.js";

function mockClient(overrides: Partial<NetSuiteClient> = {}): NetSuiteClient {
  return {
    getRecord: vi.fn().mockResolvedValue({ id: "123", companyname: "Acme Corp" }),
    listRecords: vi.fn().mockResolvedValue({
      items: [
        { id: "1", companyname: "Acme" },
        { id: "2", companyname: "Beta Inc" },
      ],
      hasMore: false,
      totalResults: 2,
      offset: 0,
      count: 2,
    }),
    createRecord: vi.fn().mockResolvedValue({ id: "456", _location: "/customer/456" }),
    updateRecord: vi.fn().mockResolvedValue({}),
    deleteRecord: vi.fn().mockResolvedValue(undefined),
    transformRecord: vi.fn().mockResolvedValue({ id: "789", type: "invoice" }),
    runSuiteQL: vi.fn().mockResolvedValue({
      items: [{ id: "1", companyname: "Acme" }],
      hasMore: false,
      totalResults: 1,
      offset: 0,
      count: 1,
    }),
    listSavedSearches: vi.fn().mockResolvedValue({
      items: [{ id: "100", title: "Active Customers", recordtype: "customer" }],
      hasMore: false,
      totalResults: 1,
      offset: 0,
      count: 1,
    }),
    runSavedSearch: vi.fn().mockResolvedValue({
      items: [{ id: "1", name: "Result 1" }],
      hasMore: false,
      totalResults: 1,
      offset: 0,
      count: 1,
    }),
    getMetadata: vi.fn().mockResolvedValue({
      properties: {
        companyname: { title: "Company Name", type: "string", nullable: true },
        email: { title: "Email", type: "string", readOnly: false },
      },
    }),
    listRecordTypes: vi.fn().mockResolvedValue({
      items: [
        { name: "customer", href: "/services/rest/record/v1/customer" },
        { name: "invoice", href: "/services/rest/record/v1/invoice" },
      ],
    }),
    ...overrides,
  } as unknown as NetSuiteClient;
}

// --- Record handler ---

describe("handleRecordRequest", () => {
  it("handles get operation", async () => {
    const client = mockClient();
    const result = await handleRecordRequest(client, {
      operation: "get",
      recordType: "customer",
      id: "123",
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("customer #123");
    expect(result.content[0].text).toContain("Acme Corp");
    expect(client.getRecord).toHaveBeenCalledWith("customer", "123", undefined);
  });

  it("returns error when id missing for get", async () => {
    const client = mockClient();
    const result = await handleRecordRequest(client, {
      operation: "get",
      recordType: "customer",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("'id' is required");
  });

  it("handles list operation", async () => {
    const client = mockClient();
    const result = await handleRecordRequest(client, {
      operation: "list",
      recordType: "customer",
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("#1 | Acme");
    expect(result.content[0].text).toContain("#2 | Beta Inc");
  });

  it("handles create operation", async () => {
    const client = mockClient();
    const result = await handleRecordRequest(client, {
      operation: "create",
      recordType: "customer",
      body: { companyname: "New Co" },
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("Created customer");
    expect(client.createRecord).toHaveBeenCalledWith("customer", { companyname: "New Co" });
  });

  it("returns error when body missing for create", async () => {
    const client = mockClient();
    const result = await handleRecordRequest(client, {
      operation: "create",
      recordType: "customer",
    });
    expect(result.isError).toBe(true);
  });

  it("handles update operation", async () => {
    const client = mockClient();
    const result = await handleRecordRequest(client, {
      operation: "update",
      recordType: "customer",
      id: "123",
      body: { companyname: "Updated Co" },
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("Updated customer #123");
  });

  it("handles delete operation", async () => {
    const client = mockClient();
    const result = await handleRecordRequest(client, {
      operation: "delete",
      recordType: "customer",
      id: "123",
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("Deleted customer #123");
  });

  it("handles transform operation", async () => {
    const client = mockClient();
    const result = await handleRecordRequest(client, {
      operation: "transform",
      recordType: "salesOrder",
      id: "100",
      transformTo: "invoice",
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("Transformed salesOrder #100 to invoice");
  });

  it("returns error for unknown operation", async () => {
    const client = mockClient();
    const result = await handleRecordRequest(client, {
      operation: "unknown",
      recordType: "customer",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Unknown operation");
  });
});

// --- Query handler ---

describe("handleQueryRequest", () => {
  it("executes a SuiteQL query", async () => {
    const client = mockClient();
    const result = await handleQueryRequest(client, {
      query: "SELECT id, companyname FROM customer",
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("SuiteQL Results");
    expect(result.content[0].text).toContain("id | companyname");
    expect(result.content[0].text).toContain("1 | Acme");
  });

  it("returns error when query missing", async () => {
    const client = mockClient();
    const result = await handleQueryRequest(client, {});
    expect(result.isError).toBe(true);
  });
});

// --- Search handler ---

describe("handleSearchRequest", () => {
  it("lists saved searches", async () => {
    const client = mockClient();
    const result = await handleSearchRequest(client, { operation: "list" });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("Active Customers");
  });

  it("runs a saved search", async () => {
    const client = mockClient();
    const result = await handleSearchRequest(client, {
      operation: "run",
      id: "100",
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("Saved Search #100 Results");
  });

  it("returns error when id missing for run", async () => {
    const client = mockClient();
    const result = await handleSearchRequest(client, { operation: "run" });
    expect(result.isError).toBe(true);
  });
});

// --- Metadata handler ---

describe("handleMetadataRequest", () => {
  it("gets record type metadata", async () => {
    const client = mockClient();
    const result = await handleMetadataRequest(client, {
      operation: "get",
      recordType: "customer",
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("Metadata for customer");
    expect(result.content[0].text).toContain("companyname");
    expect(result.content[0].text).toContain("Company Name");
  });

  it("lists record types", async () => {
    const client = mockClient();
    const result = await handleMetadataRequest(client, { operation: "list" });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("customer");
    expect(result.content[0].text).toContain("invoice");
  });

  it("returns error when recordType missing for get", async () => {
    const client = mockClient();
    const result = await handleMetadataRequest(client, { operation: "get" });
    expect(result.isError).toBe(true);
  });
});
