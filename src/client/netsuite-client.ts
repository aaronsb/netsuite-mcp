import type { NetSuiteConfig, SuiteQLResponse } from "../types/index.js";
import { generateAuthHeader } from "../utils/oauth.js";

export class NetSuiteClient {
  private config: NetSuiteConfig;
  private baseUrl: string;

  constructor(config: NetSuiteConfig) {
    this.config = config;
    // NetSuite REST API base URL format
    const accountSlug = config.accountId.toLowerCase().replace(/_/g, "-");
    this.baseUrl = `https://${accountSlug}.suitetalk.api.netsuite.com`;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    extraHeaders?: Record<string, string>,
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const authHeader = generateAuthHeader(method, url, this.config);

    const headers: Record<string, string> = {
      Authorization: authHeader,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...extraHeaders,
    };

    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      let errorMessage: string;
      try {
        const parsed = JSON.parse(errorBody);
        errorMessage =
          parsed["o:errorDetails"]?.[0]?.detail ||
          parsed.title ||
          parsed.message ||
          errorBody;
      } catch {
        errorMessage = errorBody;
      }

      throw new NetSuiteError(
        `${method} ${path} failed (${response.status}): ${errorMessage}`,
        response.status,
      );
    }

    // Handle 204 No Content (e.g., delete)
    if (response.status === 204) {
      return {} as T;
    }

