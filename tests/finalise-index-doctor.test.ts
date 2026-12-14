import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseNote } from "../src/core/frontmatter.js";
import { cli } from "./cli-helpers.js";
import { NOTE, registerTopic, sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(async () => {
  sb = sandbox();
  await cli(sb, ["init"]);
  registerTopic(sb, "work", "tooling");
});
afterEach(() => sb?.cleanup());

const git = (...a: string[]) => execFileSync("git", ["-C", sb.store, ...a], { env: sb.env, encoding: "utf8" });

describe("index", () => {
  it("rebuilds the catalogue", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions/a.md"), NOTE());
    const r = await cli(sb, ["index"]);
    expect(r.code).toBe(0);
    expect(fs.readFileSync(path.join(sb.store, ".machine/index.md"), "utf8")).toContain("decisions/a.md");
  });
});

describe("finalise", () => {
  it("mints ids, rebuilds the catalogue and commits", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions/a.md"), NOTE());
    const r = await cli(sb, ["finalise"]);
    expect(r.code).toBe(0);
    expect(parseNote(fs.readFileSync(path.join(sb.store, "decisions/a.md"), "utf8")).data.id).toBe("m-1");
    expect(fs.readFileSync(path.join(sb.store, ".machine/index.md"), "utf8")).toContain("m-1 decisions/a.md");
    expect(git("status", "--porcelain")).toBe("");
    expect(git("log", "--oneline").trim().split("\n").length).toBeGreaterThanOrEqual(1);
    expect(git("ls-files")).not.toContain(".machine/index.md");
  });

  it("is safe to run twice: no second commit, no changed bytes", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions/a.md"), NOTE());
    await cli(sb, ["finalise"]);
    const head = git("rev-parse", "HEAD");
    const note = fs.readFileSync(path.join(sb.store, "decisions/a.md"), "utf8");
    const index = fs.readFileSync(path.join(sb.store, ".machine/index.md"), "utf8");
    const r = await cli(sb, ["finalise"]);
    expect(r.code).toBe(0);
    expect(git("rev-parse", "HEAD")).toBe(head);
    expect(fs.readFileSync(path.join(sb.store, "decisions/a.md"), "utf8")).toBe(note);
    expect(fs.readFileSync(path.join(sb.store, ".machine/index.md"), "utf8")).toBe(index);
  });

  it("exits 1 on lint errors but still finishes the rest", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions/a.md"), NOTE({ status: "done" }));
    const r = await cli(sb, ["finalise"]);
    expect(r.code).toBe(1);
    expect(r.out).toContain("status");
    expect(fs.existsSync(path.join(sb.store, ".machine/index.md"))).toBe(true);
  });

  it("works on a store that is not a git repository", async () => {
    fs.rmSync(path.join(sb.store, ".git"), { recursive: true });
    fs.writeFileSync(path.join(sb.store, "decisions/a.md"), NOTE());
    const r = await cli(sb, ["finalise"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("not a git repository");
  });

  it("hands distinct ids to concurrent processes", async () => {
    execFileSync("node", ["scripts/build.mjs"]);
    const bundle = path.resolve("dist/superbrain.mjs");
    for (let i = 0; i < 6; i++) fs.writeFileSync(path.join(sb.store, `decisions/n${i}.md`), NOTE());
    await Promise.all(
      Array.from({ length: 6 }, () => new Promise<void>((resolve, reject) => {
        const c = spawn("node", [bundle, "finalise"], { env: sb.env, stdio: "ignore" });
        c.on("exit", () => resolve());
        c.on("error", reject);
      })),
    );
    const ids = fs.readdirSync(path.join(sb.store, "decisions")).filter((f) => f.startsWith("n")).map((f) => String(parseNote(fs.readFileSync(path.join(sb.store, "decisions", f), "utf8")).data.id));
    expect(new Set(ids).size).toBe(6);
    expect(ids.every((i) => /^m-\d+$/.test(i))).toBe(true);
  });
});

describe("doctor", () => {
  it("reports a healthy store", async () => {
    const r = await cli(sb, ["doctor"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("store");
    expect(r.out).not.toContain("fail");
  });

  it("fails when the store is missing", async () => {
    const r = await cli(sb, ["doctor"], { env: { SUPERBRAIN_STORE: path.join(sb.root, "nowhere") } });
    expect(r.code).toBe(1);
    expect(r.out).toContain("fail");
  });

  it("flags lint errors and a missing installed file", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions/a.md"), NOTE({ status: "done" }));
    fs.writeFileSync(path.join(sb.home, "installed.json"), JSON.stringify({ version: 1, entries: [{ harness: "x", kind: "file", path: path.join(sb.root, "gone.md") }] }));
    const r = await cli(sb, ["doctor"]);
    expect(r.code).toBe(1);
    expect(r.out).toContain("lint");
    expect(r.out).toContain("gone.md");
  });

  it.each([["user"], ["project"]])("warns when the 0.x plugin is enabled in %s scope", async (scope) => {
    const project = path.join(sb.root, "project");
    const settings = path.join(scope === "user" ? sb.userHome : project, ".claude", "settings.json");
    fs.mkdirSync(path.dirname(settings), { recursive: true });
    fs.writeFileSync(settings, JSON.stringify({ enabledPlugins: { "superbrain@m3talux": true } }));
    const r = await cli(sb, ["doctor"], { cwd: project });
    expect(r.out).toMatch(new RegExp(`warn .*superbrain@m3talux.*${scope}`));
    expect(r.out).toContain("both");
    expect(r.code).toBe(0);
  });

  it("says nothing about 0.x when its plugin is not enabled", async () => {
    const r = await cli(sb, ["doctor"]);
    expect(r.out).not.toContain("superbrain@m3talux");
  });

  it("lists what is installed per harness and scope", async () => {
    const project = path.join(sb.root, "project");
    fs.mkdirSync(project, { recursive: true });
    await cli(sb, ["install", "--harness", "codex", "--scope", "project"], { cwd: project });
    await cli(sb, ["install", "--harness", "opencode", "--scope", "user"], { cwd: project });
    const r = await cli(sb, ["doctor"], { cwd: project });
    expect(r.out).toMatch(/installed codex \(project\): \d+ files, 1 marked block/);
    expect(r.out).toMatch(/installed opencode \(user\): \d+ files, 1 marked block/);
    expect(r.code).toBe(0);
  });

  it("notes 0.x data that is left alone", async () => {
    fs.mkdirSync(path.join(sb.home, "vault"), { recursive: true });
    const r = await cli(sb, ["doctor"]);
    expect(r.out).toContain("0.x");
  });
});

describe("version and dispatch", () => {
  it("prints the package version", async () => {
    const r = await cli(sb, ["version"]);
    expect(r.out.trim()).toBe(JSON.parse(fs.readFileSync("package.json", "utf8")).version);
  });

  it("fails on an unknown command", async () => {
    const r = await cli(sb, ["frobnicate"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("frobnicate");
  });

  it("prints usage with no command", async () => {
    const r = await cli(sb, []);
    expect(r.out).toContain("init");
  });
});
