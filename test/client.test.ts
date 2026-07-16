import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NetSuiteClient, NetSuiteError } from "../src/client/netsuite-client.js";
import type { NetSuiteConfig } from "../src/types/index.js";

const config: NetSuiteConfig = {
  accountId: "12345_SB1",
  consumerKey: "ck",
  consumerSecret: "cs",
  tokenId: "tk",
  tokenSecret: "ts",
};

/** Build a minimal Response-like object for the fetch mock. */
function mockResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  const text =
    typeof body === "string" ? body : body == null ? "" : JSON.stringify(body);
  const headerMap = new Map(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]),
  );
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k: string) => headerMap.get(k.toLowerCase()) ?? null },
    text: async () => text,
    json: async () => (typeof body === "string" ? JSON.parse(body) : body),
  } as unknown as Response;
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Extract the URL and init from the most recent fetch call. */
function lastCall(): { url: string; init: RequestInit } {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return { url: String(url), init: init as RequestInit };
}

describe("NetSuiteClient URL construction", () => {
  it("derives the SuiteTalk base URL from the account ID", async () => {
    fetchMock.mockResolvedValue(mockResponse(200, { id: "1" }));
    await new NetSuiteClient(config).getRecord("customer", "1");

    expect(lastCall().url).toBe(
      "https://12345-sb1.suitetalk.api.netsuite.com/services/rest/record/v1/customer/1",
    );
  });

  it("appends expandSubResources when expand is provided", async () => {
    fetchMock.mockResolvedValue(mockResponse(200, { id: "1" }));
    await new NetSuiteClient(config).getRecord("salesOrder", "9", ["item", "addressbook"]);

    expect(lastCall().url).toContain("?expandSubResources=item,addressbook");
  });

  it("caps the list limit at 1000 and includes the query filter", async () => {
    fetchMock.mockResolvedValue(mockResponse(200, { items: [], hasMore: false }));
    await new NetSuiteClient(config).listRecords("customer", 'email IS "a@b.com"', 5000, 20);

    const { url } = lastCall();
    expect(url).toContain("limit=1000");
    expect(url).toContain("offset=20");
    expect(url).toContain("q=email+IS");
  });

  it("attaches an OAuth Authorization header to every request", async () => {
    fetchMock.mockResolvedValue(mockResponse(200, { id: "1" }));
    await new NetSuiteClient(config).getRecord("customer", "1");

    const auth = (lastCall().init.headers as Record<string, string>).Authorization;
    expect(auth).toMatch(/^OAuth /);
    expect(auth).toContain("oauth_signature=");
  });
});

describe("NetSuiteClient response handling", () => {
  it("returns an empty object for 204 No Content", async () => {
    fetchMock.mockResolvedValue(mockResponse(204, ""));
    const result = await new NetSuiteClient(config).updateRecord("customer", "1", {
      companyname: "X",
    });
    expect(result).toEqual({});
  });

  it("extracts the new record ID from the Location header on create", async () => {
    fetchMock.mockResolvedValue(
      mockResponse(204, "", {
        Location:
          "https://12345-sb1.suitetalk.api.netsuite.com/services/rest/record/v1/customer/456",
      }),
    );
    const result = await new NetSuiteClient(config).createRecord("customer", {
      companyname: "New Co",
    });
    expect(result.id).toBe("456");
  });

  it("sends SuiteQL with the Prefer: transient header", async () => {
    fetchMock.mockResolvedValue(mockResponse(200, { items: [{ id: "1" }], hasMore: false }));
    await new NetSuiteClient(config).runSuiteQL("SELECT id FROM customer");

    const { url, init } = lastCall();
    expect(url).toContain("/services/rest/query/v1/suiteql");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Prefer).toBe("transient");
    expect(JSON.parse(init.body as string)).toEqual({ q: "SELECT id FROM customer" });
  });
});

describe("NetSuiteClient error handling", () => {
  it("throws NetSuiteError with the parsed o:errorDetails detail", async () => {
    fetchMock.mockResolvedValue(
      mockResponse(400, {
        "o:errorDetails": [{ detail: "Invalid field: foo" }],
      }),
    );

    await expect(
      new NetSuiteClient(config).getRecord("customer", "1"),
    ).rejects.toMatchObject({
      name: "NetSuiteError",
      statusCode: 400,
    });
    await expect(
      new NetSuiteClient(config).getRecord("customer", "1"),
    ).rejects.toThrow(/Invalid field: foo/);
  });

  it("falls back to the raw body when the error is not JSON", async () => {
    fetchMock.mockResolvedValue(mockResponse(500, "upstream exploded"));
    await expect(
      new NetSuiteClient(config).getRecord("customer", "1"),
    ).rejects.toThrow(/upstream exploded/);
  });
});

describe("NetSuiteClient SuiteQL injection guards", () => {
  it("rejects a non-identifier recordType in listSavedSearches", async () => {
    await expect(
      new NetSuiteClient(config).listSavedSearches("customer' OR '1'='1"),
    ).rejects.toThrow(NetSuiteError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a non-identifier id in runSavedSearch", async () => {
    await expect(
      new NetSuiteClient(config).runSavedSearch("1'); DROP TABLE"),
    ).rejects.toThrow(NetSuiteError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("allows a valid scriptid and runs the query", async () => {
    fetchMock.mockResolvedValue(mockResponse(200, { items: [], hasMore: false }));
    await new NetSuiteClient(config).runSavedSearch("customsearch_my_search");

    expect(JSON.parse(lastCall().init.body as string).q).toContain(
      "BUILTIN.RESULT_SET('customsearch_my_search')",
    );
  });
});
