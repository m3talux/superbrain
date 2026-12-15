import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cli } from "./cli-helpers.js";
import { NOTE, registerTopic, sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(() => {
  sb = sandbox();
});
afterEach(() => sb?.cleanup());

describe("a fresh store", () => {
  it("has a built catalogue, so doctor has nothing to repair", async () => {
    await cli(sb, ["init"]);
    expect(fs.existsSync(path.join(sb.store, ".machine/index.md"))).toBe(true);
    const r = await cli(sb, ["doctor"]);
    expect(r.out).toContain("catalogue: up to date");
    expect(r.out).not.toContain("missing or out of date");
  });

  it("still warns when a note was added without rebuilding the catalogue", async () => {
    await cli(sb, ["init"]);
    registerTopic(sb, "work", "tooling");
    fs.writeFileSync(path.join(sb.store, "decisions/a.md"), NOTE());
    const r = await cli(sb, ["doctor"]);
    expect(r.out).toContain("catalogue: missing or out of date");
  });
});