    return response.json() as Promise<T>;
  }

  // --- Record operations ---

  async getRecord(
    recordType: string,
    id: string,
    expand?: string[],
  ): Promise<Record<string, unknown>> {
    let path = `/services/rest/record/v1/${recordType}/${id}`;
    if (expand?.length) {
      path += `?expandSubResources=${expand.join(",")}`;
    }
    return this.request<Record<string, unknown>>("GET", path);
  }

  async listRecords(
    recordType: string,
    query?: string,
    limit = 100,
    offset = 0,
  ): Promise<{ items: Record<string, unknown>[]; hasMore: boolean; totalResults: number; offset: number; count: number }> {
    const params = new URLSearchParams();
    params.set("limit", String(Math.min(limit, 1000)));
    if (offset > 0) params.set("offset", String(offset));
    if (query) params.set("q", query);

    const path = `/services/rest/record/v1/${recordType}?${params.toString()}`;
    const response = await this.request<{
      items?: Record<string, unknown>[];
      hasMore?: boolean;
      totalResults?: number;
      offset?: number;
      count?: number;
    }>("GET", path);

    return {
      items: response.items || [],
      hasMore: response.hasMore || false,
      totalResults: response.totalResults || 0,
      offset: response.offset || offset,
      count: response.count || (response.items?.length ?? 0),
    };
  }

  async createRecord(
    recordType: string,
    body: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const path = `/services/rest/record/v1/${recordType}`;
    // NetSuite returns 204 with Location header on create
    const url = `${this.baseUrl}${path}`;
    const authHeader = generateAuthHeader("POST", url, this.config);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      let errorMessage: string;
      try {
        const parsed = JSON.parse(errorBody);
        errorMessage =
          parsed["o:errorDetails"]?.[0]?.detail ||
          parsed.title ||
          parsed.message ||
          errorBody;
      } catch {
        errorMessage = errorBody;
      }
      throw new NetSuiteError(
        `POST ${path} failed (${response.status}): ${errorMessage}`,
        response.status,
      );
    }

    // Extract the new record ID from the Location header
    const location = response.headers.get("Location");
    if (location) {
      const idMatch = location.match(/\/(\d+)$/);
      if (idMatch) {
        return { id: idMatch[1], _location: location };
      }
    }

    // Some record types return body
    if (response.status !== 204) {
      return response.json();
    }

    return { _location: location || "created" };
  }

  async updateRecord(
    recordType: string,
    id: string,
    body: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const path = `/services/rest/record/v1/${recordType}/${id}`;
    return this.request<Record<string, unknown>>("PATCH", path, body);
  }

  async deleteRecord(
    recordType: string,
    id: string,
  ): Promise<void> {
    const path = `/services/rest/record/v1/${recordType}/${id}`;
    await this.request<void>("DELETE", path);
  }

  async transformRecord(
    recordType: string,
    id: string,
    transformTo: string,
    body?: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const path = `/services/rest/record/v1/${recordType}/${id}/!transform/${transformTo}`;
    return this.request<Record<string, unknown>>("POST", path, body || {});
  }

  // --- SuiteQL ---

  async runSuiteQL(
    query: string,
    limit = 100,
    offset = 0,
  ): Promise<SuiteQLResponse> {
    const params = new URLSearchParams();
    params.set("limit", String(Math.min(limit, 1000)));
    if (offset > 0) params.set("offset", String(offset));

    const path = `/services/rest/query/v1/suiteql?${params.toString()}`;
    const response = await this.request<{
      items?: Record<string, unknown>[];
      hasMore?: boolean;
      totalResults?: number;
      offset?: number;
      count?: number;
    }>("POST", path, { q: query }, { Prefer: "transient" });

    return {
      items: response.items || [],
      hasMore: response.hasMore || false,
      totalResults: response.totalResults,
      offset: response.offset || offset,
      count: response.count || (response.items?.length ?? 0),
    };
  }

  // --- Metadata ---

  async getMetadata(
    recordType: string,
  ): Promise<Record<string, unknown>> {
    const path = `/services/rest/record/v1/metadata-catalog/${recordType}`;
    return this.request<Record<string, unknown>>("GET", path, undefined, {
      Accept: "application/schema+json",
    });
  }

  async listRecordTypes(): Promise<Record<string, unknown>> {
    const path = `/services/rest/record/v1/metadata-catalog/`;
    return this.request<Record<string, unknown>>("GET", path, undefined, {
      Accept: "application/schema+json",
    });
  }

  // --- Saved Searches (via SuiteQL) ---

  async listSavedSearches(
    recordType?: string,
    limit = 100,
    offset = 0,
  ): Promise<SuiteQLResponse> {
    let query = `SELECT id, title, recordtype FROM savedsearch WHERE isPublic = 'T'`;
    if (recordType) {
      // recordType is interpolated into the query text, so it must be a
      // strict identifier — never free-form SuiteQL. See assertIdentifier.
      assertIdentifier(recordType, "recordType");
      query += ` AND recordtype = '${recordType}'`;
    }
    query += ` ORDER BY title`;
    return this.runSuiteQL(query, limit, offset);
  }

  async runSavedSearch(
    id: string,
    limit = 100,
    offset = 0,
  ): Promise<SuiteQLResponse> {
    // id is interpolated into the BUILTIN.RESULT_SET() call, so it must be a
    // strict identifier (numeric internal ID or scriptid), never free-form SuiteQL.
    assertIdentifier(id, "id");
    // Saved searches are accessed via SuiteQL BUILTIN function
    const query = `SELECT * FROM (BUILTIN.RESULT_SET('${id}'))`;
    return this.runSuiteQL(query, limit, offset);
  }
}

/**
 * Guards values that are interpolated into SuiteQL query text (saved-search
 * record types and IDs). These are identifiers, not query fragments, so we
 * reject anything outside a conservative allowlist to prevent SuiteQL
 * injection. NetSuite internal IDs are numeric and scriptids are of the form
 * `customsearch_my_search`, so `[A-Za-z0-9_]` covers legitimate values.
 */
function assertIdentifier(value: string, field: string): void {
  if (!/^[A-Za-z0-9_]+$/.test(value)) {
    throw new NetSuiteError(
      `Invalid ${field}: "${value}". Only letters, digits, and underscores are allowed.`,
      400,
    );
  }
}

export class NetSuiteError extends Error {
  public statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "NetSuiteError";
    this.statusCode = statusCode;
  }
}
