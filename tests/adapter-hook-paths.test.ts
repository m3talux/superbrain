import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { antigravity } from "../src/adapters/antigravity/index.js";
import { hookScript as antigravityScript } from "../src/adapters/antigravity/hooks.js";
import { claudeCode } from "../src/adapters/claude-code/index.js";
import { hookScript as claudeScript, type HookEvent as ClaudeEvent } from "../src/adapters/claude-code/hooks.js";
import { codex } from "../src/adapters/codex/index.js";
import { sessionStartScript as codexScript } from "../src/adapters/codex/hooks.js";
import { copilot } from "../src/adapters/copilot/index.js";
import { hookScript as copilotScript } from "../src/adapters/copilot/hooks.js";
import { grokBuild } from "../src/adapters/grok-build/index.js";
import { hookScript as grokScript } from "../src/adapters/grok-build/hooks.js";
import { shellQuote } from "../src/adapters/shared.js";
import type { Adapter, AdapterContext, Scope } from "../src/adapters/types.js";
import { resolvePaths } from "../src/core/paths.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
let project: string;
let work: string;
beforeEach(() => {
  sb = sandbox();
  project = path.join(sb.root, "project");
  work = path.join(sb.root, "work");
  fs.mkdirSync(project, { recursive: true });
  fs.mkdirSync(work, { recursive: true });
});
afterEach(() => sb?.cleanup());

const AWKWARD = 'we ird "q" $HOME `touch canary-tick` $(touch canary-sub) a$&b$\'c$$d; touch canary-semi #';

function awkwardEnv(): NodeJS.ProcessEnv {
  return { ...sb.env, SUPERBRAIN_HOME: path.join(sb.root, AWKWARD) };
}

function ctxFor(scope: Scope, env: NodeJS.ProcessEnv): AdapterContext {
  return { scope, paths: resolvePaths(env), userHome: sb.userHome, projectDir: project, env, dryRun: false, out: () => {}, err: () => {} };
}

const readJson = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));

interface Case {
  name: string;
  adapter: Adapter;
  command: () => string;
  script: string;
}

const CASES: Case[] = [
  {
    name: "claude-code",
    adapter: claudeCode,
    command: () => readJson(path.join(sb.userHome, ".claude", "settings.json")).hooks.SessionStart[0].hooks[0].command,
    script: "claude-code-session-start.mjs",
  },
  {
    name: "codex",
    adapter: codex,
    command: () => readJson(path.join(sb.userHome, ".codex", "hooks.json")).hooks.SessionStart[0].hooks[0].command,
    script: "codex-session-start.mjs",
  },
  {
    name: "grok-build",
    adapter: grokBuild,
    command: () => readJson(path.join(sb.userHome, ".cursor", "hooks.json")).hooks.sessionStart[0].command,
    script: "grok-build-session-start.mjs",
  },
  {
    name: "antigravity",
    adapter: antigravity,
    command: () => readJson(path.join(sb.userHome, ".gemini", "config", "hooks.json")).superbrain.SessionStart[0].command,
    script: "antigravity-session-start.mjs",
  },
  {
    name: "copilot",
    adapter: copilot,
    command: () => readJson(path.join(sb.userHome, ".copilot", "hooks", "superbrain.json")).hooks.sessionStart[0].bash,
    script: "copilot-session-start.mjs",
  },
];

describe("shellQuote", () => {
  it("wraps in single quotes and escapes a single quote", () => {
    expect(shellQuote("/a b/c")).toBe("'/a b/c'");
    expect(shellQuote("it's")).toBe(`'it'\\''s'`);
  });

  it("round-trips every awkward character through sh", () => {
    const r = spawnSync("sh", ["-c", `printf %s ${shellQuote(AWKWARD)}`], { encoding: "utf8", cwd: work, stdio: ["ignore", "pipe", "pipe"] });
    expect(r.stdout).toBe(AWKWARD);
    expect(fs.readdirSync(work)).toEqual([]);
  });
});

