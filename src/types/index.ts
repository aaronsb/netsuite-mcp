export interface NetSuiteConfig {
  accountId: string;
  consumerKey: string;
  consumerSecret: string;
  tokenId: string;
  tokenSecret: string;
}

export interface NetSuiteRecord {
  id?: string;
  type: string;
  [key: string]: unknown;
}

export interface SuiteQLResponse {
  items: Record<string, unknown>[];
  hasMore: boolean;
  totalResults?: number;
  offset: number;
  count: number;
}

export interface SavedSearch {
  id: string;
  title: string;
  recordType?: string;
}

export interface SavedSearchResult {
  items: Record<string, unknown>[];
  hasMore: boolean;
  totalResults?: number;
}

export interface RecordMetadata {
  type: string;
  fields: RecordField[];
  sublists?: SublistMetadata[];
}

export interface RecordField {
  id: string;
  label: string;
  type: string;
  isMandatory: boolean;
  isReadOnly: boolean;
}

export interface SublistMetadata {
  id: string;
  label: string;
  fields: RecordField[];
}

export type RecordOperation = "get" | "list" | "create" | "update" | "delete" | "transform";
export type SearchOperation = "list" | "run";
export type MetadataOperation = "get" | "list";

export interface ToolRequest {
  params: {
    name: string;
    arguments?: Record<string, unknown>;
  };
}

export interface ToolResponse {
  [key: string]: unknown;
  content: Array<{
    type: "text";
    text: string;
  }>;
  isError?: boolean;
}
