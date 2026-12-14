import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { antigravity } from "../src/adapters/antigravity/index.js";
import { findAdapter } from "../src/adapters/index.js";
import { BLOCK_END, BLOCK_START } from "../src/adapters/shared.js";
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

const LAYOUT: Record<Scope, () => { skills: string; agent: string; instruction: string }> = {
  user: () => ({
    skills: path.join(sb.userHome, ".gemini", "config", "skills"),
    agent: path.join(sb.userHome, ".gemini", "config", "agents", "librarian.md"),
    instruction: path.join(sb.userHome, ".gemini", "AGENTS.md"),
  }),
  project: () => ({
    skills: path.join(project, ".agents", "skills"),
    agent: path.join(project, ".agents", "agents", "librarian.md"),
    instruction: path.join(project, "AGENTS.md"),
  }),
};

const snapshot = (root: string): Record<string, string> => {
  const out: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else out[path.relative(root, p)] = fs.readFileSync(p, "utf8");
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out;
};

describe("antigravity adapter", () => {
  it("is registered and implemented", () => {
    expect(findAdapter("antigravity")).toBe(antigravity);
    expect(antigravity.implemented).toBe(true);
  });

  it("detects the user folder and the project folder", () => {
    const probe = { userHome: sb.userHome, projectDir: project, env: sb.env };
    expect(antigravity.detect(probe)).toBe(false);
    fs.mkdirSync(path.join(sb.userHome, ".gemini"));
    expect(antigravity.detect(probe)).toBe(true);
    fs.rmSync(path.join(sb.userHome, ".gemini"), { recursive: true });
    fs.mkdirSync(path.join(project, ".agents", "agents"), { recursive: true });
    expect(antigravity.detect(probe)).toBe(true);
  });

  for (const scope of ["user", "project"] as const) {
    describe(`${scope} scope`, () => {
      it("installs the five skills, the charter as the agent file and the contract block", () => {
        const where = LAYOUT[scope]();
        antigravity.install(ctxFor(scope));
        for (const s of SKILLS) {
          const skill = fs.readFileSync(path.join(where.skills, s, "SKILL.md"), "utf8");
          expect(skill).toContain(`name: ${s}`);
          expect(skill).not.toMatch(/\{\{[A-Z_]+\}\}/);
        }
        const agent = fs.readFileSync(where.agent, "utf8");
        expect(agent.startsWith("---\nname: librarian\ndescription: ")).toBe(true);
        expect(agent).not.toMatch(/\{\{[A-Z_]+\}\}/);
        const instruction = fs.readFileSync(where.instruction, "utf8");
        expect(instruction).toContain(BLOCK_START);
        expect(instruction).toContain(BLOCK_END);
        expect(instruction).toContain(sb.store);
        expect(instruction).toContain("`librarian`");
        expect(instruction).not.toMatch(/\{\{[A-Z_]+\}\}/);
        const skillText = fs.readFileSync(path.join(where.skills, "superbrain-capture", "SKILL.md"), "utf8");
        expect(skillText).toContain(scope === "user" ? where.agent : path.join(sb.home, "librarian", "charter.md"));
      });

      it("plan lists exactly what install writes", () => {
        const plan = antigravity.plan(ctxFor(scope, true));
        const before = snapshot(sb.root);
        antigravity.plan(ctxFor(scope, true));
        expect(snapshot(sb.root)).toEqual(before);
        antigravity.install(ctxFor(scope));
        const written = Object.keys(snapshot(sb.root))
          .map((r) => path.join(sb.root, r))
          .filter((p) => !p.startsWith(sb.home));
        const planned = [...plan.files.map((f) => f.path), ...plan.blocks.map((b) => b.path)].filter((p) => !p.startsWith(sb.home));
        expect([...new Set(planned)].sort()).toEqual(written.sort());
        for (const f of plan.files) expect(fs.readFileSync(f.path, "utf8")).toBe(f.content);
        for (const b of plan.blocks) expect(fs.readFileSync(b.path, "utf8")).toContain(b.text.trim());
      });

      it("a second install changes nothing", () => {
        const harnessFiles = () => {
          const all = snapshot(sb.root);
          return Object.fromEntries(Object.entries(all).filter(([k]) => !k.startsWith("sbhome/")));
        };
        const entries = () => fs.readFileSync(path.join(sb.home, "installed.json"), "utf8");
        antigravity.install(ctxFor(scope));
        const first = harnessFiles();
        const recorded = entries();
        antigravity.install(ctxFor(scope));
        expect(harnessFiles()).toEqual(first);
        expect(entries()).toEqual(recorded);
        const instruction = fs.readFileSync(LAYOUT[scope]().instruction, "utf8");
        expect(instruction.split(BLOCK_START)).toHaveLength(2);
      });

      it("dry run writes nothing", () => {
        antigravity.install(ctxFor(scope, true));
        expect(snapshot(sb.root)).toEqual({});
      });

      it("uninstall restores the user's instruction file byte for byte", () => {
        const where = LAYOUT[scope]();
        fs.mkdirSync(path.dirname(where.instruction), { recursive: true });
        const original = "# My rules\n\nBe brief.\n";
        fs.writeFileSync(where.instruction, original);
        const own = path.join(path.dirname(where.skills), "skills", "my-skill", "SKILL.md");
        fs.mkdirSync(path.dirname(own), { recursive: true });
        fs.writeFileSync(own, "mine");
        antigravity.install(ctxFor(scope));
        expect(fs.readFileSync(where.instruction, "utf8")).not.toBe(original);
        antigravity.uninstall(ctxFor(scope));
        expect(fs.readFileSync(where.instruction, "utf8")).toBe(original);
        expect(fs.existsSync(where.agent)).toBe(false);
        for (const s of SKILLS) expect(fs.existsSync(path.join(where.skills, s))).toBe(false);
        expect(fs.readFileSync(own, "utf8")).toBe("mine");
      });

      it("uninstall removes an instruction file the installer created", () => {
        const where = LAYOUT[scope]();
        antigravity.install(ctxFor(scope));
        antigravity.uninstall(ctxFor(scope));
        expect(fs.existsSync(where.instruction)).toBe(false);
      });

      it("refuses to overwrite an agent file the user wrote", () => {
        const where = LAYOUT[scope]();
        fs.mkdirSync(path.dirname(where.agent), { recursive: true });
        fs.writeFileSync(where.agent, "my own librarian");
        expect(() => antigravity.install(ctxFor(scope))).toThrow(/unmanaged/);
        expect(fs.readFileSync(where.agent, "utf8")).toBe("my own librarian");
      });
    });
  }

  describe("hooks", () => {
    it("installs no Stop hook and no finalise wrapper", () => {
      antigravity.install(ctxFor("project"));
      expect(fs.readFileSync(path.join(project, ".agents", "hooks.json"), "utf8")).not.toMatch(/Stop|PreToolUse/);
      expect(fs.readdirSync(path.join(sb.home, "hooks")).some((f) => f.includes("stop"))).toBe(false);
    });

    const hooksFile = (scope: Scope) =>
      scope === "user" ? path.join(sb.userHome, ".gemini", "config", "hooks.json") : path.join(project, ".agents", "hooks.json");
    const readJson = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
    const script = (name: string) => path.join(sb.home, "hooks", `antigravity-${name}.mjs`);

    for (const scope of ["user", "project"] as const) {
      it(`${scope} scope: writes one managed wrapper, a record and a superbrain group, and leaves the write gate out`, () => {
        antigravity.install(ctxFor(scope));
        expect(fs.readdirSync(path.join(sb.home, "hooks")).sort()).toEqual(["antigravity-hooks-files.json", "antigravity-session-start.mjs"]);
        const hooks = readJson(hooksFile(scope));
        expect(hooks.superbrain.SessionStart).toEqual([{ type: "command", command: `node '${script("session-start")}'` }]);
        expect(Object.keys(hooks.superbrain)).toEqual(["SessionStart"]);
      });

      it(`${scope} scope: plan lists the wrappers and the hooks file with a note`, () => {
        const plan = antigravity.plan(ctxFor(scope, true));
        const paths = plan.files.map((f) => f.path);
        expect(paths).toContain(script("session-start"));
        expect(paths).not.toContain(script("stop"));
        expect(plan.notes.join(" ")).toContain(hooksFile(scope));
        expect(plan.notes.join(" ")).toMatch(/write gate/);
      });

      it(`${scope} scope: install twice leaves hooks and the install record unchanged`, () => {
        antigravity.install(ctxFor(scope));
        const first = fs.readFileSync(hooksFile(scope), "utf8");
        const record = fs.readFileSync(path.join(sb.home, "installed.json"), "utf8");
        antigravity.install(ctxFor(scope));
        expect(fs.readFileSync(hooksFile(scope), "utf8")).toBe(first);
        expect(fs.readFileSync(path.join(sb.home, "installed.json"), "utf8")).toBe(record);
      });

      it(`${scope} scope: keeps the user's own hook groups and uninstall restores the file exactly`, () => {
        const file = hooksFile(scope);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const mine = `{\n    "my-linter": {\n        "PostToolUse": [{ "matcher": "run_command", "hooks": [{ "type": "command", "command": "./lint.sh" }] }]\n    },\n    "session-init": { "SessionStart": [{ "type": "command", "command": "./init.sh" }] }\n}\n`;
        fs.writeFileSync(file, mine);
        antigravity.install(ctxFor(scope));
        const merged = readJson(file);
        expect(merged["my-linter"]).toEqual(JSON.parse(mine)["my-linter"]);
        expect(merged["session-init"]).toEqual(JSON.parse(mine)["session-init"]);
        expect(merged.superbrain.SessionStart).toHaveLength(1);
        antigravity.uninstall(ctxFor(scope));
        expect(readJson(file)).toEqual(JSON.parse(mine));
      });

      it(`${scope} scope: uninstall deletes a hooks file it created and the wrappers`, () => {
        antigravity.install(ctxFor(scope));
        antigravity.uninstall(ctxFor(scope));
        expect(fs.existsSync(hooksFile(scope))).toBe(false);
        expect(fs.existsSync(script("session-start"))).toBe(false);
      });

      it(`${scope} scope: uninstall keeps a superbrain group the user edited`, () => {
        antigravity.install(ctxFor(scope));
        const file = hooksFile(scope);
        const hooks = readJson(file);
        hooks.superbrain.SessionStart.push({ type: "command", command: "./mine.sh" });
        fs.writeFileSync(file, JSON.stringify(hooks, null, 2));
        antigravity.uninstall(ctxFor(scope));
        const left = readJson(file);
        expect(left.superbrain.SessionStart).toEqual([{ type: "command", command: "./mine.sh" }]);
      });

      it(`${scope} scope: an unparsable hooks file is left untouched and install says so`, () => {
        const file = hooksFile(scope);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, "{ not json");
        expect(() => antigravity.install(ctxFor(scope))).toThrow(/not valid JSON/);
        expect(fs.readFileSync(file, "utf8")).toBe("{ not json");
        expect(fs.existsSync(path.join(sb.home, "installed.json"))).toBe(false);
      });
    }

    it("the agent file carries name, description and nothing else, and the contract names invoke_subagent", () => {
      antigravity.install(ctxFor("project"));
      const agent = fs.readFileSync(LAYOUT.project().agent, "utf8");
      const front = /^---\n([\s\S]*?)\n---\n/.exec(agent)![1];
      expect(front.split("\n").map((l) => l.split(":")[0])).toEqual(["name", "description"]);
      expect(front).toContain("name: librarian");
      const instruction = fs.readFileSync(LAYOUT.project().instruction, "utf8");
      expect(instruction).toContain("invoke_subagent");
    });

    describe("wrappers", () => {
      let log: string;
      const fakeShim = (body: string) => {
        fs.mkdirSync(path.join(sb.home, "bin"), { recursive: true });
        fs.writeFileSync(path.join(sb.home, "bin", "superbrain"), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
      };
      const run = (name: string, stdin: string) => spawnSync("node", [script(name)], { input: stdin, encoding: "utf8", env: sb.env });
      beforeEach(() => {
        antigravity.install(ctxFor("user"));
        log = path.join(sb.root, "calls.log");
      });

      it("session start passes conversationId and answers with injectSteps", () => {
        fakeShim(`echo "$@" >> "${log}"\necho "session s-1 opened"\necho "digest line"`);
        const r = run("session-start", JSON.stringify({ hookEventName: "SessionStart", conversationId: "ec33-1" }));
        expect(r.status).toBe(0);
        expect(fs.readFileSync(log, "utf8").trim()).toBe("session open --id ec33-1");
        expect(JSON.parse(r.stdout)).toEqual({ injectSteps: [{ systemMessage: { systemMessage: "session s-1 opened\ndigest line" } }] });
      });

      it("session start trims whole lines from the end to 10000 characters and says so", () => {
        fakeShim(`node -e 'for (let i = 0; i < 400; i++) console.log("line " + String(i).padStart(3, "0") + " " + "x".repeat(40))'`);
        const r = run("session-start", JSON.stringify({ conversationId: "c" }));
        const text: string = JSON.parse(r.stdout).injectSteps[0].systemMessage.systemMessage;
        expect(text.length).toBeLessThanOrEqual(10000);
        const lines = text.split("\n");
        expect(lines[lines.length - 2]).toMatch(/trimmed/);
        expect(lines[lines.length - 1]).toBe("line 399 " + "x".repeat(40));
        expect(lines[0]).toBe("line 000 " + "x".repeat(40));
        for (const l of lines.slice(0, -2)) expect(l).toMatch(/^line \d{3} x{40}$/);
      });

      it("session start with a failing shim exits 0, prints one line on stderr and nothing on stdout", () => {
        fakeShim("echo broken >&2\nexit 3");
        const r = run("session-start", JSON.stringify({ conversationId: "c" }));
        expect(r.status).toBe(0);
        expect(r.stdout).toBe("");
        expect(r.stderr.trim().split("\n")).toHaveLength(1);
        expect(r.stderr).toContain("broken");
      });

      it("session start survives unreadable input", () => {
        fakeShim(`echo "$@" > "${log}"\necho opened`);
        const r = run("session-start", "not json");
        expect(r.status).toBe(0);
        expect(fs.readFileSync(log, "utf8").trim()).toBe("session open");
      });
    });
  });
});
