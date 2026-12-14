import { spawnSync } from "node:child_process";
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
        expect(agent.startsWith("---\nname: librarian\ndescription: ")).toBe(true);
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
        const underBase = plan.files.filter((f) => f.path.startsWith(r.base + path.sep)).map((f) => f.path);
        expect(written.filter((w) => w !== r.instructions).sort()).toEqual(underBase.sort());
        expect(plan.files.map((f) => f.path)).toContain(path.join(sb.home, "hooks", "copilot-session-start.mjs"));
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
        const entries = () => fs.readFileSync(path.join(sb.home, "installed.json"), "utf8");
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

  for (const scope of ["user", "project"] as const) {
    it(`${scope} scope writes a managed hook file with only the session start hook`, () => {
      const r = roots(scope);
      copilot.install(ctxFor(scope));
      const file = path.join(r.base, "hooks", "superbrain.json");
      const config = JSON.parse(fs.readFileSync(file, "utf8"));
      const script = path.join(sb.home, "hooks", "copilot-session-start.mjs");
      expect(config).toEqual({
        version: 1,
        hooks: {
          sessionStart: [{ type: "command", bash: `node '${script}'`, powershell: `node '${script}'`, cwd: ".", timeoutSec: 30 }],
        },
      });
      expect(fs.readdirSync(path.join(sb.home, "hooks"))).toEqual(["copilot-session-start.mjs"]);
      expect(fs.existsSync(script)).toBe(true);
    });

    it(`${scope} scope uninstall removes the hook file and the wrapper and keeps the user's own hook files`, () => {
      const r = roots(scope);
      fs.mkdirSync(path.join(r.base, "hooks"), { recursive: true });
      const mine = '{"version":1,"hooks":{}}\n';
      fs.writeFileSync(path.join(r.base, "hooks", "mine.json"), mine);
      copilot.install(ctxFor(scope));
      copilot.uninstall(ctxFor(scope));
      expect(fs.readdirSync(path.join(r.base, "hooks"))).toEqual(["mine.json"]);
      expect(fs.readFileSync(path.join(r.base, "hooks", "mine.json"), "utf8")).toBe(mine);
      expect(fs.existsSync(path.join(sb.home, "hooks"))).toBe(false);
    });
  }

  it("refuses to overwrite a hook file of the same name that it did not write", () => {
    const file = path.join(sb.userHome, ".copilot", "hooks", "superbrain.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "{}");
    expect(() => copilot.install(ctxFor("user"))).toThrow(/unmanaged/);
    expect(fs.readFileSync(file, "utf8")).toBe("{}");
  });

  it("writes no pre-tool or stop hooks", () => {
    copilot.install(ctxFor("user"));
    const config = JSON.parse(fs.readFileSync(path.join(sb.userHome, ".copilot", "hooks", "superbrain.json"), "utf8"));
    expect(Object.keys(config.hooks)).toEqual(["sessionStart"]);
    expect(copilot.plan(ctxFor("user")).notes.join("\n")).toMatch(/not installed/);
  });

  it("the agent file carries the confirmed front matter keys and the documented way to call it", () => {
    copilot.install(ctxFor("user"));
    const agent = fs.readFileSync(path.join(sb.userHome, ".copilot", "agents", "librarian.agent.md"), "utf8");
    const header = agent.split("---\n")[1];
    expect(header).toMatch(/^name: librarian\ndescription: "/);
    expect(header).not.toMatch(/^tools:/m);
    const contract = fs.readFileSync(path.join(sb.userHome, ".copilot", "copilot-instructions.md"), "utf8");
    expect(contract).toContain("/agent");
    expect(contract).toContain("--agent librarian");
  });

  describe("session start wrapper", () => {
    const fakeShim = (script: string) => {
      fs.mkdirSync(path.join(sb.home, "bin"), { recursive: true });
      fs.writeFileSync(path.join(sb.home, "bin", "superbrain"), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
    };
    const run = (stdin: string) =>
      spawnSync("node", [path.join(sb.home, "hooks", "copilot-session-start.mjs")], { input: stdin, encoding: "utf8", env: sb.env, maxBuffer: 64 * 1024 * 1024 });
    let log: string;
    beforeEach(() => {
      copilot.install(ctxFor("user"));
      log = path.join(sb.root, "calls.log");
    });

    it("opens the session with the camelCase session id and returns additionalContext", () => {
      fakeShim(`echo "$@" >> "${log}"\necho "session s-abc opened"\necho "digest line"`);
      const r = run(JSON.stringify({ sessionId: "abc-123", timestamp: 1, cwd: "/p", source: "startup" }));
      expect(r.status).toBe(0);
      expect(fs.readFileSync(log, "utf8")).toBe("session open --id abc-123\n");
      expect(JSON.parse(r.stdout)).toEqual({ additionalContext: "session s-abc opened\ndigest line" });
    });

    it("does not read the snake_case payload", () => {
      fakeShim(`echo "$@" >> "${log}"\necho ok`);
      run(JSON.stringify({ session_id: "abc-123" }));
      expect(fs.readFileSync(log, "utf8")).toBe("session open\n");
    });

    it("trims whole lines from the end past the output limit and says so in one line", () => {
      fakeShim(`node -e 'const l="x".repeat(99)+"\\n";process.stdout.write(l.repeat(120000))'`);
      const r = run("{}");
      expect(r.status).toBe(0);
      const text: string = JSON.parse(r.stdout).additionalContext;
      expect(Buffer.byteLength(text)).toBeLessThanOrEqual(10 * 1024 * 1024);
      const lines = text.split("\n");
      expect(lines.filter((l) => l !== "x".repeat(99))).toHaveLength(1);
      expect(lines[lines.length - 2]).toMatch(/trimmed/);
      expect(lines[lines.length - 1]).toBe("x".repeat(99));
    });

    it("exits 0 with one line on stderr when the shim fails or the input is not JSON", () => {
      fakeShim(`echo broken >&2\nexit 3`);
      const r = run("garbage");
      expect(r.status).toBe(0);
      expect(r.stdout).toBe("");
      expect(r.stderr.trim().split("\n")).toHaveLength(1);
      expect(r.stderr).toContain("broken");
    });

    it("prints nothing when the shim prints nothing", () => {
      fakeShim("exit 0");
      const r = run("{}");
      expect(r.status).toBe(0);
      expect(r.stdout).toBe("");
    });

    it("exits 0 when the shim is missing", () => {
      const r = run("{}");
      expect(r.status).toBe(0);
      expect(r.stderr.trim().split("\n")).toHaveLength(1);
    });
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
