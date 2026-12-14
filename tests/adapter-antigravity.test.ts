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
        expect(agent.startsWith("---\ndescription: ")).toBe(true);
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
        const entries = () =>
          (JSON.parse(fs.readFileSync(path.join(sb.home, "installed.json"), "utf8")).entries as { path: string; kind: string }[])
            .map((e) => `${e.kind} ${e.path}`)
            .sort();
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

  it("plans no hook files and says hooks are left out", () => {
    const plan = antigravity.plan(ctxFor("user", true));
    expect(plan.files.some((f) => f.path.includes("hooks"))).toBe(false);
    expect(plan.notes.join(" ")).toMatch(/hooks/);
  });
});
