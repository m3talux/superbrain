import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sandbox, type Sandbox } from "./helpers.js";

const BUNDLE = path.join(__dirname, "..", "dist", "superbrain.mjs");
const HARNESSES = ["claude-code", "copilot", "opencode", "codex", "generic"];

let sb: Sandbox;
beforeEach(() => {
  sb = sandbox();
});
afterEach(() => sb?.cleanup());

interface Exit {
  code: number | null;
  stderr: string;
}

function superbrain(args: string[], env: NodeJS.ProcessEnv = sb.env): Promise<Exit> {
  return new Promise((resolve) => {
    const child = spawn("node", [BUNDLE, ...args], { env, cwd: sb.root, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (code) => resolve({ code, stderr }));
  });
}

function files(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

// WHY: a kept-original id is the hash of the absolute path it stands for, so it differs between two homes.
const recorded = (box: Sandbox): string[] =>
  (JSON.parse(fs.readFileSync(path.join(box.home, "installed.json"), "utf8")).entries as Array<{ harness: string; kind: string; path: string }>)
    .map((e) => `${e.harness} ${e.kind} ${e.path.replaceAll(box.root, "").replace(/\/backups\/[0-9a-f]{24}\./, "/backups/<path-hash>.")}`)
    .sort();

describe("install and uninstall run in parallel", () => {
  it("five installs at once leave the same manifest as five in turn, and every one succeeds", async () => {
    const inTurn = sandbox();
    try {
      for (const h of HARNESSES) expect((await superbrain(["install", "--harness", h], inTurn.env)).code).toBe(0);

      const results = await Promise.all(HARNESSES.map((h) => superbrain(["install", "--harness", h])));
      expect(results.map((r) => r.stderr)).toEqual(HARNESSES.map(() => ""));
      expect(results.map((r) => r.code)).toEqual(HARNESSES.map(() => 0));
      expect(recorded(sb)).toEqual(recorded(inTurn));
      expect(fs.existsSync(path.join(sb.home, "app", "content", "librarian", "charter.md"))).toBe(true);
      expect(fs.existsSync(path.join(sb.home, "install.lock"))).toBe(false);
    } finally {
      inTurn.cleanup();
    }
  }, 120_000);

  it("five uninstalls at once, then the last, leave nothing the installer wrote", async () => {
    const before = files(sb.userHome);
    for (const h of HARNESSES) expect((await superbrain(["install", "--harness", h])).code).toBe(0);
    const results = await Promise.all(HARNESSES.map((h) => superbrain(["uninstall", "--harness", h])));
    expect(results.map((r) => r.code)).toEqual(HARNESSES.map(() => 0));
    expect((await superbrain(["uninstall"])).code).toBe(0);
    expect(files(sb.userHome)).toEqual(before);
    expect(files(sb.home).filter((f) => !f.startsWith(sb.store))).toEqual([]);
  }, 120_000);
});
