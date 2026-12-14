import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildCatalogue } from "../src/core/catalogue.js";
import { resolvePaths } from "../src/core/paths.js";
import { parseCatalogue } from "../src/session/recall.js";
import { NOTE, sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
afterEach(() => sb?.cleanup());

describe("catalogue cues", () => {
  it("carries a note's cues between its summary and its kind, and reads them back", () => {
    sb = sandbox();
    const p = resolvePaths(sb.env);
    fs.mkdirSync(path.join(p.store, "decisions"), { recursive: true });
    const text = NOTE({ summary: "Uploads retry with backoff", cues: "[flaky network, how long to wait]" }, "# Retry uploads\n");
    fs.writeFileSync(path.join(p.store, "decisions", "retry.md"), text.replace("---\n", "---\nid: m-1\n"));
    const line = buildCatalogue(p.store).split("\n")[1];
    expect(line).toMatch(/^m-1 decisions\/retry\.md Retry uploads \| Uploads retry with backoff \| cues: flaky network; how long to wait \| decision \| work \| active \| 2026-12-01$/);
    const [row] = parseCatalogue(buildCatalogue(p.store));
    expect(row.summary).toBe("Uploads retry with backoff");
    expect(row.cues).toEqual(["flaky network", "how long to wait"]);
    expect(row.kind).toBe("decision");
  });

  it("leaves the cues segment out when a note has none", () => {
    sb = sandbox();
    const p = resolvePaths(sb.env);
    fs.mkdirSync(path.join(p.store, "decisions"), { recursive: true });
    fs.writeFileSync(path.join(p.store, "decisions", "a.md"), NOTE({}, "# A\n"));
    expect(buildCatalogue(p.store)).not.toContain("cues:");
    expect(parseCatalogue(buildCatalogue(p.store))[0].cues).toEqual([]);
  });
});
