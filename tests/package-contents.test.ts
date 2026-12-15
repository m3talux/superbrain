import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = path.join(__dirname, "..");
let cache: string;
let paths: string[];

beforeAll(() => {
  cache = fs.mkdtempSync(path.join(os.tmpdir(), "sb-pack-"));
  const out = execFileSync("npm", ["pack", "--dry-run", "--json", "--offline", "--ignore-scripts"], {
    cwd: ROOT,
    input: "",
    encoding: "utf8",
    env: { ...process.env, npm_config_cache: cache, npm_config_userconfig: path.join(cache, "user-npmrc"), npm_config_globalconfig: path.join(cache, "global-npmrc") },
  });
  paths = (JSON.parse(out)[0].files as { path: string }[]).map((f) => f.path);
});
afterAll(() => fs.rmSync(cache, { recursive: true, force: true }));

describe("published package", () => {
  it("is named in the m3talux scope, public, on the alpha tag", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    expect(pkg.name).toBe("@m3talux/superbrain");
    expect(pkg.publishConfig).toEqual({ access: "public", tag: "alpha" });
    expect(Object.keys(pkg.bin)).toEqual(["superbrain"]);
  });

  it("ships the bundle, the content, the licence, the readme and the changelog", () => {
    for (const want of ["dist/superbrain.mjs", "content/librarian/charter.md", "LICENSE", "README.md", "CHANGELOG.md", "package.json"]) {
      expect(paths).toContain(want);
    }
  });

  it("leaves the benchmark runner out", () => {
    expect(paths.filter((p) => p.startsWith("bench/"))).toEqual([]);
  });

  it("ships nothing else", () => {
    for (const p of paths) {
      expect(p === "LICENSE" || p === "README.md" || p === "CHANGELOG.md" || p === "package.json" || p.startsWith("dist/") || p.startsWith("content/")).toBe(true);
    }
  });

  it("leaves the live container tests out", () => {
    expect(paths.filter((p) => p.startsWith("live/"))).toEqual([]);
  });
});
