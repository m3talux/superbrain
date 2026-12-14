import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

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
