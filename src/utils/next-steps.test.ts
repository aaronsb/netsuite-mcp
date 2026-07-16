import { describe, expect, it } from "vitest";

import { formatSteps, withSteps } from "./next-steps.js";

describe("formatSteps", () => {
  it("returns empty string for no steps", () => {
    expect(formatSteps([])).toBe("");
  });

  it("renders tool, description, and example JSON", () => {
    const out = formatSteps([
      {
        tool: "manage_saved_search",
        description: "Run a saved search by ID",
        example: { operation: "run", id: "100" },
      },
    ]);
    expect(out).toContain("**Next steps:**");
    expect(out).toContain("Run a saved search by ID");
    expect(out).toContain("`manage_saved_search`");
    expect(out).toContain('{"operation":"run","id":"100"}');
  });
});

describe("withSteps", () => {
  it("leaves the body unchanged when there are no steps", () => {
    expect(withSteps("body", [])).toBe("body");
  });

  it("appends a steps block to the body", () => {
    const out = withSteps("body", [{ description: "do a thing" }]);
    expect(out.startsWith("body\n")).toBe(true);
    expect(out).toContain("do a thing");
  });
});
