import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { adapters } from "../src/adapters/index.js";
import { commands } from "../src/commands/index.js";

const read = (name: string) => fs.readFileSync(path.join(__dirname, "..", name), "utf8");

describe("CONTRIBUTING.md", () => {
  it("keeps the bug-reporting section and the contributor licence clause", () => {
    const text = read("CONTRIBUTING.md");
    expect(text).toContain("## Reporting bugs / requesting features");
    expect(text).toContain("Use the GitHub issue templates. For bugs, include your OS, Node version, and the\nexact steps and observed vs. expected behavior.");
    expect(text).toContain("## License");
    expect(text).toContain("By contributing, you agree that your contributions are licensed under the\nproject's [MIT License](LICENSE).");
  });
});

describe("the CI workflow", () => {
  const ci = read(".github/workflows/ci.yml");

  it("runs for pushes and pull requests on main and v1", () => {
    expect(ci).toMatch(/push:\n\s+branches: \[main, v1\]/);
    expect(ci).toMatch(/pull_request:\n\s+branches: \[main, v1\]/);
  });

  it("keeps the first job's name, which branch protection requires", () => {
    expect(ci).toContain("name: typecheck • build • test");
  });
});

describe("CHANGELOG.md", () => {
  const entry = read("CHANGELOG.md").split(/^### /m).find((s) => s.startsWith("1.0.0-alpha.0"))!;

  it("names every command of the first 1.0 entry", () => {
    for (const c of commands) expect(entry, c.name).toContain(`\`${c.name}\``);
  });

  it("names all seven adapters", () => {
    expect(adapters).toHaveLength(7);
    for (const a of adapters) expect(entry, a.id).toContain(`\`${a.id}\``);
  });
});
