export function formatPaginationInfo(
  offset: number,
  count: number,
  totalResults?: number,
  hasMore?: boolean,
): string {
  const parts: string[] = [];
  parts.push(`Showing ${count} result(s) starting at offset ${offset}`);

  if (totalResults !== undefined) {
    parts.push(`Total: ${totalResults}`);
  }

  if (hasMore) {
    parts.push(`More results available at offset ${offset + count}`);
  }

  return parts.join(" | ");
}

export function buildQueryParams(limit?: number, offset?: number): string {
  const params = new URLSearchParams();
  if (limit !== undefined) {
    params.set("limit", String(Math.min(limit, 1000)));
  }
  if (offset !== undefined && offset > 0) {
    params.set("offset", String(offset));
  }
  const str = params.toString();
  return str ? `?${str}` : "";
}
