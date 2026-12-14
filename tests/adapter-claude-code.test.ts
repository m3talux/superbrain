import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { claudeCode, legacyPluginEnabled } from "../src/adapters/claude-code/index.js";
import type { AdapterContext, Scope } from "../src/adapters/types.js";
import { resolvePaths } from "../src/core/paths.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
let projectDir: string;
beforeEach(() => {
  sb = sandbox();
  projectDir = path.join(sb.root, "project");
  fs.mkdirSync(projectDir, { recursive: true });
});
afterEach(() => {
  vi.restoreAllMocks();
  said.out = "";
  said.err = "";
  sb?.cleanup();
});

const said = { out: "", err: "" };
const ctxFor = (scope: Scope, dryRun = false): AdapterContext => ({
  scope,
  paths: resolvePaths(sb.env),
  userHome: sb.userHome,
  projectDir,
  env: sb.env,
  dryRun,
  out: (t) => (said.out += t),
  err: (t) => (said.err += t),
});

const claudeDir = (scope: Scope) => path.join(scope === "user" ? sb.userHome : projectDir, ".claude");
const claudeMd = (scope: Scope) => (scope === "user" ? path.join(claudeDir("user"), "CLAUDE.md") : path.join(projectDir, "CLAUDE.md"));
const settingsFile = (scope: Scope) => path.join(claudeDir(scope), "settings.json");
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));

function snapshot(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out[path.relative(root, p)] = fs.readFileSync(p, "utf8");
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out;
}

describe("claude-code adapter: identity and detection", () => {
  it("is implemented and named", () => {
    expect(claudeCode.id).toBe("claude-code");
    expect(claudeCode.implemented).toBe(true);
  });

  it("detects the claude folder in either scope", () => {
    const probe = { userHome: sb.userHome, projectDir, env: sb.env };
    expect(claudeCode.detect(probe)).toBe(false);
    fs.mkdirSync(path.join(sb.userHome, ".claude"));
    expect(claudeCode.detect(probe)).toBe(true);
    fs.rmSync(path.join(sb.userHome, ".claude"), { recursive: true });
    fs.mkdirSync(path.join(projectDir, ".claude"));
    expect(claudeCode.detect(probe)).toBe(true);
  });
});

