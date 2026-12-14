import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { codex } from "../src/adapters/codex/index.js";
import { BLOCK_START } from "../src/adapters/shared.js";
import type { AdapterContext } from "../src/adapters/types.js";
import { resolvePaths } from "../src/core/paths.js";
import { installWith } from "../src/commands/install.js";
import { commandContext } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(() => {
  sb = sandbox();
  fs.mkdirSync(path.join(sb.root, "project"), { recursive: true });
});
afterEach(() => sb?.cleanup());

const ctxFor = (scope: "user" | "project", dryRun = false): AdapterContext => ({
  scope,
  paths: resolvePaths(sb.env),
  userHome: sb.userHome,
  projectDir: path.join(sb.root, "project"),
  env: sb.env,
  dryRun,
  out: () => {},
  err: () => {},
});

const SKILLS = ["superbrain-capture", "superbrain-close", "superbrain-curate", "superbrain-recall", "superbrain-rollup"];

function snapshot(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out[path.relative(dir, p)] = fs.readFileSync(p, "utf8");
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return out;
}

describe("codex adapter", () => {
  it("is implemented", () => {
    expect(codex.implemented).toBe(true);
  });

  it("detects the .codex folder in either scope", () => {
    const probe = { userHome: sb.userHome, projectDir: path.join(sb.root, "project"), env: sb.env };
    expect(codex.detect(probe)).toBe(false);
    fs.mkdirSync(path.join(sb.userHome, ".codex"));
    expect(codex.detect(probe)).toBe(true);
    fs.rmSync(path.join(sb.userHome, ".codex"), { recursive: true });
    fs.mkdirSync(path.join(sb.root, "project", ".codex"));
    expect(codex.detect(probe)).toBe(true);
  });

  it("installs skills, charter and the contract for the user scope", () => {
    const ctx = ctxFor("user");
    codex.install(ctx);
    for (const s of SKILLS) expect(fs.existsSync(path.join(sb.userHome, ".agents", "skills", s, "SKILL.md"))).toBe(true);
    const charter = path.join(sb.home, "librarian", "charter.md");
    expect(fs.readFileSync(charter, "utf8")).not.toMatch(/\{\{/);
    const agents = fs.readFileSync(path.join(sb.userHome, ".codex", "AGENTS.md"), "utf8");
    expect(agents).toContain(BLOCK_START);
    expect(agents).toContain(`read the Librarian's charter at \`${charter}\``);
    expect(agents).not.toMatch(/\{\{/);
    const skill = fs.readFileSync(path.join(sb.userHome, ".agents", "skills", "superbrain-capture", "SKILL.md"), "utf8");
    expect(skill).toContain(charter);
    expect(fs.existsSync(path.join(sb.userHome, ".codex", "agents"))).toBe(false);
  });

  it("installs into the project for the project scope", () => {
    codex.install(ctxFor("project"));
    const proj = path.join(sb.root, "project");
    for (const s of SKILLS) expect(fs.existsSync(path.join(proj, ".agents", "skills", s, "SKILL.md"))).toBe(true);
    expect(fs.readFileSync(path.join(proj, "AGENTS.md"), "utf8")).toContain(BLOCK_START);
    expect(fs.existsSync(path.join(sb.home, "librarian", "charter.md"))).toBe(true);
    expect(fs.existsSync(path.join(sb.userHome, ".agents"))).toBe(false);
  });

  it("writes the block into AGENTS.override.md when that file exists", () => {
    const dir = path.join(sb.userHome, ".codex");
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "AGENTS.override.md"), "mine\n");
    const ctx = ctxFor("user");
    expect(codex.plan(ctx).blocks[0].path).toBe(path.join(dir, "AGENTS.override.md"));
    codex.install(ctx);
    expect(fs.readFileSync(path.join(dir, "AGENTS.override.md"), "utf8")).toContain(BLOCK_START);
    expect(fs.existsSync(path.join(dir, "AGENTS.md"))).toBe(false);
  });

  it("plan returns exactly what install writes, and dry run writes nothing", () => {
    const plan = codex.plan(ctxFor("user", true));
    codex.install(ctxFor("user", true));
    expect(fs.existsSync(sb.userHome + "/.agents")).toBe(false);
    expect(fs.existsSync(path.join(sb.home, "librarian"))).toBe(false);
    codex.install(ctxFor("user"));
    for (const f of plan.files) expect(fs.readFileSync(f.path, "utf8")).toBe(f.content);
    for (const b of plan.blocks) expect(fs.readFileSync(b.path, "utf8")).toContain(b.text.trim());
    const written = [
      ...Object.keys(snapshot(sb.userHome)).map((r) => path.join(sb.userHome, r)),
      ...Object.keys(snapshot(path.join(sb.home, "backups"))).map((r) => path.join(sb.home, "backups", r)),
      path.join(sb.home, "librarian", "charter.md"),
      ...Object.keys(snapshot(path.join(sb.home, "hooks"))).map((r) => path.join(sb.home, "hooks", r)),
    ];
    expect(Object.keys(snapshot(path.join(sb.home, "librarian")))).toEqual(["charter.md"]);
    const planned = [...plan.files.map((f) => f.path), ...plan.blocks.map((b) => b.path)];
    expect(written.sort()).toEqual(planned.sort());
  });

  it("is idempotent", () => {
    codex.install(ctxFor("user"));
    const first = snapshot(sb.root);
    codex.install(ctxFor("user"));
    expect(snapshot(sb.root)).toEqual(first);
    const agents = fs.readFileSync(path.join(sb.userHome, ".codex", "AGENTS.md"), "utf8");
    expect(agents.split(BLOCK_START).length).toBe(2);
  });

  it("uninstall restores the user's own AGENTS.md byte for byte and removes what it made", () => {
    const dir = path.join(sb.userHome, ".codex");
    fs.mkdirSync(dir);
    const mine = "# My rules\n\nBe brief.\n";
    fs.writeFileSync(path.join(dir, "AGENTS.md"), mine);
    fs.mkdirSync(path.join(sb.userHome, ".agents", "skills", "other"), { recursive: true });
    fs.writeFileSync(path.join(sb.userHome, ".agents", "skills", "other", "SKILL.md"), "x");
    codex.install(ctxFor("user"));
    codex.install(ctxFor("user"));
    codex.uninstall(ctxFor("user"));
    expect(fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8")).toBe(mine);
    expect(fs.existsSync(path.join(sb.home, "librarian", "charter.md"))).toBe(false);
    expect(Object.keys(snapshot(path.join(sb.userHome, ".agents")))).toEqual(["skills/other/SKILL.md"]);
  });

  it("uninstall removes an AGENTS.md it created", () => {
    codex.install(ctxFor("user"));
    codex.uninstall(ctxFor("user"));
    expect(fs.existsSync(path.join(sb.userHome, ".codex", "AGENTS.md"))).toBe(false);
  });

  it("installs through the install command", async () => {
    const c = commandContext(sb);
    const code = await installWith(c, [codex], { scope: "user", dryRun: false });
    expect(code).toBe(0);
    expect(c.buf.out).toContain("codex: installed");
  });
});

const hooksFile = (scope: "user" | "project") =>
  scope === "user" ? path.join(sb.userHome, ".codex", "hooks.json") : path.join(sb.root, "project", ".codex", "hooks.json");
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
const script = () => path.join(sb.home, "hooks", "codex-session-start.mjs");

describe.each<"user" | "project">(["user", "project"])("codex adapter hooks, %s scope", (scope) => {
  it("writes the session start wrapper and merges one entry into hooks.json", () => {
    codex.install(ctxFor(scope));
    expect(fs.readFileSync(script(), "utf8")).toContain("session");
    expect(readJson(hooksFile(scope))).toEqual({
      hooks: { SessionStart: [{ matcher: "startup|resume", hooks: [{ type: "command", command: `node '${script()}'` }] }] },
    });
    expect(fs.existsSync(path.join(sb.userHome, ".codex", "config.toml"))).toBe(false);
  });

  it("plan lists the wrapper and install writes exactly the planned files", () => {
    const plan = codex.plan(ctxFor(scope, true));
    expect(plan.files.map((f) => f.path)).toContain(script());
    expect(plan.notes.join("\n")).toContain(hooksFile(scope));
    codex.install(ctxFor(scope));
    for (const f of plan.files) expect(fs.readFileSync(f.path, "utf8")).toBe(f.content);
  });

  it("a second install changes nothing, including installed.json", () => {
    codex.install(ctxFor(scope));
    const first = snapshot(sb.root);
    codex.install(ctxFor(scope));
    expect(snapshot(sb.root)).toEqual(first);
  });

  it("keeps the user's own hooks and uninstall restores the file byte for byte", () => {
    fs.mkdirSync(path.dirname(hooksFile(scope)), { recursive: true });
    const mine = {
      description: "mine",
      hooks: {
        SessionStart: [{ matcher: "compact", hooks: [{ type: "command", command: "echo mine" }] }],
        Stop: [{ hooks: [{ type: "command", command: "echo stop" }] }],
      },
    };
    const text = `${JSON.stringify(mine, null, 4)}\n`;
    fs.writeFileSync(hooksFile(scope), text);
    codex.install(ctxFor(scope));
    const merged = readJson(hooksFile(scope));
    expect(merged.hooks.SessionStart).toHaveLength(2);
    expect(merged.hooks.SessionStart[0]).toEqual(mine.hooks.SessionStart[0]);
    expect(merged.hooks.Stop).toEqual(mine.hooks.Stop);
    codex.uninstall(ctxFor(scope));
    expect(fs.readFileSync(hooksFile(scope), "utf8")).toBe(text);
    expect(fs.existsSync(script())).toBe(false);
  });

  it("uninstall removes a hooks.json it created, and leaves a user hook in the same group", () => {
    codex.install(ctxFor(scope));
    codex.uninstall(ctxFor(scope));
    expect(fs.existsSync(hooksFile(scope))).toBe(false);
    fs.mkdirSync(path.dirname(hooksFile(scope)), { recursive: true });
    const shared = { hooks: { SessionStart: [{ matcher: "startup|resume", hooks: [{ type: "command", command: "echo mine" }] }] } };
    fs.writeFileSync(hooksFile(scope), JSON.stringify(shared));
    codex.install(ctxFor(scope));
    codex.uninstall(ctxFor(scope));
    expect(readJson(hooksFile(scope))).toEqual(shared);
  });

  it("refuses to touch an unparseable hooks.json and writes nothing", () => {
    fs.mkdirSync(path.dirname(hooksFile(scope)), { recursive: true });
    fs.writeFileSync(hooksFile(scope), "{ nope");
    expect(() => codex.install(ctxFor(scope))).toThrow(/not valid JSON/);
    expect(fs.readFileSync(hooksFile(scope), "utf8")).toBe("{ nope");
    expect(fs.existsSync(script())).toBe(false);
    expect(fs.existsSync(path.join(sb.home, "installed.json"))).toBe(false);
  });

  it("dry run writes nothing", () => {
    codex.install(ctxFor(scope, true));
    expect(fs.existsSync(hooksFile(scope))).toBe(false);
  });
});

describe("codex adapter: uninstall from another working folder", () => {
  it("removes the entry from a project hooks.json merged from a different folder", () => {
    codex.install(ctxFor("project"));
    const elsewhere = { ...ctxFor("project"), projectDir: path.join(sb.root, "elsewhere") };
    codex.uninstall(elsewhere);
    expect(fs.existsSync(hooksFile("project"))).toBe(false);
  });
});

describe("codex session start wrapper", () => {
  let log: string;
  const fakeShim = (body: string) => {
    fs.mkdirSync(path.join(sb.home, "bin"), { recursive: true });
    fs.writeFileSync(path.join(sb.home, "bin", "superbrain"), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  };
  const run = (stdin: string) => spawnSync("node", [script()], { input: stdin, encoding: "utf8", env: sb.env });
  beforeEach(() => {
    codex.install(ctxFor("user"));
    log = path.join(sb.root, "calls.log");
  });

  it("opens the session with the harness's id and answers with the documented envelope", () => {
    fakeShim(`echo "$@" >> "${log}"\necho "session s-1 /x"\necho "1 earlier session was closed as ended unclosed"\necho "digest line"`);
    const r = run(JSON.stringify({ session_id: "abc-123", hook_event_name: "SessionStart" }));
    expect(r.status).toBe(0);
    expect(fs.readFileSync(log, "utf8")).toBe("session open --id abc-123\n");
    const out = JSON.parse(r.stdout);
    expect(out.hookSpecificOutput.hookEventName).toBe("SessionStart");
    expect(out.hookSpecificOutput.additionalContext).toBe("session s-1 /x\n1 earlier session was closed as ended unclosed\ndigest line");
  });

  it("trims whole digest lines from the end to about 9,000 characters, keeps the session and closed-earlier lines and says so", () => {
    fakeShim(
      `echo "session s-1 /x"\necho "1 earlier session was closed as ended unclosed"\nnode -e 'for (let i = 0; i < 400; i++) console.log("digest " + String(i).padStart(3, "0") + " " + "z".repeat(40))'`,
    );
    const ctx = JSON.parse(run("{}").stdout).hookSpecificOutput.additionalContext as string;
    expect(ctx.length).toBeLessThanOrEqual(9000);
    const lines = ctx.split("\n");
    expect(lines[0]).toBe("session s-1 /x");
    expect(lines[1]).toBe("1 earlier session was closed as ended unclosed");
    expect(lines[2]).toBe(`digest 000 ${"z".repeat(40)}`);
    expect(lines.at(-1)).toMatch(/^\[superbrain: .*trimmed/);
    const kept = lines.slice(0, -1).filter((l) => l.startsWith("digest "));
    expect(kept.at(-1)).toBe(`digest ${String(kept.length - 1).padStart(3, "0")} ${"z".repeat(40)}`);
    expect(kept.length).toBeLessThan(400);
  });

  it("passes a short digest through untrimmed", () => {
    fakeShim(`echo "session s-1 /x"\necho "digest"`);
    const ctx = JSON.parse(run("{}").stdout).hookSpecificOutput.additionalContext as string;
    expect(ctx).toBe("session s-1 /x\ndigest");
  });

  it("exits 0 with one line and no output when the shim fails or the input is not JSON", () => {
    fakeShim(`echo broken >&2\nexit 3`);
    const r = run("garbage");
    expect(r.status).toBe(0);
    expect(r.stdout).toBe("");
    expect(r.stderr.trim().split("\n")).toHaveLength(1);
    expect(r.stderr).toContain("superbrain");
  });

  it("exits 0 with one line when the shim is missing", () => {
    const r = run("{}");
    expect(r.status).toBe(0);
    expect(r.stderr.trim().split("\n")).toHaveLength(1);
  });
});
