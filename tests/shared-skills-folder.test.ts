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
