import { describe, expect, it, vi } from "vitest";

import { CapabilitiesProvider } from "../capabilities/discovery.js";
import type { NetSuiteClient } from "../client/netsuite-client.js";

import {
  CAPABILITIES_URI,
  listResourceTemplates,
  listResources,
  readResource,
} from "./resource-handler.js";

function mockClient(overrides: Partial<NetSuiteClient> = {}): NetSuiteClient {
  return {
    listRecordTypes: vi.fn().mockResolvedValue({ items: [{ name: "customer" }] }),
    listSavedSearches: vi.fn().mockResolvedValue({ items: [], hasMore: false, offset: 0, count: 0 }),
    getMetadata: vi.fn().mockResolvedValue({
      properties: {
        companyname: { title: "Company Name", type: "string" },
        id: { title: "Internal ID", type: "integer", readOnly: true },
      },
    }),
    ...overrides,
  } as unknown as NetSuiteClient;
}

function provider(client: NetSuiteClient) {
  return new CapabilitiesProvider(client, "acct");
}

describe("resource listing", () => {
  it("advertises the capabilities resource and fields template", () => {
    expect(listResources()[0].uri).toBe(CAPABILITIES_URI);
    expect(listResourceTemplates()[0].uriTemplate).toBe(
      "netsuite://records/{recordType}/fields",
    );
  });
});

describe("readResource", () => {
  it("serves the capabilities document", async () => {
    const client = mockClient();
    const res = await readResource(CAPABILITIES_URI, provider(client), client, 1000);

    expect(res.contents[0].uri).toBe(CAPABILITIES_URI);
    expect(res.contents[0].mimeType).toBe("text/markdown");
    expect(res.contents[0].text).toContain("NetSuite connection capabilities");
  });

  it("serves fields for a record type via the template", async () => {
    const client = mockClient();
    const res = await readResource(
      "netsuite://records/customer/fields",
      provider(client),
      client,
      1000,
    );

    expect(client.getMetadata).toHaveBeenCalledWith("customer");
    expect(res.contents[0].text).toContain("Fields for `customer`");
    expect(res.contents[0].text).toContain("| companyname | string | yes |");
    expect(res.contents[0].text).toContain("| id | integer | no |");
  });

  it("rejects an unknown URI", async () => {
    const client = mockClient();
    await expect(
      readResource("netsuite://bogus", provider(client), client, 1000),
    ).rejects.toThrow(/Unknown resource URI/);
  });

  it("rejects a nested/empty record-type path", async () => {
    const client = mockClient();
    await expect(
      readResource("netsuite://records/a/b/fields", provider(client), client, 1000),
    ).rejects.toThrow(/Unknown resource URI/);
  });

  it("rejects a percent-encoded path-traversal attempt", async () => {
    const client = mockClient();
    await expect(
      readResource(
        "netsuite://records/..%2F..%2Fadmin/fields",
        provider(client),
        client,
        1000,
      ),
    ).rejects.toThrow(/Unknown resource URI/);
    expect(client.getMetadata).not.toHaveBeenCalled();
  });

  it("rejects malformed percent-encoding without throwing a URIError", async () => {
    const client = mockClient();
    await expect(
      readResource("netsuite://records/%/fields", provider(client), client, 1000),
    ).rejects.toThrow(/Unknown resource URI/);
    expect(client.getMetadata).not.toHaveBeenCalled();
  });
});
