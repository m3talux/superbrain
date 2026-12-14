import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { opencode } from "../src/adapters/opencode/index.js";
import type { AdapterContext, Scope } from "../src/adapters/types.js";
import { readManifest } from "../src/core/manifest.js";
import { resolvePaths } from "../src/core/paths.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(() => {
  sb = sandbox();
});
afterEach(() => sb?.cleanup());

const SKILLS = ["superbrain-capture", "superbrain-close", "superbrain-curate", "superbrain-recall", "superbrain-rollup"];

function ctx(scope: Scope, dryRun = false): AdapterContext {
  const projectDir = path.join(sb.root, "proj");
  fs.mkdirSync(projectDir, { recursive: true });
  return { scope, paths: resolvePaths(sb.env), userHome: sb.userHome, projectDir, env: sb.env, dryRun, out: () => {}, err: () => {} };
}

function roots(scope: Scope) {
  const base = scope === "user" ? path.join(sb.userHome, ".config", "opencode") : path.join(sb.root, "proj", ".opencode");
  return {
    agent: path.join(base, "agents", "librarian.md"),
    skills: scope === "user" ? path.join(base, "skills") : path.join(sb.root, "proj", ".agents", "skills"),
    instructions: scope === "user" ? path.join(base, "AGENTS.md") : path.join(sb.root, "proj", "AGENTS.md"),
  };
}

function tree(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { recursive: true }).map(String).sort();
}

describe("opencode adapter", () => {
  it("is implemented and detects the configuration folder per scope", () => {
    expect(opencode.implemented).toBe(true);
    const probe = { userHome: sb.userHome, projectDir: path.join(sb.root, "proj"), env: sb.env };
    expect(opencode.detect(probe)).toBe(false);
    fs.mkdirSync(path.join(sb.userHome, ".config", "opencode"), { recursive: true });
    expect(opencode.detect(probe)).toBe(true);
  });

  for (const scope of ["user", "project"] as const) {
    describe(`${scope} scope`, () => {
      it("installs the agent, five skills and the driving contract", () => {
        const c = ctx(scope);
        opencode.install(c);
        const r = roots(scope);
        const agent = fs.readFileSync(r.agent, "utf8");
        expect(agent).toMatch(/^---\ndescription: .+\nmode: subagent\n---\n/);
        expect(agent.split("\n")[1].slice("description: ".length)).not.toMatch(/: |#/);
        expect(agent).toContain("The Librarian");
        expect(agent).not.toMatch(/\{\{/);
        for (const s of SKILLS) {
          const skill = fs.readFileSync(path.join(r.skills, s, "SKILL.md"), "utf8");
          expect(skill).toContain(`name: ${s}`);
          expect(skill).toContain(scope === "user" ? r.agent : path.join(sb.home, "librarian", "charter.md"));
        }
        const instr = fs.readFileSync(r.instructions, "utf8");
        expect(instr).toContain("<!-- superbrain:start -->");
        expect(instr).not.toMatch(/\{\{/);
        expect(instr).toContain("`librarian` subagent by name");
        expect(instr).toContain(c.paths.shim);
      });

      it("plan returns exactly what install writes", () => {
        const plan = opencode.plan(ctx(scope, true));
        expect(tree(sb.home)).toEqual([]);
        opencode.install(ctx(scope));
        const manifest = readManifest(resolvePaths(sb.env)).entries.filter((e) => e.harness === "opencode");
        const files = manifest.filter((e) => e.kind === "file").map((e) => e.path).sort();
        expect(plan.files.map((f) => f.path).sort()).toEqual(files);
        for (const f of plan.files) expect(fs.readFileSync(f.path, "utf8")).toBe(f.content);
        const blocks = manifest.filter((e) => e.kind === "block").map((e) => e.path);
        expect(plan.blocks.map((b) => b.path)).toEqual(blocks);
        for (const b of plan.blocks) expect(fs.readFileSync(b.path, "utf8")).toContain(b.text);
      });

      it("writes nothing under dry run", () => {
        opencode.install(ctx(scope, true));
        expect(fs.existsSync(roots(scope).agent)).toBe(false);
        expect(fs.existsSync(path.join(sb.home, "installed.json"))).toBe(false);
      });

      it("a second install changes nothing", () => {
        opencode.install(ctx(scope));
        const r = roots(scope);
        const before = [fs.readFileSync(r.agent, "utf8"), fs.readFileSync(r.instructions, "utf8")];
        const entries = () => readManifest(resolvePaths(sb.env)).entries.map((e) => JSON.stringify(e)).sort();
        const manifest = entries();
        opencode.install(ctx(scope));
        expect([fs.readFileSync(r.agent, "utf8"), fs.readFileSync(r.instructions, "utf8")]).toEqual(before);
        expect(entries()).toEqual(manifest);
      });

      it("uninstall restores the user's instruction file byte for byte and removes the rest", () => {
        const r = roots(scope);
        fs.mkdirSync(path.dirname(r.instructions), { recursive: true });
        const mine = "# My rules\n\nBe brief.\n";
        fs.writeFileSync(r.instructions, mine);
        opencode.install(ctx(scope));
        opencode.uninstall(ctx(scope));
        expect(fs.readFileSync(r.instructions, "utf8")).toBe(mine);
        expect(fs.existsSync(r.agent)).toBe(false);
        expect(tree(r.skills)).toEqual([]);
      });

      it("uninstall removes an instruction file the installer created", () => {
        opencode.install(ctx(scope));
        opencode.uninstall(ctx(scope));
        expect(fs.existsSync(roots(scope).instructions)).toBe(false);
      });
    });
  }

  it("refuses to overwrite an agent file the user wrote", () => {
    const r = roots("user");
    fs.mkdirSync(path.dirname(r.agent), { recursive: true });
    fs.writeFileSync(r.agent, "mine\n");
    expect(() => opencode.install(ctx("user"))).toThrow(/unmanaged/);
    expect(fs.readFileSync(r.agent, "utf8")).toBe("mine\n");
  });
});
