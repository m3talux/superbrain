import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { installWith } from "../src/commands/install.js";
import { writeManagedBlock, writeManagedFile, removeRecorded } from "../src/adapters/shared.js";
import { adapters } from "../src/adapters/index.js";
import type { Adapter } from "../src/adapters/types.js";
import { cli, commandContext } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(() => {
  sb = sandbox();
});
afterEach(() => sb?.cleanup());

const installFake = async (selected: Adapter[], opts: { dryRun?: boolean } = {}) => {
  const c = commandContext(sb);
  const code = await installWith(c, selected, { scope: "user", dryRun: opts.dryRun ?? false });
  return { code, out: c.buf.out + c.buf.err };
};

const fake = (id: string, target: string): Adapter => ({
  id: id as Adapter["id"],
  name: id,
  implemented: true,
  detect: () => true,
  plan: (ctx) => ({ files: [{ path: path.join(target, "a.md"), content: "A" }], blocks: [{ path: path.join(target, "AGENTS.md"), text: "B" }], notes: [] }),
  install: (ctx) => {
    writeManagedFile(ctx, id, path.join(target, "a.md"), "A");
    writeManagedBlock(ctx, id, path.join(target, "AGENTS.md"), "B");
  },
  uninstall: (ctx) => removeRecorded(ctx, id),
});

describe("install", () => {
  it("registers exactly the seven adapters", () => {
    expect(adapters.map((a) => a.id)).toEqual(["claude-code", "copilot", "codex", "grok-build", "antigravity", "opencode", "generic"]);
  });

  it("copies the app, writes a working shim, creates the store, calls the adapter", async () => {
    const target = path.join(sb.root, "harness");
    const r = await installFake([fake("fake", target)]);
    expect(r.code).toBe(0);
    expect(fs.existsSync(path.join(sb.home, "app", "superbrain.mjs"))).toBe(true);
    expect(fs.statSync(path.join(sb.home, "bin", "superbrain")).mode & 0o111).not.toBe(0);
    expect(execFileSync(path.join(sb.home, "bin", "superbrain"), ["version"], { env: sb.env, encoding: "utf8" })).toMatch(/^1\.0\.0-alpha\.0/);
    expect(fs.existsSync(path.join(sb.store, ".machine/config/store.json"))).toBe(true);
    expect(fs.readFileSync(path.join(target, "AGENTS.md"), "utf8")).toContain("superbrain:start");
    const manifest = JSON.parse(fs.readFileSync(path.join(sb.home, "installed.json"), "utf8"));
    expect(manifest.entries.some((e: { harness: string }) => e.harness === "fake")).toBe(true);
    expect(manifest.entries.some((e: { harness: string }) => e.harness === "core")).toBe(true);
  });

  it("is idempotent", async () => {
    const target = path.join(sb.root, "harness");
    await installFake([fake("fake", target)]);
    const first = fs.readFileSync(path.join(target, "AGENTS.md"), "utf8");
    const r = await installFake([fake("fake", target)]);
    expect(r.code).toBe(0);
    expect(fs.readFileSync(path.join(target, "AGENTS.md"), "utf8")).toBe(first);
  });

  it("--dry-run lists the plan and writes nothing", async () => {
    const target = path.join(sb.root, "harness");
    const r = await installFake([fake("fake", target)], { dryRun: true });
    expect(r.code).toBe(0);
    expect(r.out).toContain(path.join(target, "a.md"));
    expect(r.out).toContain(path.join(target, "AGENTS.md"));
    expect(fs.existsSync(sb.home)).toBe(false);
    expect(fs.existsSync(target)).toBe(false);
  });

  it("a stub harness reports not implemented and exits 2", async () => {
    const r = await installFake([{ ...fake("later", path.join(sb.root, "later")), implemented: false }]);
    expect(r.code).toBe(2);
    expect(r.out).toContain("later: not implemented yet");
  });

  it.each([[[]], [["--all"]]])("with %j, names the harnesses it detected and installed", async (flags) => {
    const project = path.join(sb.root, "project");
    fs.mkdirSync(path.join(project, ".claude"), { recursive: true });
    fs.mkdirSync(path.join(project, ".opencode"), { recursive: true });
    const r = await cli(sb, ["install", ...flags, "--scope", "project"], { cwd: project });
    expect(r.code).toBe(0);
    expect(r.out).toContain("detected: claude-code, opencode");
    expect(r.out).toContain("claude-code: installed");
    expect(r.out).toContain("opencode: installed");
    expect(r.out).not.toContain("generic");
  });

  it("with no harness detected, says so and names generic as the way in", async () => {
    const project = path.join(sb.root, "empty");
    fs.mkdirSync(project);
    const r = await cli(sb, ["install", "--scope", "project"], { cwd: project });
    expect(r.code).toBe(0);
    expect(r.out).toContain("no supported harness detected");
    expect(r.out).toContain("--harness generic");
  });

  it("rejects an unknown harness and a bad scope", async () => {
    expect((await cli(sb, ["install", "--harness", "nope"])).code).toBe(1);
    expect((await cli(sb, ["install", "--scope", "galaxy"])).code).toBe(1);
  });

  it("--dry-run through the cli touches nothing", async () => {
    const r = await cli(sb, ["install", "--harness", "codex", "--dry-run"]);
    expect(fs.existsSync(sb.home)).toBe(false);
    expect(r.out).toContain("codex");
  });
});

describe("uninstall", () => {
  it("removes one harness and leaves the rest, then everything, but never the store", async () => {
    const t1 = path.join(sb.root, "h1");
    const t2 = path.join(sb.root, "h2");
    await installFake([fake("one", t1), fake("two", t2)]);
    fs.writeFileSync(path.join(sb.store, "decisions", "keep.md"), "mine");

    const r1 = await cli(sb, ["uninstall", "--harness", "one"], { env: {} });
    expect(r1.code).toBe(0);
    expect(fs.existsSync(path.join(t1, "a.md"))).toBe(false);
    expect(fs.existsSync(path.join(t2, "a.md"))).toBe(true);
    expect(fs.existsSync(path.join(sb.home, "app", "superbrain.mjs"))).toBe(true);

    await cli(sb, ["uninstall", "--harness", "two"]);
    const r = await cli(sb, ["uninstall"]);
    expect(r.code).toBe(0);
    expect(fs.existsSync(path.join(sb.home, "app"))).toBe(false);
    expect(fs.existsSync(path.join(sb.home, "bin", "superbrain"))).toBe(false);
    expect(fs.existsSync(path.join(sb.home, "installed.json"))).toBe(false);
    expect(fs.readFileSync(path.join(sb.store, "decisions", "keep.md"), "utf8")).toBe("mine");
  });
});