describe.each(CASES)("$name: a home path with spaces, quotes, dollars, backticks and replacement patterns", (c) => {
  it("runs its hook command through sh, reaches the shim, and runs nothing else", () => {
    const env = awkwardEnv();
    const paths = resolvePaths(env);
    c.adapter.install(ctxFor("user", env));
    fs.mkdirSync(paths.binDir, { recursive: true });
    const log = path.join(sb.root, "calls.log");
    fs.writeFileSync(paths.shim, `#!/bin/sh\necho "$@" >> '${log}'\necho "session s-1 opened"\n`, { mode: 0o755 });

    const script = fs.readFileSync(path.join(paths.home, "hooks", c.script), "utf8");
    expect(script).toContain(`const SHIM = ${JSON.stringify(paths.shim)};`);

    const r = spawnSync("sh", ["-c", c.command()], { cwd: work, input: JSON.stringify({ session_id: "abc" }), encoding: "utf8" });
    expect(r.status).toBe(0);
    expect(fs.readFileSync(log, "utf8")).toMatch(/^session open/);
    expect(fs.readdirSync(work)).toEqual([]);
  });
});

describe("every hook wrapper has a top-level catch", () => {
  const BROKEN = "const SHIM = {};";
  const wrappers: [string, string, unknown][] = [
    ...(["session-start", "pre-write", "subagent-stop"] as ClaudeEvent[]).map((e): [string, string, unknown] => [
      `claude-code ${e}`,
      claudeScript(e, "/x/shim"),
      { tool_input: { file_path: "/x/y.md", content: "c" }, agent_type: "superbrain-librarian" },
    ]),
    ["codex session-start", codexScript("/x/shim"), {}],
    ["grok-build session-start", grokScript("session-start", "/x/shim"), {}],
    ["grok-build terminal-session-start", grokScript("terminal-session-start", "/x/shim"), {}],
    ["antigravity session-start", antigravityScript("session-start", "/x/shim"), {}],
    ["copilot session-start", copilotScript("session-start", "/x/shim"), {}],
  ];

  it.each(wrappers)("%s exits 0 with one line when its own code throws", (_name, source, input) => {
    expect(source).toMatch(/^const SHIM = .*;$/m);
    const file = path.join(sb.root, "wrapper.mjs");
    fs.writeFileSync(file, source.replace(/^const SHIM = .*;$/m, BROKEN));
    const r = spawnSync("node", [file], { input: JSON.stringify(input), encoding: "utf8" });
    expect(r.status).toBe(0);
    expect(r.stderr.trim().split("\n")).toHaveLength(1);
    expect(r.stderr).toMatch(/^superbrain: /);
  });
});

describe("the shim path is substituted as text, never as a replacement pattern", () => {
  const SHIM = "/Users/a$&b$'c$$d/.superbrain/bin/superbrain";
  const scripts: [string, string][] = [
    ["claude-code", claudeScript("session-start", SHIM)],
    ["codex", codexScript(SHIM)],
    ["grok-build", grokScript("session-start", SHIM)],
    ["antigravity", antigravityScript("session-start", SHIM)],
    ["copilot", copilotScript("session-start", SHIM)],
  ];
  it.each(scripts)("%s", (_name, source) => {
    expect(source).toContain(`const SHIM = ${JSON.stringify(SHIM)};`);
    expect(source).not.toContain("__SHIM__");
  });
});

describe("grok-build calls node the way the others do", () => {
  it("does not bake an absolute node path into the hook command", () => {
    grokBuild.install(ctxFor("user", sb.env));
    const command: string = readJson(path.join(sb.userHome, ".cursor", "hooks.json")).hooks.sessionStart[0].command;
    expect(command).toBe(`node ${shellQuote(path.join(sb.home, "hooks", "grok-build-session-start.mjs"))}`);
    expect(command).not.toContain(process.execPath);
  });
});
