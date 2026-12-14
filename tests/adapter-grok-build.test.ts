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
    expect(text).toContain("`librarian` subagent");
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
      const planned = [...plan.files.map((f) => f.path), ...plan.blocks.map((b) => b.path)].sort();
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