describe.each<Scope>(["user", "project"])("claude-code adapter, %s scope", (scope) => {
  it("installs the agent, the five skills, the contract block, three hook wrappers and the hook entries", () => {
    claudeCode.install(ctxFor(scope));
    const agent = fs.readFileSync(path.join(claudeDir(scope), "agents", "superbrain-librarian.md"), "utf8");
    expect(agent).toMatch(/^---\nname: superbrain-librarian\ndescription: .+\ntools: Read, Grep, Glob, Write, Edit, Bash\n---\n/);
    expect(agent).toContain("The Librarian");
    expect(agent).not.toMatch(/\{\{/);
    for (const job of ["recall", "capture", "curate", "close", "rollup"]) {
      const skill = fs.readFileSync(path.join(claudeDir(scope), "skills", `superbrain-${job}`, "SKILL.md"), "utf8");
      expect(skill).toContain(`name: superbrain-${job}`);
      expect(skill).toContain(path.join(claudeDir(scope), "agents", "superbrain-librarian.md"));
    }
    const md = fs.readFileSync(claudeMd(scope), "utf8");
    expect(md).toContain("<!-- superbrain:start -->");
    expect(md).toContain("`superbrain-librarian` subagent");
    expect(md).toContain(sb.store);
    expect(md).not.toMatch(/\{\{/);

    const hooksDir = path.join(sb.home, "hooks");
    expect(fs.readdirSync(hooksDir).sort()).toEqual(["claude-code-pre-write.mjs", "claude-code-session-start.mjs", "claude-code-settings.json", "claude-code-subagent-stop.mjs"]);

    const settings = readJson(settingsFile(scope));
    expect(settings.hooks.SessionStart[0].hooks[0]).toEqual({ type: "command", command: `node '${path.join(hooksDir, "claude-code-session-start.mjs")}'` });
    expect(settings.hooks.PreToolUse[0].matcher).toBe("Write");
    expect(settings.hooks.PreToolUse[0].hooks[0].command).toContain("claude-code-pre-write.mjs");
    expect(settings.hooks.SubagentStop[0].matcher).toBe("superbrain-librarian");
    expect(settings.hooks.SubagentStop[0].hooks[0].command).toContain("claude-code-subagent-stop.mjs");
  });

  it("plan lists exactly the files and block install writes, and writes nothing", () => {
    const plan = claudeCode.plan(ctxFor(scope, true));
    expect(fs.existsSync(sb.home)).toBe(false);
    expect(fs.existsSync(claudeDir(scope))).toBe(false);
    claudeCode.install(ctxFor(scope));
    for (const f of plan.files) expect(fs.readFileSync(f.path, "utf8")).toBe(f.content);
    expect(plan.blocks.map((b) => b.path)).toEqual([claudeMd(scope)]);
    expect(fs.readFileSync(claudeMd(scope), "utf8")).toContain(plan.blocks[0].text.trim());
    expect(plan.notes.join("\n")).toContain(settingsFile(scope));
    const written = Object.keys(snapshot(sb.root)).map((r) => path.join(sb.root, r));
    const planned = new Set([...plan.files.map((f) => f.path), claudeMd(scope), settingsFile(scope)]);
    const extra = written.filter((f) => !planned.has(f) && !f.startsWith(path.join(sb.home, "installed.json")) && !f.endsWith("claude-code-settings.json"));
    expect(extra).toEqual([]);
  });

  it("a second install changes nothing", () => {
    claudeCode.install(ctxFor(scope));
    const first = snapshot(sb.root);
    claudeCode.install(ctxFor(scope));
    expect(snapshot(sb.root)).toEqual(first);
    const settings = readJson(settingsFile(scope));
    expect(settings.hooks.SessionStart).toHaveLength(1);
    expect(settings.hooks.PreToolUse).toHaveLength(1);
    expect(settings.hooks.SubagentStop).toHaveLength(1);
  });

  it("uninstall removes everything it wrote when nothing existed before", () => {
    claudeCode.install(ctxFor(scope));
    claudeCode.uninstall(ctxFor(scope));
    const left = snapshot(sb.root);
    expect(Object.keys(left).filter((k) => !k.startsWith(path.join("sbhome", "installed.json")))).toEqual([]);
    expect(fs.existsSync(settingsFile(scope))).toBe(false);
    expect(fs.existsSync(claudeMd(scope))).toBe(false);
  });

  it("keeps the user's own settings, hooks and instructions byte for byte where they are not ours", () => {
    fs.mkdirSync(claudeDir(scope), { recursive: true });
    const mine = {
      model: "opus",
      permissions: { allow: ["Bash(ls:*)"] },
      hooks: {
        SessionStart: [{ matcher: "startup", hooks: [{ type: "command", command: "echo mine" }] }],
        PostToolUse: [{ matcher: "Edit", hooks: [{ type: "command", command: "echo post" }] }],
      },
    };
    fs.writeFileSync(settingsFile(scope), `${JSON.stringify(mine, null, 4)}\n`);
    fs.writeFileSync(claudeMd(scope), "# My rules\n\nBe kind.\n");

    claudeCode.install(ctxFor(scope));
    const merged = readJson(settingsFile(scope));
    expect(merged.model).toBe("opus");
    expect(merged.permissions).toEqual(mine.permissions);
    expect(merged.hooks.PostToolUse).toEqual(mine.hooks.PostToolUse);
    expect(merged.hooks.SessionStart[0]).toEqual(mine.hooks.SessionStart[0]);
    expect(merged.hooks.SessionStart).toHaveLength(2);
    expect(fs.readFileSync(settingsFile(scope), "utf8")).toMatch(/^\{\n {4}"model"/);
    expect(fs.readFileSync(claudeMd(scope), "utf8").startsWith("# My rules\n\nBe kind.\n")).toBe(true);

    claudeCode.uninstall(ctxFor(scope));
    expect(readJson(settingsFile(scope))).toEqual(mine);
    expect(fs.readFileSync(settingsFile(scope), "utf8")).toBe(`${JSON.stringify(mine, null, 4)}\n`);
    expect(fs.readFileSync(claudeMd(scope), "utf8")).toBe("# My rules\n\nBe kind.\n");
  });

  it("uninstall leaves a hook of the user's own that sits in the same group", () => {
    fs.mkdirSync(claudeDir(scope), { recursive: true });
    const shared = { hooks: { SubagentStop: [{ matcher: "superbrain-librarian", hooks: [{ type: "command", command: "echo mine" }] }] } };
    fs.writeFileSync(settingsFile(scope), JSON.stringify(shared));
    claudeCode.install(ctxFor(scope));
    claudeCode.uninstall(ctxFor(scope));
    expect(readJson(settingsFile(scope))).toEqual(shared);
  });

  it("refuses to touch an unparseable settings file and writes nothing at all", () => {
    fs.mkdirSync(claudeDir(scope), { recursive: true });
    fs.writeFileSync(settingsFile(scope), "{ not json");
    const before = snapshot(sb.root);
    expect(() => claudeCode.install(ctxFor(scope))).toThrow(/settings\.json/);
    expect(snapshot(sb.root)).toEqual(before);
  });

  it("dry run writes nothing", () => {
    claudeCode.install(ctxFor(scope, true));
    expect(fs.existsSync(sb.home)).toBe(false);
    expect(fs.existsSync(claudeDir(scope))).toBe(false);
  });
});

describe("claude-code adapter: uninstall from another working folder", () => {
  it("removes hooks from a project settings file that was merged from a different folder", () => {
    claudeCode.install(ctxFor("project"));
    const elsewhere = path.join(sb.root, "elsewhere");
    fs.mkdirSync(elsewhere);
    claudeCode.uninstall({ ...ctxFor("user"), projectDir: elsewhere });
    expect(fs.existsSync(settingsFile("project"))).toBe(false);
  });
});

describe("claude-code adapter: 0.x plugin warning", () => {
  it("legacyPluginEnabled reads enabledPlugins in the scope's settings files", () => {
    expect(legacyPluginEnabled(ctxFor("user")).enabled).toBe(false);
    fs.mkdirSync(claudeDir("user"), { recursive: true });
    fs.writeFileSync(settingsFile("user"), JSON.stringify({ enabledPlugins: { "superbrain@m3talux": false } }));
    expect(legacyPluginEnabled(ctxFor("user")).enabled).toBe(false);
    fs.writeFileSync(settingsFile("user"), JSON.stringify({ enabledPlugins: { "superbrain@m3talux": true } }));
    expect(legacyPluginEnabled(ctxFor("user"))).toEqual({ enabled: true, file: settingsFile("user") });
    expect(legacyPluginEnabled(ctxFor("project")).enabled).toBe(false);
    fs.mkdirSync(claudeDir("project"), { recursive: true });
    fs.writeFileSync(path.join(claudeDir("project"), "settings.local.json"), JSON.stringify({ enabledPlugins: { "superbrain@m3talux": true } }));
    expect(legacyPluginEnabled(ctxFor("project")).enabled).toBe(true);
  });

  it("legacyPluginEnabled is false for an unreadable settings file", () => {
    fs.mkdirSync(claudeDir("user"), { recursive: true });
    fs.writeFileSync(settingsFile("user"), "nope");
    expect(legacyPluginEnabled(ctxFor("user")).enabled).toBe(false);
  });

  it("install prints a warning when 0.x is enabled, and still installs", () => {
    fs.mkdirSync(claudeDir("user"), { recursive: true });
    fs.writeFileSync(settingsFile("user"), JSON.stringify({ enabledPlugins: { "superbrain@m3talux": true } }));
    claudeCode.install(ctxFor("user"));
    expect(said.err).toContain("WARNING");
    expect(said.err).toContain("superbrain@m3talux");
    expect(readJson(settingsFile("user")).hooks.SessionStart).toHaveLength(1);
    expect(readJson(settingsFile("user")).enabledPlugins).toEqual({ "superbrain@m3talux": true });
  });

  it("install says nothing when 0.x is absent", () => {
    claudeCode.install(ctxFor("user"));
    expect(said).toEqual({ out: "", err: "" });
  });

  it("plan notes the warning", () => {
    fs.mkdirSync(claudeDir("user"), { recursive: true });
    fs.writeFileSync(settingsFile("user"), JSON.stringify({ enabledPlugins: { "superbrain@m3talux": true } }));
    expect(claudeCode.plan(ctxFor("user", true)).notes.join("\n")).toContain("superbrain@m3talux");
  });
});

describe("claude-code hook wrappers", () => {
  let log: string;
  const fakeShim = (script: string) => {
    fs.mkdirSync(path.join(sb.home, "bin"), { recursive: true });
    fs.writeFileSync(path.join(sb.home, "bin", "superbrain"), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
  };
  const run = (name: string, stdin: string) => {
    const r = spawnSync("node", [path.join(sb.home, "hooks", `claude-code-${name}.mjs`)], { input: stdin, encoding: "utf8", env: sb.env });
    return r;
  };
  beforeEach(() => {
    claudeCode.install(ctxFor("user"));
    log = path.join(sb.root, "calls.log");
  });

  it("session start opens the session with the harness id and returns the output as context", () => {
    fakeShim(`echo "$@" >> "${log}"\necho "session s-abc opened"\necho "digest line"`);
    const r = run("session-start", JSON.stringify({ session_id: "abc-123", hook_event_name: "SessionStart" }));
    expect(r.status).toBe(0);
    expect(fs.readFileSync(log, "utf8")).toBe("session open --id abc-123\n");
    const out = JSON.parse(r.stdout);
    expect(out.hookSpecificOutput.hookEventName).toBe("SessionStart");
    expect(out.hookSpecificOutput.additionalContext).toBe("session s-abc opened\ndigest line");
  });

  it("session start caps the context at 10,000 characters", () => {
    fakeShim(`node -e 'process.stdout.write("x".repeat(30000))'`);
    const out = JSON.parse(run("session-start", "{}").stdout);
    expect(out.hookSpecificOutput.additionalContext.length).toBeLessThanOrEqual(10000);
  });

  it("session start exits 0 with one line when the shim fails or the input is not JSON", () => {
    fakeShim(`echo broken >&2\nexit 3`);
    const r = run("session-start", "garbage");
    expect(r.status).toBe(0);
    expect(r.stdout).toBe("");
    expect(r.stderr.trim().split("\n")).toHaveLength(1);
    expect(r.stderr).toContain("superbrain");
  });

  it("session start exits 0 when the shim is missing", () => {
    const r = run("session-start", "{}");
    expect(r.status).toBe(0);
    expect(r.stderr.trim().split("\n")).toHaveLength(1);
  });

  it("pre-write passes the path and the proposed content to gate and relays a refusal as exit 2", () => {
    fakeShim(`echo "$@" > "${log}"\ncat > "${log}.stdin"\necho "superbrain gate: refused. bad note" >&2\nexit 2`);
    const file = path.join(sb.store, "decisions", "new.md");
    const r = run("pre-write", JSON.stringify({ tool_name: "Write", tool_input: { file_path: file, content: "proposed body" } }));
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("refused. bad note");
    expect(fs.readFileSync(log, "utf8")).toBe(`gate --file ${file}\n`);
    expect(fs.readFileSync(`${log}.stdin`, "utf8")).toBe("proposed body");
  });

  it("pre-write allows the write when gate exits 0", () => {
    fakeShim("cat > /dev/null\nexit 0");
    const r = run("pre-write", JSON.stringify({ tool_name: "Write", tool_input: { file_path: "/x/y.md", content: "c" } }));
    expect(r.status).toBe(0);
  });

  it("pre-write allows the write and says so on one line when gate crashes, or the input is not JSON", () => {
    fakeShim("exit 1");
    const crashed = run("pre-write", JSON.stringify({ tool_name: "Write", tool_input: { file_path: "/x/y.md", content: "c" } }));
    expect(crashed.status).toBe(0);
    expect(crashed.stderr.trim().split("\n")).toHaveLength(1);
    const bad = run("pre-write", "garbage");
    expect(bad.status).toBe(0);
    expect(bad.stderr.trim().split("\n")).toHaveLength(1);
  });

  it("pre-write ignores a call with no file path", () => {
    fakeShim(`echo called > "${log}"`);
    expect(run("pre-write", JSON.stringify({ tool_name: "Write", tool_input: {} })).status).toBe(0);
    expect(fs.existsSync(log)).toBe(false);
  });

  it("subagent stop runs finalise and says nothing to the model when it succeeds", () => {
    fakeShim(`echo "$@" >> "${log}"\necho "catalogue rebuilt: 3 notes"`);
    const input = JSON.stringify({ hook_event_name: "SubagentStop", agent_type: "superbrain-librarian", session_id: "s1" });
    for (let i = 0; i < 2; i++) {
      const r = run("subagent-stop", input);
      expect(r.status).toBe(0);
      expect(r.stdout).toBe("");
    }
    expect(fs.readFileSync(log, "utf8")).toBe("finalise\nfinalise\n");
  });

  it("subagent stop ignores another agent", () => {
    fakeShim(`echo called > "${log}"`);
    const r = run("subagent-stop", JSON.stringify({ agent_type: "Explore" }));
    expect(r.status).toBe(0);
    expect(fs.existsSync(log)).toBe(false);
  });

  it("subagent stop returns finalise's errors once for the same report in a session, and exits 0", () => {
    fakeShim(`echo "1 error: note x"\nexit 1`);
    const input = (id: string) => JSON.stringify({ agent_type: "superbrain-librarian", session_id: id });
    const first = run("subagent-stop", input("s1"));
    expect(first.status).toBe(0);
    const out = JSON.parse(first.stdout);
    expect(out.hookSpecificOutput.hookEventName).toBe("SubagentStop");
    expect(out.hookSpecificOutput.additionalContext).toContain("1 error: note x");
    const again = run("subagent-stop", input("s1"));
    expect(again.status).toBe(0);
    expect(again.stdout).toBe("");
    expect(JSON.parse(run("subagent-stop", input("s2")).stdout).hookSpecificOutput.additionalContext).toContain("1 error: note x");
    fakeShim(`echo "2 errors: note x, note y"\nexit 1`);
    expect(JSON.parse(run("subagent-stop", input("s1")).stdout).hookSpecificOutput.additionalContext).toContain("2 errors");
  });

  it("uninstall removes the record of reports already given", () => {
    fakeShim(`echo "1 error: note x"\nexit 1`);
    run("subagent-stop", JSON.stringify({ agent_type: "superbrain-librarian", session_id: "s1" }));
    expect(fs.readdirSync(path.join(sb.home, "hooks")).some((f) => f.includes("finalise"))).toBe(true);
    claudeCode.uninstall(ctxFor("user"));
    expect(fs.existsSync(path.join(sb.home, "hooks"))).toBe(false);
  });
});
