import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const files = [
  path.join("docs", "adapters.md"),
  ...fs.readdirSync(path.join("docs", "harnesses")).map((f) => path.join("docs", "harnesses", f)),
];

describe("harness pages", () => {
  it.each(files)("%s names the harness to uninstall with --harness, never as a bare word", (file) => {
    const bare = fs.readFileSync(file, "utf8").match(/superbrain uninstall\s+(?!-)[A-Za-z][\w-]*/g);
    expect(bare).toBeNull();
  });
});
