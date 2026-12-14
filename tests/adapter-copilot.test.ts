import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { copilot } from "../src/adapters/copilot/index.js";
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

const roots = (scope: Scope) =>
  scope === "user"
    ? { base: path.join(sb.userHome, ".copilot"), instructions: path.join(sb.userHome, ".copilot", "copilot-instructions.md") }
    : { base: path.join(project, ".github"), instructions: path.join(project, ".github", "copilot-instructions.md") };

const SKILLS = ["superbrain-capture", "superbrain-close", "superbrain-curate", "superbrain-recall", "superbrain-rollup"];

describe("copilot adapter", () => {
  it("is implemented", () => {
    expect(copilot.id).toBe("copilot");
    expect(copilot.implemented).toBe(true);
  });

  it("detects the configuration folder in each scope", () => {
    const probe = { userHome: sb.userHome, projectDir: project, env: sb.env };
    expect(copilot.detect(probe)).toBe(false);
    fs.mkdirSync(path.join(sb.userHome, ".copilot"));
    expect(copilot.detect(probe)).toBe(true);
    fs.rmSync(path.join(sb.userHome, ".copilot"), { recursive: true });
    fs.mkdirSync(path.join(project, ".github"));
    expect(copilot.detect(probe)).toBe(true);
  });

  for (const scope of ["user", "project"] as const) {
    describe(`${scope} scope`, () => {
      it("installs the five skills, the agent file and the contract block", () => {
        const r = roots(scope);
        copilot.install(ctxFor(scope));
        for (const s of SKILLS) expect(fs.existsSync(path.join(r.base, "skills", s, "SKILL.md"))).toBe(true);
        const agent = fs.readFileSync(path.join(r.base, "agents", "librarian.agent.md"), "utf8");
        expect(agent.startsWith("---\ndescription: ")).toBe(true);
        expect(agent).toContain("You are the Librarian");
        expect(agent).not.toMatch(/\{\{/);
        const instructions = fs.readFileSync(r.instructions, "utf8");
        expect(instructions).toContain("superbrain:start");
        expect(instructions).toContain("`librarian` agent");
        expect(instructions).toContain(sb.home);
        expect(instructions).not.toMatch(/\{\{/);
        const skill = fs.readFileSync(path.join(r.base, "skills", "superbrain-capture", "SKILL.md"), "utf8");
        expect(skill).toContain(path.join(r.base, "agents", "librarian.agent.md"));
      });

      it("plan lists exactly what install writes", () => {
        const r = roots(scope);
        const plan = copilot.plan(ctxFor(scope));
        copilot.install(ctxFor(scope));
        for (const f of plan.files) expect(fs.readFileSync(f.path, "utf8")).toBe(f.content);
        expect(plan.blocks.map((b) => b.path)).toEqual([r.instructions]);
        const written = fs.readdirSync(r.base, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
        expect(written.filter((w) => w !== r.instructions).sort()).toEqual(plan.files.map((f) => f.path).sort());
      });

      it("a second install changes nothing", () => {
        const r = roots(scope);
        copilot.install(ctxFor(scope));
        const snapshot = (): Record<string, string> =>
          Object.fromEntries(
            fs
              .readdirSync(r.base, { recursive: true, withFileTypes: true })
              .filter((e) => e.isFile())
              .map((e) => [path.join(e.parentPath, e.name), fs.readFileSync(path.join(e.parentPath, e.name), "utf8")]),
          );
        const first = snapshot();
        const entries = () => (JSON.parse(fs.readFileSync(path.join(sb.home, "installed.json"), "utf8")).entries as unknown[]).map((e) => JSON.stringify(e)).sort();
        const manifest = entries();
        copilot.install(ctxFor(scope));
        expect(snapshot()).toEqual(first);
        expect(entries()).toEqual(manifest);
      });

      it("dry run writes nothing", () => {
        copilot.install(ctxFor(scope, true));
        expect(fs.existsSync(roots(scope).base)).toBe(false);
        expect(fs.existsSync(sb.home)).toBe(false);
      });

      it("uninstall removes the files and a created instruction file", () => {
        const r = roots(scope);
        copilot.install(ctxFor(scope));
        copilot.uninstall(ctxFor(scope));
        expect(fs.existsSync(r.instructions)).toBe(false);
        expect(fs.existsSync(path.join(r.base, "agents", "librarian.agent.md"))).toBe(false);
        expect(fs.existsSync(path.join(r.base, "skills", "superbrain-capture"))).toBe(false);
      });

      it("uninstall restores the user's own instruction file byte for byte", () => {
        const r = roots(scope);
        fs.mkdirSync(path.dirname(r.instructions), { recursive: true });
        const mine = "# My rules\n\nUse tabs.\n";
        fs.writeFileSync(r.instructions, mine);
        fs.mkdirSync(path.join(r.base, "skills", "my-skill"), { recursive: true });
        fs.writeFileSync(path.join(r.base, "skills", "my-skill", "SKILL.md"), "mine");
        copilot.install(ctxFor(scope));
        expect(fs.readFileSync(r.instructions, "utf8")).toContain("Use tabs.");
        copilot.uninstall(ctxFor(scope));
        expect(fs.readFileSync(r.instructions, "utf8")).toBe(mine);
        expect(fs.readFileSync(path.join(r.base, "skills", "my-skill", "SKILL.md"), "utf8")).toBe("mine");
      });
    });
  }

  it("installs no hook files", () => {
    copilot.install(ctxFor("user"));
    expect(fs.existsSync(path.join(sb.userHome, ".copilot", "hooks"))).toBe(false);
    expect(fs.existsSync(path.join(sb.home, "hooks"))).toBe(false);
  });

  it("works through the install command", async () => {
    const r = await cli(sb, ["install", "--harness", "copilot"]);
    expect(r.code).toBe(0);
    expect(fs.existsSync(path.join(sb.userHome, ".copilot", "agents", "librarian.agent.md"))).toBe(true);
    const u = await cli(sb, ["uninstall", "--harness", "copilot"]);
    expect(u.code).toBe(0);
    expect(fs.existsSync(path.join(sb.userHome, ".copilot", "agents", "librarian.agent.md"))).toBe(false);
  });
});
