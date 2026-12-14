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
    expect(fs.existsSync(path.join(sb.userHome, ".codex", "hooks.json"))).toBe(false);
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
      path.join(sb.home, "librarian", "charter.md"),
    ];
    expect(Object.keys(snapshot(path.join(sb.home, "librarian")))).toEqual(["charter.md"]);
    const planned = [...plan.files.map((f) => f.path), ...plan.blocks.map((b) => b.path)];
    expect(written.sort()).toEqual(planned.sort());
  });

  it("is idempotent", () => {
    codex.install(ctxFor("user"));
    const files = () => {
      const { "sbhome/installed.json": manifest, ...rest } = snapshot(sb.root);
      return { rest, entries: (JSON.parse(manifest).entries as { path: string }[]).map((e) => e.path).sort() };
    };
    const first = files();
    codex.install(ctxFor("user"));
    expect(files()).toEqual(first);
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
