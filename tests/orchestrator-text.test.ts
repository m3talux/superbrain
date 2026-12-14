import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(() => {
  sb = sandbox();
});
afterEach(() => sb?.cleanup());

const file = () => path.join(sb.home, "instructions", "for-orchestrators.md");
const charter = () => path.join(sb.home, "instructions", "librarian-charter.md");
const manifest = () => JSON.parse(fs.readFileSync(path.join(sb.home, "installed.json"), "utf8")).entries as Array<{ harness: string; kind: string; path: string }>;
const repoFile = (...parts: string[]) => fs.readFileSync(path.join(__dirname, "..", ...parts), "utf8");

describe("the orchestrator text", () => {
  it("is written filled in at install, with the charter it names, and its path is printed once", async () => {
    const r = await cli(sb, ["install", "--harness", "generic", "--scope", "project"]);
    expect(r.code).toBe(0);
    const text = fs.readFileSync(file(), "utf8");
    expect(text).not.toContain("{{");
    expect(text).toContain(`${path.join(sb.home, "bin", "superbrain")} session open`);
    expect(text).toContain(sb.store);
    expect(text).toContain(charter());
    expect(fs.readFileSync(charter(), "utf8")).not.toContain("{{");
    expect(r.out.split(file()).length - 1).toBe(1);
  });

  it("is a managed file the manifest records", async () => {
    await cli(sb, ["install", "--harness", "generic", "--scope", "project"]);
    expect(manifest()).toContainEqual(expect.objectContaining({ harness: "core", kind: "file", path: file() }));
    expect(manifest()).toContainEqual(expect.objectContaining({ harness: "core", kind: "file", path: charter() }));
  });

  it("is rewritten on a second install, not duplicated", async () => {
    await cli(sb, ["install", "--harness", "generic", "--scope", "project"]);
    const again = await cli(sb, ["install", "--harness", "generic", "--scope", "project"]);
    expect(again.code).toBe(0);
    expect(manifest().filter((e) => e.path === file())).toHaveLength(1);
  });

  it("stays when one harness is removed and goes with a full uninstall", async () => {
    await cli(sb, ["install", "--harness", "generic", "--scope", "project"]);
    await cli(sb, ["uninstall", "--harness", "generic", "--scope", "project"]);
    expect(fs.existsSync(file())).toBe(true);
    const r = await cli(sb, ["uninstall"]);
    expect(r.code).toBe(0);
    expect(fs.existsSync(file())).toBe(false);
    expect(fs.existsSync(charter())).toBe(false);
    expect(fs.existsSync(path.join(sb.home, "instructions"))).toBe(false);
    expect(fs.existsSync(path.join(sb.store, ".machine", "config", "store.json"))).toBe(true);
  });

  it("is listed by a dry run and writes nothing", async () => {
    const r = await cli(sb, ["install", "--harness", "generic", "--scope", "project", "--dry-run"]);
    expect(r.out).toContain(file());
    expect(fs.existsSync(sb.home)).toBe(false);
  });
});

describe("the places that point at the orchestrator text", () => {
  it.each([["README.md"], ["content/README.md"]])("%s says to paste the installed file, not the template", (doc) => {
    const text = repoFile(doc);
    expect(text).toContain("instructions/for-orchestrators.md");
    expect(text).not.toMatch(/\]\(content\/instructions\/for-orchestrators\.md\)/);
    expect(text.replace(/\s+/g, " ")).toMatch(/installed (copy|file|text)|<SuperBrain home>\/instructions/i);
  });
});
