import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { grokBuild } from "../src/adapters/grok-build/index.js";
import type { AdapterContext, Scope } from "../src/adapters/types.js";
import { resolvePaths } from "../src/core/paths.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
let project: string;
beforeEach(() => {
  sb = sandbox();
  project = path.join(sb.root, "project");
  fs.mkdirSync(project, { recursive: true });
});
afterEach(() => sb?.cleanup());

const ctxFor = (scope: Scope, dryRun = false): AdapterContext => ({
  scope,
  paths: resolvePaths(sb.env),
  userHome: sb.userHome,
  projectDir: project,
  env: sb.env,
  dryRun,
  out: () => {},
  err: () => {},
});

const SKILLS = ["superbrain-capture", "superbrain-close", "superbrain-curate", "superbrain-recall", "superbrain-rollup"];

function tree(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    out.push(...(e.isDirectory() ? tree(p) : [p]));
  }
  return out.sort();
}

describe("grok-build adapter", () => {
  it("is implemented and named for both brands", () => {
    expect(grokBuild.implemented).toBe(true);
    expect(grokBuild.id).toBe("grok-build");
    expect(grokBuild.name).toBe("Grok Build (formerly Cursor)");
  });

  it("detects either folder in the user home or the project, and nothing else", () => {
    const probe = { userHome: sb.userHome, projectDir: project, env: sb.env };
    expect(grokBuild.detect(probe)).toBe(false);
    fs.mkdirSync(path.join(sb.userHome, ".grok"));
    expect(grokBuild.detect(probe)).toBe(true);
    fs.rmSync(path.join(sb.userHome, ".grok"), { recursive: true });
    fs.mkdirSync(path.join(project, ".cursor"));
    expect(grokBuild.detect(probe)).toBe(true);
  });

  it.each([
    ["user", () => sb.userHome],
    ["project", () => project],
  ] as const)("installs skills and the librarian agent under .cursor when only .cursor exists (%s scope)", (scope, base) => {
    fs.mkdirSync(path.join(base(), ".cursor"), { recursive: true });
    grokBuild.install(ctxFor(scope));
    const root = path.join(base(), ".cursor");
    for (const s of SKILLS) expect(fs.existsSync(path.join(root, "skills", s, "SKILL.md"))).toBe(true);
    const agent = fs.readFileSync(path.join(root, "agents", "librarian.md"), "utf8");
    expect(agent).toMatch(/^---\ndescription: [^:\n]+\n---\n/);
    expect(agent).toContain("The Librarian");
    expect(agent).not.toMatch(/\{\{/);
    expect(fs.existsSync(path.join(base(), ".grok"))).toBe(false);
  });

  it("installs under .grok when only .grok exists", () => {
    fs.mkdirSync(path.join(project, ".grok"));
    grokBuild.install(ctxFor("project"));
    expect(fs.existsSync(path.join(project, ".grok", "agents", "librarian.md"))).toBe(true);
    expect(fs.existsSync(path.join(project, ".grok", "skills", "superbrain-recall", "SKILL.md"))).toBe(true);
    expect(fs.existsSync(path.join(project, ".cursor"))).toBe(false);
  });

  it("installs under .cursor when both exist, and when neither exists", () => {
    fs.mkdirSync(path.join(project, ".grok"));
    fs.mkdirSync(path.join(project, ".cursor"));
    grokBuild.install(ctxFor("project"));
    expect(fs.existsSync(path.join(project, ".cursor", "agents", "librarian.md"))).toBe(true);
    expect(fs.existsSync(path.join(project, ".grok", "agents"))).toBe(false);
    grokBuild.uninstall(ctxFor("project"));

    const bare = path.join(sb.root, "bare");
    fs.mkdirSync(bare);
    grokBuild.install({ ...ctxFor("project"), projectDir: bare });
    expect(fs.existsSync(path.join(bare, ".cursor", "agents", "librarian.md"))).toBe(true);
  });

  it("puts the driving contract in AGENTS.md at project scope, naming the librarian subagent", () => {
    grokBuild.install(ctxFor("project"));
    const text = fs.readFileSync(path.join(project, "AGENTS.md"), "utf8");
    expect(text).toContain("<!-- superbrain:start -->");
    expect(text).toContain("`/librarian`");
    expect(text).toContain(resolvePaths(sb.env).shim);
    expect(text).not.toMatch(/\{\{/);
  });

  it("writes no instruction file at user scope", () => {
    fs.mkdirSync(path.join(sb.userHome, ".cursor"));
    const plan = grokBuild.plan(ctxFor("user"));
    expect(plan.blocks).toEqual([]);
    expect(plan.notes.join(" ")).toMatch(/instruction file/);
    grokBuild.install(ctxFor("user"));
    expect(fs.existsSync(path.join(sb.userHome, "AGENTS.md"))).toBe(false);
  });

  it("fills the charter path in the skills with the agent file", () => {
    grokBuild.install(ctxFor("project"));
    const agentFile = path.join(project, ".cursor", "agents", "librarian.md");
    const all = tree(path.join(project, ".cursor", "skills")).map((f) => fs.readFileSync(f, "utf8")).join("\n");
    expect(all).not.toMatch(/\{\{/);
    const contract = fs.readFileSync(path.join(project, "AGENTS.md"), "utf8");
    expect(contract).not.toContain("{{");
    expect(fs.existsSync(agentFile)).toBe(true);
  });

  it("plan lists exactly what install writes", () => {
    for (const scope of ["user", "project"] as const) {
      const c = ctxFor(scope);
      const plan = grokBuild.plan(c);
      grokBuild.install(c);
      const written = tree(sb.root).filter((f) => !f.startsWith(sb.home));
      const planned = [...plan.files.map((f) => f.path), ...plan.blocks.map((b) => b.path)].filter((f) => !f.startsWith(sb.home)).sort();
      expect([...new Set(planned)]).toEqual(written);
      expect(written.length).toBeGreaterThan(5);
      for (const f of plan.files) expect(fs.readFileSync(f.path, "utf8")).toBe(f.content);
      grokBuild.uninstall(c);
    }
  });

  it("dry run writes nothing", () => {
    grokBuild.install(ctxFor("project", true));
    expect(tree(sb.root)).toEqual([]);
  });

  it("install twice changes nothing; uninstall restores the user's AGENTS.md byte for byte", () => {
    const mine = "# My rules\n\nBe brief.\n";
    fs.writeFileSync(path.join(project, "AGENTS.md"), mine);
    grokBuild.install(ctxFor("project"));
    const once = new Map(tree(project).map((f) => [f, fs.readFileSync(f, "utf8")]));
    grokBuild.install(ctxFor("project"));
    expect(new Map(tree(project).map((f) => [f, fs.readFileSync(f, "utf8")]))).toEqual(once);
    grokBuild.uninstall(ctxFor("project"));
    expect(fs.readFileSync(path.join(project, "AGENTS.md"), "utf8")).toBe(mine);
    expect(tree(project)).toEqual([path.join(project, "AGENTS.md")]);
    expect(fs.readdirSync(project)).toEqual(["AGENTS.md"]);
  });

  it("uninstall removes an AGENTS.md it created, and leaves the user's own agents alone", () => {
    const own = path.join(project, ".cursor", "agents", "mine.md");
    fs.mkdirSync(path.dirname(own), { recursive: true });
    fs.writeFileSync(own, "---\ndescription: mine\n---\nhi\n");
    grokBuild.install(ctxFor("project"));
    grokBuild.uninstall(ctxFor("project"));
    expect(fs.existsSync(path.join(project, "AGENTS.md"))).toBe(false);
    expect(tree(project)).toEqual([own]);
  });

  it("refuses to overwrite an unmanaged librarian agent file", () => {
    const own = path.join(project, ".cursor", "agents", "librarian.md");
    fs.mkdirSync(path.dirname(own), { recursive: true });
    fs.writeFileSync(own, "mine");
    expect(() => grokBuild.install(ctxFor("project"))).toThrow(/unmanaged/);
    expect(fs.readFileSync(own, "utf8")).toBe("mine");
  });
});

const readJson = (file: string) => JSON.parse(fs.readFileSync(file, "utf8"));
const hookCommand = (script: string) => `node '${script}'`;
const scriptPath = (name: string) => path.join(sb.home, "hooks", `grok-build-${name}.mjs`);

describe("grok-build agent file wording", () => {
  it("has no tools or name key and tells the host to call the subagent with /librarian", () => {
    grokBuild.install(ctxFor("project"));
    const agent = fs.readFileSync(path.join(project, ".cursor", "agents", "librarian.md"), "utf8");
    const front = agent.split("---\n")[1];
    expect(front).not.toMatch(/^(tools|name):/m);
    const contract = fs.readFileSync(path.join(project, "AGENTS.md"), "utf8");
    expect(contract).toContain('"/librarian job:recall');
    expect(contract).not.toContain("by name with a brief");
  });
});

describe("grok-build hooks: Agents Window (.cursor)", () => {
  it("merges a sessionStart entry into .cursor/hooks.json, keeping the user's own", () => {
    const file = path.join(project, ".cursor", "hooks.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const mine = { version: 1, hooks: { sessionStart: [{ command: "./mine.sh" }], stop: [{ command: "./stop.sh" }] }, extra: true };
    fs.writeFileSync(file, `${JSON.stringify(mine, null, 4)}\n`);
    grokBuild.install(ctxFor("project"));
    const after = readJson(file);
    expect(after.extra).toBe(true);
    expect(after.hooks.stop).toEqual([{ command: "./stop.sh" }]);
    expect(after.hooks.sessionStart).toEqual([{ command: "./mine.sh" }, { command: hookCommand(scriptPath("session-start")) }]);
    expect(Object.keys(after.hooks).sort()).toEqual(["sessionStart", "stop"]);
    expect(fs.existsSync(path.join(project, ".grok"))).toBe(false);
  });

  it("creates the file with version 1 when absent, and uninstall removes it again", () => {
    grokBuild.install(ctxFor("project"));
    const file = path.join(project, ".cursor", "hooks.json");
    expect(readJson(file)).toEqual({ version: 1, hooks: { sessionStart: [{ command: hookCommand(scriptPath("session-start")) }] } });
    grokBuild.uninstall(ctxFor("project"));
    expect(fs.existsSync(file)).toBe(false);
    expect(fs.existsSync(scriptPath("session-start"))).toBe(false);
  });

  it("installs only the sessionStart wrapper, and no gate or finalise hook", () => {
    grokBuild.install(ctxFor("project"));
    expect(fs.readdirSync(path.join(sb.home, "hooks")).filter((f) => f.startsWith("grok-build-")).sort()).toContain("grok-build-session-start.mjs");
    expect(fs.existsSync(scriptPath("terminal-session-start"))).toBe(false);
    expect(Object.keys(readJson(path.join(project, ".cursor", "hooks.json")).hooks)).toEqual(["sessionStart"]);
  });

  it("uninstall restores the user's hooks.json exactly", () => {
    const file = path.join(project, ".cursor", "hooks.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const text = `${JSON.stringify({ version: 1, hooks: { sessionStart: [{ command: "./mine.sh" }], stop: [{ command: "./s.sh" }] } }, null, 2)}\n`;
    fs.writeFileSync(file, text);
    grokBuild.install(ctxFor("project"));
    grokBuild.install(ctxFor("project"));
    expect(readJson(file).hooks.sessionStart).toHaveLength(2);
    grokBuild.uninstall(ctxFor("project"));
    expect(fs.readFileSync(file, "utf8")).toBe(text);
  });

  it("changes nothing and says so when hooks.json cannot be parsed", () => {
    const file = path.join(project, ".cursor", "hooks.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "{ not json");
    expect(() => grokBuild.install(ctxFor("project"))).toThrow(/not valid JSON.*Nothing was changed/);
    expect(fs.readFileSync(file, "utf8")).toBe("{ not json");
    expect(fs.existsSync(path.join(project, ".cursor", "agents"))).toBe(false);
    expect(fs.existsSync(scriptPath("session-start"))).toBe(false);
  });

  it("works at user scope too", () => {
    grokBuild.install(ctxFor("user"));
    expect(readJson(path.join(sb.userHome, ".cursor", "hooks.json")).hooks.sessionStart).toHaveLength(1);
  });

  it("install twice leaves installed.json byte for byte the same", () => {
    grokBuild.install(ctxFor("project"));
    const manifest = path.join(sb.home, "installed.json");
    const once = fs.readFileSync(manifest, "utf8");
    grokBuild.install(ctxFor("project"));
    expect(fs.readFileSync(manifest, "utf8")).toBe(once);
  });
});

describe("grok-build hooks: terminal agent (.grok)", () => {
  const hookFile = () => path.join(project, ".grok", "hooks", "superbrain.json");

  it("writes its own managed file under .grok/hooks and never touches .cursor", () => {
    fs.mkdirSync(path.join(project, ".grok"));
    const plan = grokBuild.plan(ctxFor("project"));
    grokBuild.install(ctxFor("project"));
    expect(readJson(hookFile())).toEqual({
      hooks: { SessionStart: [{ hooks: [{ type: "command", command: hookCommand(scriptPath("terminal-session-start")), timeout: 30 }] }] },
    });
    expect(plan.files.map((f) => f.path)).toContain(hookFile());
    expect(fs.existsSync(path.join(project, ".cursor"))).toBe(false);
    expect(fs.existsSync(scriptPath("session-start"))).toBe(false);
    expect(plan.notes.join(" ")).toMatch(/unconfirmed/);
    grokBuild.uninstall(ctxFor("project"));
    expect(fs.existsSync(hookFile())).toBe(false);
    expect(fs.readdirSync(project)).toEqual([".grok"]);
  });

  it("leaves a hook file of the user's alone and refuses to overwrite one named superbrain.json", () => {
    fs.mkdirSync(path.join(project, ".grok", "hooks"), { recursive: true });
    fs.writeFileSync(hookFile(), "{}");
    expect(() => grokBuild.install(ctxFor("project"))).toThrow(/unmanaged/);
  });
});

describe("grok-build hook wrappers", () => {
  let log: string;
  const fakeShim = (script: string) => {
    fs.mkdirSync(path.join(sb.home, "bin"), { recursive: true });
    fs.writeFileSync(path.join(sb.home, "bin", "superbrain"), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
  };
  const run = (name: string, stdin: string) => spawnSync("node", [scriptPath(name)], { input: stdin, encoding: "utf8", env: sb.env });
  beforeEach(() => {
    log = path.join(sb.root, "calls.log");
  });
  const installWindow = () => grokBuild.install(ctxFor("project"));
  const installTerminal = () => {
    fs.mkdirSync(path.join(project, ".grok"));
    grokBuild.install(ctxFor("project"));
  };

  it("Agents Window: opens the session with session_id and returns additional_context", () => {
    installWindow();
    fakeShim(`echo "$@" >> "${log}"\necho "session s-1 opened"\necho "digest line"`);
    const r = run("session-start", JSON.stringify({ session_id: "abc-123", is_background_agent: false, composer_mode: "agent" }));
    expect(r.status).toBe(0);
    expect(fs.readFileSync(log, "utf8")).toBe("session open --id abc-123\n");
    expect(JSON.parse(r.stdout)).toEqual({ additional_context: "session s-1 opened\ndigest line" });
  });

  it("Agents Window: trims whole lines from the end past the cap and says so in one line", () => {
    installWindow();
    fakeShim(`i=0; while [ $i -lt 2000 ]; do echo "digest line number $i padded out"; i=$((i+1)); done`);
    const r = run("session-start", JSON.stringify({ session_id: "s" }));
    const text = JSON.parse(r.stdout).additional_context as string;
    expect(text.length).toBeLessThanOrEqual(10000);
    const lines = text.split("\n");
    expect(lines[0]).toBe("digest line number 0 padded out");
    expect(lines.slice(0, -2).every((l) => /^digest line number \d+ padded out$/.test(l))).toBe(true);
    expect(lines.at(-2)).toMatch(/^\[superbrain: \d+ digest lines trimmed to fit 10000 characters\]$/);
    expect(lines.at(-1)).toBe("digest line number 1999 padded out");
  });

  it("Agents Window: a failing shim exits 0, prints one stderr line and no context", () => {
    installWindow();
    fakeShim(`echo broken >&2\nexit 3`);
    const r = run("session-start", JSON.stringify({ session_id: "s" }));
    expect(r.status).toBe(0);
    expect(r.stdout).toBe("");
    expect(r.stderr.trim().split("\n")).toHaveLength(1);
    expect(r.stderr).toContain("broken");
  });

  it("Agents Window: garbage on standard input still opens the session, without an id", () => {
    installWindow();
    fakeShim(`echo "$@" > "${log}"\necho ok`);
    const r = run("session-start", "not json");
    expect(r.status).toBe(0);
    expect(fs.readFileSync(log, "utf8")).toBe("session open\n");
  });

  it("terminal agent: opens the session with sessionId and prints the digest as plain output", () => {
    installTerminal();
    fakeShim(`echo "$@" >> "${log}"\necho "session s-2 opened"\necho "digest"`);
    const r = run("terminal-session-start", JSON.stringify({ hookEventName: "SessionStart", sessionId: "t-9", cwd: "/p", workspaceRoot: "/p" }));
    expect(r.status).toBe(0);
    expect(fs.readFileSync(log, "utf8")).toBe("session open --id t-9\n");
    expect(r.stdout).toBe("session s-2 opened\ndigest\n");
  });

  it("terminal agent: a missing shim exits 0 with one stderr line", () => {
    installTerminal();
    const r = run("terminal-session-start", JSON.stringify({ sessionId: "t" }));
    expect(r.status).toBe(0);
    expect(r.stdout).toBe("");
    expect(r.stderr.trim().split("\n")).toHaveLength(1);
  });
});
