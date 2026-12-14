import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resolvePaths } from "../src/core/paths.js";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(() => {
  sb = sandbox();
});
afterEach(() => sb?.cleanup());

const SETTINGS: Record<string, string[]> = {
  "claude-code": [".claude/settings.json"],
  codex: [".codex/hooks.json"],
  "grok-build": [".grok/hooks.json", ".cursor/hooks.json"],
  antigravity: [".gemini/config/hooks.json"],
};

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

describe.each(Object.keys(SETTINGS))("uninstall with an unreadable settings file: %s", (harness) => {
  it("keeps the scripts, folder, sidecar, manifest, app and shim, then finishes once the file is repaired", async () => {
    const installed = await cli(sb, ["install", "--harness", harness]);
    expect(installed.code).toBe(0);
    const settings = SETTINGS[harness].map((p) => path.join(sb.userHome, p)).find((p) => fs.existsSync(p));
    expect(settings, "the harness wrote its settings file").toBeDefined();
    const good = fs.readFileSync(settings!, "utf8");
    fs.writeFileSync(settings!, "{ not json");
    const scripts = walk(path.join(sb.home, "hooks"));
    expect(scripts.length).toBeGreaterThan(0);

    const first = await cli(sb, ["uninstall"]);
    expect(first.code).toBe(0);
    expect(first.err).toContain("were kept");
    expect(fs.readFileSync(settings!, "utf8")).toBe("{ not json");
    for (const s of scripts) expect(fs.existsSync(s), s).toBe(true);
    expect(fs.existsSync(path.join(sb.home, "installed.json"))).toBe(true);
    expect(fs.existsSync(path.join(sb.home, "app"))).toBe(true);
    expect(fs.existsSync(resolvePaths(sb.env).shim)).toBe(true);
    const kept = first.out.split("\n").filter((l) => l.includes("kept"));
    expect(kept).toHaveLength(1);
    expect(kept[0]).toContain(settings!);
    expect(kept[0]).toContain("uninstall");

    fs.writeFileSync(settings!, good);
    const second = await cli(sb, ["uninstall"]);
    expect(second.code).toBe(0);
    expect(second.out).not.toContain("kept");
    expect(walk(sb.home).filter((f) => !f.startsWith(sb.store + path.sep))).toEqual([]);
    expect(fs.existsSync(path.join(sb.home, "backups"))).toBe(false);
  });
});

describe("uninstall backups folder", () => {
  const setup = async () => {
    const file = path.join(sb.userHome, ".claude", "settings.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '{"theme":"dark"}\n');
    await cli(sb, ["install", "--harness", "claude-code"]);
    const backups = path.join(sb.home, "backups");
    expect(fs.existsSync(backups)).toBe(true);
    const manifest = path.join(sb.home, "installed.json");
    const doc = JSON.parse(fs.readFileSync(manifest, "utf8")) as { entries: { kind: string; path: string }[] };
    doc.entries = doc.entries.filter((e) => !(e.kind === "dir" && e.path === backups));
    fs.writeFileSync(manifest, JSON.stringify(doc));
    return { file, backups };
  };

  it("is gone when the user's own file was given back and nothing else is in it", async () => {
    const { file, backups } = await setup();
    await cli(sb, ["uninstall", "--harness", "claude-code"]);
    expect(fs.readFileSync(file, "utf8")).toBe('{"theme":"dark"}\n');
    expect(fs.existsSync(backups)).toBe(false);
  });

  it("stays when it holds something of the user's", async () => {
    const { backups } = await setup();
    fs.writeFileSync(path.join(backups, "mine.txt"), "x");
    await cli(sb, ["uninstall", "--harness", "claude-code"]);
    expect(fs.existsSync(path.join(backups, "mine.txt"))).toBe(true);
  });
});

describe("uninstall of files several harnesses write into", () => {
  it("gives the user's own project files back byte for byte without calling them edited", async () => {
    const project = path.join(sb.root, "project");
    const own: Record<string, string> = {
      "AGENTS.md": "# mine\n",
      ".codex/hooks.json": '{"hooks":{}}',
      ".claude/settings.json": '{"theme":"dark"}',
      ".agents/hooks.json": "{}",
      ".cursor/hooks.json": "{}",
    };
    for (const [rel, text] of Object.entries(own)) {
      fs.mkdirSync(path.dirname(path.join(project, rel)), { recursive: true });
      fs.writeFileSync(path.join(project, rel), text);
    }
    expect((await cli(sb, ["install", "--all"], { cwd: project })).code).toBe(0);
    expect((await cli(sb, ["install", "--all", "--scope", "project"], { cwd: project })).code).toBe(0);
    expect(fs.readFileSync(path.join(project, "AGENTS.md"), "utf8")).not.toBe(own["AGENTS.md"]);
    const user = await cli(sb, ["uninstall"], { cwd: project });
    const r = await cli(sb, ["uninstall", "--scope", "project"], { cwd: project });
    expect(r.code).toBe(0);
    expect(user.err + r.err).not.toContain("edited since install");
    for (const [rel, text] of Object.entries(own)) expect(fs.readFileSync(path.join(project, rel), "utf8"), rel).toBe(text);
  });
});
