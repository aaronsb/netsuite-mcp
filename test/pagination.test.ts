import { describe, it, expect } from "vitest";
import { formatPaginationInfo, buildQueryParams } from "../src/utils/pagination.js";

describe("formatPaginationInfo", () => {
  it("formats basic pagination info", () => {
    const result = formatPaginationInfo(0, 10);
    expect(result).toBe("Showing 10 result(s) starting at offset 0");
  });

  it("includes total results when provided", () => {
    const result = formatPaginationInfo(0, 10, 50);
    expect(result).toContain("Total: 50");
  });

  it("includes 'more results' hint when hasMore is true", () => {
    const result = formatPaginationInfo(0, 10, 50, true);
    expect(result).toContain("More results available at offset 10");
  });

  it("does not include 'more results' hint when hasMore is false", () => {
    const result = formatPaginationInfo(0, 10, 10, false);
    expect(result).not.toContain("More results available");
  });
});

describe("buildQueryParams", () => {
  it("returns empty string with no params", () => {
    expect(buildQueryParams()).toBe("");
  });

  it("adds limit param", () => {
    expect(buildQueryParams(50)).toBe("?limit=50");
  });

  it("adds limit and offset params", () => {
    const result = buildQueryParams(50, 100);
    expect(result).toContain("limit=50");
    expect(result).toContain("offset=100");
  });

  it("caps limit at 1000", () => {
    expect(buildQueryParams(5000)).toBe("?limit=1000");
  });

  it("skips offset when 0", () => {
    expect(buildQueryParams(50, 0)).toBe("?limit=50");
  });
});
