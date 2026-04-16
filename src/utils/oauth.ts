import crypto from "node:crypto";

import type { NetSuiteConfig } from "../types/index.js";

interface OAuthParams {
  oauth_consumer_key: string;
  oauth_token: string;
  oauth_nonce: string;
  oauth_timestamp: string;
  oauth_signature_method: string;
  oauth_version: string;
}

function percentEncode(str: string): string {
  return encodeURIComponent(str)
    .replace(/!/g, "%21")
    .replace(/\*/g, "%2A")
    .replace(/'/g, "%27")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
}

function generateNonce(): string {
  return crypto.randomBytes(16).toString("hex");
}

function generateTimestamp(): string {
  return Math.floor(Date.now() / 1000).toString();
}

function buildBaseString(
  method: string,
  url: string,
  params: Record<string, string>,
): string {
  const sortedKeys = Object.keys(params).sort();
  const paramString = sortedKeys
    .map((key) => `${percentEncode(key)}=${percentEncode(params[key])}`)
    .join("&");

  return [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(paramString),
  ].join("&");
}

function sign(
  baseString: string,
  consumerSecret: string,
  tokenSecret: string,
): string {
  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;
  const hmac = crypto.createHmac("sha256", signingKey);
  hmac.update(baseString);
  return hmac.digest("base64");
}

export function generateAuthHeader(
  method: string,
  url: string,
  config: NetSuiteConfig,
): string {
  const oauthParams: OAuthParams = {
    oauth_consumer_key: config.consumerKey,
    oauth_token: config.tokenId,
    oauth_nonce: generateNonce(),
    oauth_timestamp: generateTimestamp(),
    oauth_signature_method: "HMAC-SHA256",
    oauth_version: "1.0",
  };

  // Strip query string from URL for base string
  const urlObj = new URL(url);
  const baseUrl = `${urlObj.origin}${urlObj.pathname}`;

  // Merge OAuth params with any query params for signing
  const allParams: Record<string, string> = { ...oauthParams };
  urlObj.searchParams.forEach((value, key) => {
    allParams[key] = value;
  });

  const baseString = buildBaseString(method, baseUrl, allParams);
  const signature = sign(baseString, config.consumerSecret, config.tokenSecret);

  const realm = config.accountId.replace(/-/g, "_").toUpperCase();

  const headerParams = [
    `realm="${percentEncode(realm)}"`,
    `oauth_consumer_key="${percentEncode(oauthParams.oauth_consumer_key)}"`,
    `oauth_token="${percentEncode(oauthParams.oauth_token)}"`,
    `oauth_nonce="${percentEncode(oauthParams.oauth_nonce)}"`,
    `oauth_timestamp="${percentEncode(oauthParams.oauth_timestamp)}"`,
    `oauth_signature_method="${percentEncode(oauthParams.oauth_signature_method)}"`,
    `oauth_version="${percentEncode(oauthParams.oauth_version)}"`,
    `oauth_signature="${percentEncode(signature)}"`,
  ];

  return `OAuth ${headerParams.join(", ")}`;
}
