import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readManifest } from "../src/core/manifest.js";
import { resolvePaths } from "../src/core/paths.js";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
let project: string;
beforeEach(() => {
  sb = sandbox();
  project = path.join(sb.root, "project");
  fs.mkdirSync(project);
  for (const d of [".claude", ".codex", ".copilot", ".cursor", ".gemini", path.join(".config", "opencode")]) fs.mkdirSync(path.join(sb.userHome, d), { recursive: true });
  for (const d of [".claude", ".codex", ".github", ".cursor", ".opencode", path.join(".agents", "agents")]) fs.mkdirSync(path.join(project, d), { recursive: true });
});
afterEach(() => sb?.cleanup());

const SKILLS = ["superbrain-capture", "superbrain-close", "superbrain-curate", "superbrain-recall", "superbrain-rollup"];
const run = (argv: string[]) => cli(sb, argv, { cwd: project });
const skill = (root: string, name = "superbrain-recall") => path.join(root, ".agents", "skills", name, "SKILL.md");
const neutralCharter = () => path.join(sb.home, "librarian", "charter.md");

describe("install --all with every harness present", () => {
  it.each(["user", "project"])("succeeds in %s scope and the shared skill text points at the neutral charter", async (scope) => {
    const r = await run(["install", "--all", "--scope", scope]);
    expect(r.err).toBe("");
    expect(r.code).toBe(0);
    const root = scope === "user" ? sb.userHome : project;
    for (const name of SKILLS) expect(fs.readFileSync(skill(root, name), "utf8")).toContain(neutralCharter());
    expect(fs.existsSync(neutralCharter())).toBe(true);
  });
});

describe("two adapters on one skills folder", () => {
  for (const scope of ["user", "project"] as const) {
    const root = () => (scope === "user" ? sb.userHome : project);
    const complete = () => {
      for (const name of SKILLS) expect(fs.existsSync(skill(root(), name))).toBe(true);
      expect(fs.existsSync(neutralCharter())).toBe(true);
    };

    it(`${scope}: uninstalling one leaves the other complete, uninstalling both leaves nothing`, async () => {
      await run(["install", "--harness", "codex", "--scope", scope]);
      const afterOne = fs.readFileSync(skill(root()), "utf8");
      const second = await run(["install", "--harness", "generic", "--scope", scope]);
      expect(second.err).toBe("");
      expect(second.code).toBe(0);
      expect(fs.readFileSync(skill(root()), "utf8")).toBe(afterOne);

      await run(["uninstall", "--harness", "codex"]);
      complete();

      await run(["uninstall", "--harness", "generic"]);
      expect(fs.existsSync(path.join(root(), ".agents", "skills"))).toBe(false);
      expect(fs.existsSync(neutralCharter())).toBe(false);
      expect(readManifest(resolvePaths(sb.env)).entries.filter((e) => e.harness !== "core")).toEqual([]);
    });
  }

  it("project: a shared AGENTS.md block stays until its last owner leaves, then the file the installer created goes", async () => {
    await run(["install", "--harness", "codex", "--scope", "project"]);
    await run(["install", "--harness", "opencode", "--scope", "project"]);
    const agents = path.join(project, "AGENTS.md");
    await run(["uninstall", "--harness", "codex"]);
    expect(fs.readFileSync(agents, "utf8")).toContain("superbrain:start");
    await run(["uninstall", "--harness", "opencode"]);
    expect(fs.existsSync(agents)).toBe(false);
  });

  it("an adapter's own agent file still names itself as the charter", async () => {
    await run(["install", "--harness", "opencode", "--scope", "project"]);
    const agent = fs.readFileSync(path.join(project, ".opencode", "agents", "librarian.md"), "utf8");
    expect(agent).toContain("Librarian");
    expect(fs.existsSync(neutralCharter())).toBe(true);
  });
});

describe("uninstall", () => {
  const files = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)).map((f) => `${e.name}/${f}`) : [e.name]));

  it("takes --scope, prints one removed line per thing removed and clears the folders the installer made", async () => {
    const before = files(project);
    await run(["install", "--harness", "claude-code", "--scope", "project"]);
    const r = await run(["uninstall", "--harness", "claude-code", "--scope", "project"]);
    expect(r.code).toBe(0);
    const lines = r.out.trim().split("\n");
    expect(lines.every((l) => l.startsWith("removed "))).toBe(true);
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines).toContain(`removed ${path.join(project, ".claude", "settings.json")}`);
    expect(lines).toContain(`removed ${path.join(project, ".claude", "agents")}`);
    expect(files(project)).toEqual(before);
    expect(fs.existsSync(path.join(project, ".claude"))).toBe(true);
  });

  it("leaves a folder that held something else", async () => {
    await run(["install", "--harness", "codex", "--scope", "project"]);
    fs.writeFileSync(path.join(project, ".agents", "skills", "mine.md"), "mine");
    await run(["uninstall", "--harness", "codex"]);
    expect(fs.readFileSync(path.join(project, ".agents", "skills", "mine.md"), "utf8")).toBe("mine");
    expect(fs.existsSync(path.join(project, ".agents", "skills", "superbrain-recall"))).toBe(false);
  });

  it("rejects a bad scope", async () => {
    const r = await run(["uninstall", "--scope", "galaxy"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("--scope");
  });
});
