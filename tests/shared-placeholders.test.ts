import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { claudeCode } from "../src/adapters/claude-code/index.js";
import { fillPlaceholders, shellQuote } from "../src/adapters/shared.js";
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
    expect(block).toContain(shellQuote(ctx.paths.shim));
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

describe("a path with a character a shell would read", () => {
  const TEXT = "Run `{{SUPERBRAIN_BIN}} session open` first. The store is `{{STORE_PATH}}`; list it with `ls -d {{STORE_PATH}}/daily`. Charter: {{CHARTER_PATH}}.";

  it("fills a path of plain characters exactly as it was", () => {
    const ctx = ctxWithHome("plain-home_1.x");
    const out = fillPlaceholders(TEXT, ctx, { charterPath: "/c/charter.md" });
    expect(out).toBe(`Run \`${ctx.paths.shim} session open\` first. The store is \`${ctx.paths.store}\`; list it with \`ls -d ${ctx.paths.store}/daily\`. Charter: /c/charter.md.`);
  });

  it("quotes the shim as one shell word, and the store only inside a command", () => {
    const ctx = ctxWithHome("my home");
    const out = fillPlaceholders(TEXT, ctx, { charterPath: "/c/my charter.md" });
    expect(out).toBe(
      `Run \`${shellQuote(ctx.paths.shim)} session open\` first. The store is \`${ctx.paths.store}\`; list it with \`ls -d ${shellQuote(ctx.paths.store)}/daily\`. Charter: /c/my charter.md.`,
    );
  });

  it("escapes a single quote the shell way", () => {
    const ctx = ctxWithHome("it's");
    const out = fillPlaceholders("`{{SUPERBRAIN_BIN}} x`", ctx);
    expect(out).toBe(`\`${shellQuote(ctx.paths.shim)} x\``);
    expect(spawnSync("sh", ["-c", `printf %s ${shellQuote(ctx.paths.shim)}`], { encoding: "utf8" }).stdout).toBe(ctx.paths.shim);
  });

  it("installs under a home with a space, and the block's session open line reaches the shim through sh", () => {
    const ctx = ctxWithHome("my brain home");
    claudeCode.install(ctx);
    fs.mkdirSync(ctx.paths.binDir, { recursive: true });
    const log = path.join(sb.root, "calls.log");
    fs.writeFileSync(ctx.paths.shim, `#!/bin/sh\necho "$@" >> '${log}'\n`, { mode: 0o755 });
    const block = fs.readFileSync(path.join(sb.userHome, ".claude", "CLAUDE.md"), "utf8");
    const spans = [...block.matchAll(/`([^`\n]*)`/g)].map((m) => m[1]);
    const line = spans.find((x) => x === `${shellQuote(ctx.paths.shim)} session open`);
    expect(line).toBeDefined();
    const r = spawnSync("sh", ["-c", line!], { encoding: "utf8", cwd: project, stdio: ["ignore", "pipe", "pipe"] });
    expect(r.status).toBe(0);
    expect(fs.readFileSync(log, "utf8")).toBe("session open\n");
  });
});
