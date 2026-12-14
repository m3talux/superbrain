import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { installWith } from "../src/commands/install.js";
import { resolvePaths } from "../src/core/paths.js";
import { cli, commandContext } from "./cli-helpers.js";
import { NOTE, registerTopic, sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
let bare: NodeJS.ProcessEnv;
beforeEach(() => {
  sb = sandbox();
  const fakeHome = path.join(sb.root, "fake-home");
  fs.mkdirSync(fakeHome);
  bare = { PATH: process.env.PATH, HOME: fakeHome, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" };
});
afterEach(() => sb?.cleanup());

const shimOf = (home: string) => path.join(home, "bin", "superbrain");

function runShim(home: string, args: string[], env: NodeJS.ProcessEnv = bare, input = "") {
  return spawnSync(shimOf(home), args, { env, input, encoding: "utf8", cwd: sb.root });
}

const defaultHomeLeft = () => fs.existsSync(path.join(bare.HOME!, ".superbrain"));

describe("a shim installed under a non-default home", () => {
  beforeEach(async () => {
    const r = await cli(sb, ["install", "--harness", "generic", "--scope", "project"], { cwd: sb.root });
    expect(r.code).toBe(0);
  });

  it("opens the session in the installed store when no variable is set", () => {
    const r = runShim(sb.home, ["session", "open", "--id", "abc"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain(`session abc ${sb.store}`);
    expect(fs.readdirSync(path.join(sb.store, "sessions")).filter((f) => f !== "README.md")).toHaveLength(1);
    expect(defaultHomeLeft()).toBe(false);
  });

  it("still refuses a malformed note in the installed store", () => {
    const bad = path.join(sb.store, "decisions", "bad-note.md");
    const r = runShim(sb.home, ["gate", "--file", bad], bare, "not a note at all\n");
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("refused");
  });

  it("finalises the installed store and never names ~/.superbrain", () => {
    registerTopic(sb, "work", "tooling");
    fs.writeFileSync(path.join(sb.store, "decisions", "kept.md"), NOTE());
    const r = runShim(sb.home, ["finalise"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("minted m-1 for decisions/kept.md");
    expect(r.stderr).not.toContain(".superbrain");
    expect(defaultHomeLeft()).toBe(false);
  });

  it("lets a variable set at run time win", () => {
    const elsewhere = path.join(sb.root, "elsewhere");
    const r = runShim(sb.home, ["session", "open", "--id", "x"], { ...bare, SUPERBRAIN_HOME: elsewhere });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`no store at ${path.join(elsewhere, "brain")}`);
  });
});

describe("a shim installed for a store set only in the environment", () => {
  it("keeps guarding that store when the variable is gone", async () => {
    const store = path.join(sb.root, "elsewhere-store");
    const env = { SUPERBRAIN_STORE: store };
    expect((await cli(sb, ["install", "--harness", "generic", "--scope", "project"], { env })).code).toBe(0);
    const r = runShim(sb.home, ["session", "open", "--id", "s"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain(`session s ${store}`);
    expect(fs.existsSync(path.join(sb.home, "brain"))).toBe(false);
  });
});

describe("the shim quotes what it embeds", () => {
  it.each([
    ["a space", "a b"],
    ["a double quote", 'a"b'],
    ["a single quote", "a'b"],
    ["a dollar sign", "a$HOMEb"],
    ["a replacement pattern", "a$&b"],
    ["a backtick", "a`touch marker`b"],
    ["a command substitution", "a$(touch marker)b"],
  ])("a home holding %s works and runs nothing", async (_label, name) => {
    const home = path.join(sb.root, name);
    const env = { ...sb.env, SUPERBRAIN_HOME: home };
    const ctx = { ...commandContext(sb), env, paths: resolvePaths(env) };
    expect(await installWith(ctx, [], { scope: "user", dryRun: false })).toBe(0);
    const r = runShim(home, ["session", "open", "--id", "q"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain(`session q ${path.join(home, "brain")}`);
    expect(fs.existsSync(path.join(sb.root, "marker"))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), "marker"))).toBe(false);
  });
});

describe("the no-store message", () => {
  it("names the store it resolved and the variables that move it", async () => {
    const r = await cli(sb, ["finalise"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain(`no store at ${sb.store}`);
    expect(r.err).toContain("SUPERBRAIN_HOME");
    expect(r.err).toContain("SUPERBRAIN_STORE");
  });

  it("init names the store it resolved from the environment", async () => {
    const store = path.join(sb.root, "chosen");
    const r = await cli(sb, ["init"], { env: { SUPERBRAIN_STORE: store } });
    expect(r.out).toContain(`store created at ${store}`);
    const again = await cli(sb, ["init"], { env: { SUPERBRAIN_STORE: store } });
    expect(again.out).toContain(`already initialised at ${store}`);
  });
});
