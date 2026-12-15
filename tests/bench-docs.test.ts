import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { WRAPPERS } from "../bench/wrappers.js";

const docs = fs.readFileSync(path.join(__dirname, "..", "docs", "benchmarks.md"), "utf8");

describe("docs/benchmarks.md", () => {
  it("prints every wrapper exactly as the wrappers file has it", () => {
    for (const [name, text] of Object.entries(WRAPPERS)) {
      if (typeof text === "string") expect(docs, name).toContain(`\`\`\`\n${text}\n\`\`\``);
    }
    for (const tool of WRAPPERS.tools) expect(docs).toContain(`- \`${tool.name}\`: ${tool.description}`);
  });

  it("names the Node version the project requires and the judge's retirement date", () => {
    expect(docs).toContain("Node 22.12 or later");
    expect(docs).toContain("14 January 2027");
    expect(docs).toContain("gpt-4o-2024-08-06");
  });

  it("has no em dash and no result figures yet", () => {
    expect(docs).not.toContain(String.fromCharCode(0x2014));
    expect(docs).not.toMatch(/\d+(\.\d+)?% \(\d+\/\d+\)/);
  });
});
