import { describe, it, expect } from "vitest";
import { toolSchemas } from "../src/schemas/tool-schemas.js";

describe("toolSchemas", () => {
  it("defines all expected tools", () => {
    const toolNames = Object.keys(toolSchemas);
    expect(toolNames).toContain("manage_netsuite_record");
    expect(toolNames).toContain("run_suiteql");
    expect(toolNames).toContain("manage_saved_search");
    expect(toolNames).toContain("get_record_metadata");
    expect(toolNames).toHaveLength(4);
  });

  it("each tool has description and inputSchema", () => {
    for (const [name, schema] of Object.entries(toolSchemas)) {
      expect(schema.description, `${name} missing description`).toBeTruthy();
      expect(schema.inputSchema, `${name} missing inputSchema`).toBeTruthy();
      expect(schema.inputSchema.type).toBe("object");
      expect(schema.inputSchema.required).toBeDefined();
      expect(Array.isArray(schema.inputSchema.required)).toBe(true);
    }
  });

  it("manage_netsuite_record requires operation and recordType", () => {
    const schema = toolSchemas.manage_netsuite_record;
    expect(schema.inputSchema.required).toContain("operation");
    expect(schema.inputSchema.required).toContain("recordType");
  });

  it("run_suiteql requires query", () => {
    const schema = toolSchemas.run_suiteql;
    expect(schema.inputSchema.required).toContain("query");
  });

  it("manage_saved_search requires operation", () => {
    const schema = toolSchemas.manage_saved_search;
    expect(schema.inputSchema.required).toContain("operation");
  });

  it("get_record_metadata requires operation", () => {
    const schema = toolSchemas.get_record_metadata;
    expect(schema.inputSchema.required).toContain("operation");
  });
});
