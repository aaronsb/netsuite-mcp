import { describe, it, expect } from "vitest";
import { generateAuthHeader } from "../src/utils/oauth.js";
import type { NetSuiteConfig } from "../src/types/index.js";

const testConfig: NetSuiteConfig = {
  accountId: "12345_SB1",
  consumerKey: "test-consumer-key",
  consumerSecret: "test-consumer-secret",
  tokenId: "test-token-id",
  tokenSecret: "test-token-secret",
};

describe("generateAuthHeader", () => {
  it("returns a valid OAuth header string", () => {
    const header = generateAuthHeader(
      "GET",
      "https://12345-sb1.suitetalk.api.netsuite.com/services/rest/record/v1/customer/123",
      testConfig,
    );

    expect(header).toMatch(/^OAuth /);
    expect(header).toContain('realm="12345_SB1"');
    expect(header).toContain(`oauth_consumer_key="${testConfig.consumerKey}"`);
    expect(header).toContain(`oauth_token="${testConfig.tokenId}"`);
    expect(header).toContain('oauth_signature_method="HMAC-SHA256"');
    expect(header).toContain('oauth_version="1.0"');
    expect(header).toContain("oauth_nonce=");
    expect(header).toContain("oauth_timestamp=");
    expect(header).toContain("oauth_signature=");
  });

  it("produces different nonces on each call", () => {
    const url = "https://12345-sb1.suitetalk.api.netsuite.com/services/rest/record/v1/customer";
    const header1 = generateAuthHeader("GET", url, testConfig);
    const header2 = generateAuthHeader("GET", url, testConfig);

    const nonce1 = header1.match(/oauth_nonce="([^"]+)"/)?.[1];
    const nonce2 = header2.match(/oauth_nonce="([^"]+)"/)?.[1];

    expect(nonce1).toBeTruthy();
    expect(nonce2).toBeTruthy();
    expect(nonce1).not.toEqual(nonce2);
  });

  it("handles URLs with query parameters", () => {
    const header = generateAuthHeader(
      "GET",
      "https://12345-sb1.suitetalk.api.netsuite.com/services/rest/record/v1/customer?limit=10&offset=0",
      testConfig,
    );

    expect(header).toMatch(/^OAuth /);
    expect(header).toContain("oauth_signature=");
  });

  it("normalizes account ID with hyphens to underscores for realm", () => {
    const configWithHyphen: NetSuiteConfig = {
      ...testConfig,
      accountId: "12345-sb1",
    };

    const header = generateAuthHeader(
      "GET",
      "https://12345-sb1.suitetalk.api.netsuite.com/services/rest/record/v1/customer/1",
      configWithHyphen,
    );

    expect(header).toContain('realm="12345_SB1"');
  });
});
