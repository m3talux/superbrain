import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildCatalogue, writeCatalogue } from "../src/core/catalogue.js";
import { resolvePaths } from "../src/core/paths.js";
import { NOTE, sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
afterEach(() => sb?.cleanup());

describe("catalogue", () => {
  it("lists one line per note, sorted by path, with id, path, title, summary, kind, area, status, updated", () => {
    sb = sandbox();
    const p = resolvePaths(sb.env);
    fs.mkdirSync(path.join(p.store, "decisions"), { recursive: true });
    fs.mkdirSync(path.join(p.store, "lessons"), { recursive: true });
    fs.writeFileSync(path.join(p.store, "lessons", "z-rule.md"), NOTE({ kind: "lesson", summary: "Rule  with\ttabs" }, "# The rule\n").replace("---\n", "---\nid: m-2\n"));
    fs.writeFileSync(path.join(p.store, "decisions", "a-choice.md"), NOTE({}, "No heading here\n").replace("---\n", "---\nid: m-1\n"));
    fs.writeFileSync(path.join(p.store, "decisions", "README.md"), "# not a note\n");
    const lines = buildCatalogue(p.store).trimEnd().split("\n");
    expect(lines[0].startsWith("#")).toBe(true);
    const rows = lines.slice(1);
    expect(rows).toEqual([
      "m-1 decisions/a-choice.md a-choice | We chose X over Y for speed | decision | work | active | 2026-12-01",
      "m-2 lessons/z-rule.md The rule | Rule with tabs | lesson | work | active | 2026-12-01",
    ]);
  });

  it("writes the catalogue atomically and identically on a second run", () => {
    sb = sandbox();
    const p = resolvePaths(sb.env);
    fs.mkdirSync(path.join(p.store, "decisions"), { recursive: true });
    fs.writeFileSync(path.join(p.store, "decisions", "a.md"), NOTE());
    writeCatalogue(p);
    const first = fs.readFileSync(p.catalogue, "utf8");
    writeCatalogue(p);
    expect(fs.readFileSync(p.catalogue, "utf8")).toBe(first);
    expect(first).toContain("- decisions/a.md");
  });
});
