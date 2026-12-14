import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adapters, findAdapter } from "../src/adapters/index.js";
import { readSkills } from "../src/adapters/shared.js";
import type { AdapterContext, Scope } from "../src/adapters/types.js";
import { resolvePaths } from "../src/core/paths.js";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
let project: string;
beforeEach(() => {
  sb = sandbox();
  project = path.join(sb.root, "project");
  fs.mkdirSync(project, { recursive: true });
});
afterEach(() => {
  vi.restoreAllMocks();
  sb?.cleanup();
});

const generic = findAdapter("generic")!;
const ctxFor = (scope: Scope, dryRun = false): AdapterContext => ({
  scope,
  paths: resolvePaths(sb.env),
  userHome: sb.userHome,
  projectDir: project,
  env: sb.env,
  dryRun,
});
const silence = () => vi.spyOn(process.stdout, "write").mockImplementation(() => true);
const skillNames = () => readSkills(sb.env).map((s) => s.name);

describe("generic adapter", () => {
  it("is implemented and never detected", () => {
    fs.writeFileSync(path.join(project, "AGENTS.md"), "x");
    fs.mkdirSync(path.join(sb.userHome, ".agents"));
    expect(generic.implemented).toBe(true);
    expect(generic.detect({ userHome: sb.userHome, projectDir: project, env: sb.env })).toBe(false);
    expect(adapters.filter((a) => a.detect({ userHome: sb.userHome, projectDir: project, env: sb.env })).map((a) => a.id)).not.toContain("generic");
  });

  it("project scope: block in AGENTS.md, skills in .agents/skills, charter in the home", () => {
    const ctx = ctxFor("project");
    generic.install(ctx);
    const agents = fs.readFileSync(path.join(project, "AGENTS.md"), "utf8");
    const charter = path.join(sb.home, "librarian", "charter.md");
    expect(agents).toContain("superbrain:start");
    expect(agents).toContain(`read the Librarian's charter at \`${charter}\``);
    expect(agents).toContain(ctx.paths.shim);
    expect(agents).not.toMatch(/\{\{/);
    expect(fs.readFileSync(charter, "utf8")).toContain(sb.store);
    expect(skillNames()).toHaveLength(5);
    for (const n of skillNames()) {
      const skill = fs.readFileSync(path.join(project, ".agents", "skills", n, "SKILL.md"), "utf8");
      expect(skill).toContain(`name: ${n}`);
      expect(skill).not.toMatch(/\{\{/);
    }
    expect(fs.existsSync(path.join(project, ".claude"))).toBe(false);
  });

  it("user scope: skills in ~/.agents/skills, charter and instruction file in the home, nothing in the project", () => {
    const out = silence();
    generic.install(ctxFor("user"));
    for (const n of skillNames()) expect(fs.existsSync(path.join(sb.userHome, ".agents", "skills", n, "SKILL.md"))).toBe(true);
    expect(fs.existsSync(path.join(sb.home, "librarian", "charter.md"))).toBe(true);
    const contract = fs.readFileSync(path.join(sb.home, "instructions", "driving-contract.md"), "utf8");
    expect(contract).toContain("## Memory (SuperBrain)");
    expect(contract).not.toMatch(/\{\{|superbrain:start/);
    expect(fs.readdirSync(project)).toEqual([]);
    const printed = out.mock.calls.map((c) => String(c[0])).join("");
    expect(printed).toContain("## Memory (SuperBrain)");
    expect(printed).toContain(path.join(sb.home, "instructions", "driving-contract.md"));
    expect(printed).toMatch(/paste/i);
  });

  it("plan lists exactly what install writes, for both scopes", () => {
    silence();
    for (const scope of ["project", "user"] as const) {
      const plan = generic.plan(ctxFor(scope, true));
      expect(fs.existsSync(path.join(sb.home, "librarian"))).toBe(false);
      generic.install(ctxFor(scope));
      for (const f of plan.files) expect(fs.readFileSync(f.path, "utf8")).toBe(f.content);
      for (const b of plan.blocks) expect(fs.readFileSync(b.path, "utf8")).toContain(b.text.trim());
      expect(plan.files.length).toBeGreaterThanOrEqual(6);
      expect(plan.blocks.length).toBe(scope === "project" ? 1 : 0);
      generic.uninstall(ctxFor(scope));
    }
  });

  it("a second install changes nothing", () => {
    silence();
    generic.install(ctxFor("project"));
    const snap = () => fs.readdirSync(project, { recursive: true }).map(String).sort().map((f) => [f, fs.statSync(path.join(project, f)).isFile() ? fs.readFileSync(path.join(project, f), "utf8") : ""]);
    const before = snap();
    generic.install(ctxFor("project"));
    expect(snap()).toEqual(before);
    const text = fs.readFileSync(path.join(project, "AGENTS.md"), "utf8");
    expect(text.split("superbrain:start")).toHaveLength(2);
  });

  it("uninstall restores an AGENTS.md the user owns and removes what it added", () => {
    const original = "# My project\n\nRules of mine.\n";
    fs.writeFileSync(path.join(project, "AGENTS.md"), original);
    generic.install(ctxFor("project"));
    expect(fs.readFileSync(path.join(project, "AGENTS.md"), "utf8")).not.toBe(original);
    generic.uninstall(ctxFor("project"));
    expect(fs.readFileSync(path.join(project, "AGENTS.md"), "utf8")).toBe(original);
    expect(fs.existsSync(path.join(project, ".agents"))).toBe(false);
    expect(fs.existsSync(path.join(sb.home, "librarian", "charter.md"))).toBe(false);
  });

  it("uninstall removes an AGENTS.md it created", () => {
    generic.install(ctxFor("project"));
    generic.uninstall(ctxFor("project"));
    expect(fs.existsSync(path.join(project, "AGENTS.md"))).toBe(false);
  });

  it("dry run writes nothing", () => {
    generic.install(ctxFor("project", true));
    expect(fs.readdirSync(project)).toEqual([]);
    expect(fs.existsSync(sb.home)).toBe(false);
  });

  it("is chosen by name and dry-run prints its plan through the CLI", async () => {
    const r = await cli(sb, ["install", "--harness", "generic", "--scope", "project", "--dry-run"], { cwd: project });
    expect(r.code).toBe(0);
    expect(r.out).toContain(path.join(project, "AGENTS.md"));
    expect(r.out).toContain(path.join(project, ".agents", "skills", "superbrain-recall", "SKILL.md"));
    const all = await cli(sb, ["install", "--all", "--scope", "project", "--dry-run"], { cwd: project });
    expect(all.out).not.toContain("generic:");
  });
});
