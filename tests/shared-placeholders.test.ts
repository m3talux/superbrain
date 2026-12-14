import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { claudeCode } from "../src/adapters/claude-code/index.js";
import { fillPlaceholders } from "../src/adapters/shared.js";
import type { AdapterContext } from "../src/adapters/types.js";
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

function ctxWithHome(home: string): AdapterContext {
  const env = { ...sb.env, SUPERBRAIN_HOME: path.join(sb.root, home) };
  return { scope: "user", paths: resolvePaths(env), userHome: sb.userHome, projectDir: project, env, dryRun: false, out: () => {}, err: () => {} };
}

describe("a home path holding replacement patterns", () => {
  it("is filled in as text: the install succeeds and the block and every skill hold the path exactly", () => {
    const ctx = ctxWithHome("a$&b$'c$$d");
    claudeCode.install(ctx);
    const block = fs.readFileSync(path.join(sb.userHome, ".claude", "CLAUDE.md"), "utf8");
    expect(block).toContain(ctx.paths.shim.split("'")[0]);
    expect(block).toContain(ctx.paths.store);
    for (const job of ["recall", "capture", "curate", "close", "rollup"]) {
      const skill = fs.readFileSync(path.join(sb.userHome, ".claude", "skills", `superbrain-${job}`, "SKILL.md"), "utf8");
      expect(skill).toContain(ctx.paths.store);
      expect(skill).not.toMatch(/\{\{/);
    }
  });

  it("fills every token with the text given, whatever it holds", () => {
    const ctx = ctxWithHome("plain");
    const out = fillPlaceholders("{{HOW_TO_CALL_LIBRARIAN}} {{CHARTER_PATH}}", ctx, { howToCallLibrarian: "a$&b$'c$$d", charterPath: "x$&y" });
    expect(out).toBe("a$&b$'c$$d x$&y");
  });
});
