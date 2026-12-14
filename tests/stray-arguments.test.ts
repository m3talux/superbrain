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

const claudeDir = () => path.join(sb.userHome, ".claude");
const tree = (dir: string): string[] =>
  fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? tree(path.join(dir, e.name)) : [path.join(dir, e.name)])) : [];

describe("uninstall with a stray argument", () => {
  it("names --harness and removes nothing", async () => {
    await cli(sb, ["install", "--harness", "claude-code"]);
    await cli(sb, ["install", "--harness", "opencode"]);
    const before = [...tree(sb.userHome), ...tree(sb.home)].sort();
    expect(before.length).toBeGreaterThan(10);

    const r = await cli(sb, ["uninstall", "opencode"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain('unexpected argument "opencode"');
    expect(r.err).toContain("--harness opencode");
    expect(r.out).toBe("");
    expect([...tree(sb.userHome), ...tree(sb.home)].sort()).toEqual(before);
    expect(fs.existsSync(claudeDir())).toBe(true);
  });

  it("still takes --harness", async () => {
    await cli(sb, ["install", "--harness", "claude-code"]);
    await cli(sb, ["install", "--harness", "opencode"]);
    const r = await cli(sb, ["uninstall", "--harness", "opencode"]);
    expect(r.code).toBe(0);
    expect(fs.existsSync(path.join(claudeDir(), "settings.json"))).toBe(true);
  });
});

describe("install with a stray argument", () => {
  it("names --harness and writes nothing", async () => {
    const r = await cli(sb, ["install", "claude-code"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain('unexpected argument "claude-code"');
    expect(r.err).toContain("--harness claude-code");
    expect(fs.existsSync(sb.home)).toBe(false);
    expect(fs.existsSync(claudeDir())).toBe(false);
  });
});

describe("install --all", () => {
  it("cannot be combined with --harness", async () => {
    const r = await cli(sb, ["install", "--all", "--harness", "codex"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("--all");
    expect(r.err).toContain("--harness");
    expect(fs.existsSync(sb.home)).toBe(false);
  });
});
