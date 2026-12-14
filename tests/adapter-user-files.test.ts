import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { antigravity } from "../src/adapters/antigravity/index.js";
import { claudeCode } from "../src/adapters/claude-code/index.js";
import { codex } from "../src/adapters/codex/index.js";
import { grokBuild } from "../src/adapters/grok-build/index.js";
import type { Adapter, AdapterContext, Scope } from "../src/adapters/types.js";
import { readManifest } from "../src/core/manifest.js";
import { resolvePaths } from "../src/core/paths.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
let project: string;
let said: { out: string; err: string };
beforeEach(() => {
  sb = sandbox();
  project = path.join(sb.root, "project");
  fs.mkdirSync(project, { recursive: true });
  said = { out: "", err: "" };
});
afterEach(() => sb?.cleanup());

const ctxFor = (scope: Scope): AdapterContext => ({
  scope,
  paths: resolvePaths(sb.env),
  userHome: sb.userHome,
  projectDir: project,
  env: sb.env,
  dryRun: false,
  out: (t) => (said.out += t),
  err: (t) => (said.err += t),
});

const sha = (file: string) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

interface Target {
  name: string;
  adapter: Adapter;
  scope: Scope;
  json: () => string;
  instruction: (() => string) | null;
}

const TARGETS: Target[] = [
  {
    name: "claude-code user",
    adapter: claudeCode,
    scope: "user",
    json: () => path.join(sb.userHome, ".claude", "settings.json"),
    instruction: () => path.join(sb.userHome, ".claude", "CLAUDE.md"),
  },
  {
    name: "claude-code project",
    adapter: claudeCode,
    scope: "project",
    json: () => path.join(project, ".claude", "settings.json"),
    instruction: () => path.join(project, "CLAUDE.md"),
  },
  {
    name: "codex user",
    adapter: codex,
    scope: "user",
    json: () => path.join(sb.userHome, ".codex", "hooks.json"),
    instruction: () => path.join(sb.userHome, ".codex", "AGENTS.md"),
  },
  {
    name: "codex project",
    adapter: codex,
    scope: "project",
    json: () => path.join(project, ".codex", "hooks.json"),
    instruction: () => path.join(project, "AGENTS.md"),
  },
  {
    name: "grok-build user",
    adapter: grokBuild,
    scope: "user",
    json: () => path.join(sb.userHome, ".cursor", "hooks.json"),
    instruction: null,
  },
  {
    name: "grok-build project",
    adapter: grokBuild,
    scope: "project",
    json: () => path.join(project, ".cursor", "hooks.json"),
    instruction: () => path.join(project, "AGENTS.md"),
  },
  {
    name: "antigravity user",
    adapter: antigravity,
    scope: "user",
    json: () => path.join(sb.userHome, ".gemini", "config", "hooks.json"),
    instruction: () => path.join(sb.userHome, ".gemini", "AGENTS.md"),
  },
  {
    name: "antigravity project",
    adapter: antigravity,
    scope: "project",
    json: () => path.join(project, ".agents", "hooks.json"),
    instruction: () => path.join(project, "AGENTS.md"),
  },
];

const JSON_SHAPES: Record<string, string> = {
  "an empty object": "{}",
  "an empty object and a newline": "{}\n",
  "an empty hooks key beside another key": '{"hooks": {}, "model": "x"}',
  "only a version": '{"version":1}',
  "hand formatting: tabs, inline arrays, own key order, no final newline":
    '{\n\t"zeta": ["Bash(ls)", "Read"],\n\t"alpha": {"k": 1,   "j": [1,2]},\n\t"hooks": {}\n}',
  "a compact one-line hooks file":
    '{"hooks":{"SessionStart":[{"matcher":"startup","hooks":[{"type":"command","command":"echo mine"}]}]}}',
  "a compact one-line file and a final newline": '{"model":"x","permissions":{"allow":["Bash(ls)"]}}\n',
  "an inline allow list in an otherwise expanded file": '{\n  "permissions": {\n    "allow": ["Bash(ls)", "Read"]\n  },\n  "model": "x"\n}\n',
  "windows line endings and four-space indent": '{\r\n    "model": "x",\r\n    "allow": ["a", "b"]\r\n}\r\n',
};

const TEXT_SHAPES: Record<string, string> = {
  "no final newline": "# My rules\n\nBe kind.",
  "an empty file": "",
  "windows line endings": "# My rules\r\n\r\nBe kind.\r\n",
  "a single line": "Be kind.",
};

function seed(file: string, text: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

describe.each(TARGETS)("$name: the user's own files come back exactly", (t) => {
  describe.each(Object.entries(JSON_SHAPES))("a JSON file holding %s", (_label, text) => {
    it("is byte for byte what it was after install and uninstall, and still exists", () => {
      seed(t.json(), text);
      const before = sha(t.json());
      t.adapter.install(ctxFor(t.scope));
      expect(sha(t.json())).not.toBe(before);
      expect(fs.readFileSync(t.json(), "utf8")).toContain("session-start.mjs");
      t.adapter.uninstall(ctxFor(t.scope));
      expect(fs.existsSync(t.json())).toBe(true);
      expect(sha(t.json())).toBe(before);
    });

    it("keeps the first original through a second install", () => {
      seed(t.json(), text);
      const before = sha(t.json());
      t.adapter.install(ctxFor(t.scope));
      t.adapter.install(ctxFor(t.scope));
      t.adapter.uninstall(ctxFor(t.scope));
      expect(sha(t.json())).toBe(before);
    });
  });

  if (t.instruction !== null) {
    describe.each(Object.entries(TEXT_SHAPES))("an instruction file with %s", (_label, text) => {
      it("is byte for byte what it was after install and uninstall, and still exists", () => {
        const file = t.instruction!();
        seed(file, text);
        const before = sha(file);
        t.adapter.install(ctxFor(t.scope));
        expect(fs.readFileSync(file, "utf8")).toContain("superbrain:start");
        t.adapter.uninstall(ctxFor(t.scope));
        expect(fs.existsSync(file)).toBe(true);
        expect(sha(file)).toBe(before);
      });
    });
  }

  it("removes the JSON file and the instruction file when the installer created them", () => {
    t.adapter.install(ctxFor(t.scope));
    expect(fs.existsSync(t.json())).toBe(true);
    t.adapter.uninstall(ctxFor(t.scope));
    expect(fs.existsSync(t.json())).toBe(false);
    if (t.instruction) expect(fs.existsSync(t.instruction())).toBe(false);
    expect(readManifest(resolvePaths(sb.env)).entries).toEqual([]);
    expect(fs.existsSync(path.join(sb.home, "backups"))).toBe(false);
  });

  it("keeps the original of a file across two installs and leaves the install record as it was", () => {
    seed(t.json(), '{"model": "x"}\n');
    t.adapter.install(ctxFor(t.scope));
    const record = fs.readFileSync(path.join(sb.home, "installed.json"), "utf8");
    const backups = fs.readdirSync(path.join(sb.home, "backups")).sort();
    t.adapter.install(ctxFor(t.scope));
    expect(fs.readFileSync(path.join(sb.home, "installed.json"), "utf8")).toBe(record);
    expect(fs.readdirSync(path.join(sb.home, "backups")).sort()).toEqual(backups);
  });

  it("removes only its own entries from a JSON file the user edited since, keeps the rest, and says so in one line", () => {
    seed(t.json(), '{\n    "model": "x"\n}\n');
    t.adapter.install(ctxFor(t.scope));
    const doc = JSON.parse(fs.readFileSync(t.json(), "utf8"));
    doc.added = ["by", "the", "user"];
    fs.writeFileSync(t.json(), `${JSON.stringify(doc, null, 4)}\n`);
    t.adapter.uninstall(ctxFor(t.scope));
    expect(fs.readFileSync(t.json(), "utf8")).toBe('{\n    "model": "x",\n    "added": [\n        "by",\n        "the",\n        "user"\n    ]\n}\n');
    const lines = said.err.trim().split("\n").filter((l) => l.includes(t.json()));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/edited since install.*cleaned in place/);
  });

  it("keeps a compact file compact when it has to clean it in place", () => {
    seed(t.json(), '{"model":"x"}');
    t.adapter.install(ctxFor(t.scope));
    expect(fs.readFileSync(t.json(), "utf8")).not.toContain("\n");
    const doc = JSON.parse(fs.readFileSync(t.json(), "utf8"));
    doc.added = 1;
    fs.writeFileSync(t.json(), JSON.stringify(doc));
    t.adapter.uninstall(ctxFor(t.scope));
    expect(fs.readFileSync(t.json(), "utf8")).toBe('{"model":"x","added":1}');
  });

  it("does not restore the original over what the user wrote between two installs", () => {
    seed(t.json(), '{"model": "x"}\n');
    t.adapter.install(ctxFor(t.scope));
    const doc = JSON.parse(fs.readFileSync(t.json(), "utf8"));
    doc.model = "mine";
    fs.writeFileSync(t.json(), `${JSON.stringify(doc, null, 2)}\n`);
    t.adapter.install(ctxFor(t.scope));
    t.adapter.uninstall(ctxFor(t.scope));
    expect(JSON.parse(fs.readFileSync(t.json(), "utf8"))).toEqual({ model: "mine" });
  });

  it("leaves an empty hooks key of the user's own when it cleans a file in place", () => {
    seed(t.json(), '{"hooks": {}, "model": "x"}');
    t.adapter.install(ctxFor(t.scope));
    const doc = JSON.parse(fs.readFileSync(t.json(), "utf8"));
    doc.extra = true;
    fs.writeFileSync(t.json(), JSON.stringify(doc));
    t.adapter.uninstall(ctxFor(t.scope));
    const left = JSON.parse(fs.readFileSync(t.json(), "utf8"));
    expect(left).toEqual({ hooks: {}, model: "x", extra: true });
  });

  it("removes a created file the user left with nothing of theirs in it, and never deletes a file that was there", () => {
    t.adapter.install(ctxFor(t.scope));
    fs.writeFileSync(t.json(), `${fs.readFileSync(t.json(), "utf8")}\n\n`);
    t.adapter.uninstall(ctxFor(t.scope));
    expect(fs.existsSync(t.json())).toBe(false);
  });

  it("leaves an unparseable file and the scripts it points at, names both, and finishes on a second uninstall", () => {
    t.adapter.install(ctxFor(t.scope));
    const good = fs.readFileSync(t.json(), "utf8");
    fs.writeFileSync(t.json(), `${good.slice(0, good.length - 3)}`);
    const hooksDir = path.join(sb.home, "hooks");
    const scripts = fs.readdirSync(hooksDir).filter((f) => f.endsWith(".mjs"));
    expect(scripts.length).toBeGreaterThan(0);
    t.adapter.uninstall(ctxFor(t.scope));
    expect(fs.readFileSync(t.json(), "utf8")).toBe(good.slice(0, good.length - 3));
    for (const s of scripts) expect(fs.existsSync(path.join(hooksDir, s))).toBe(true);
    expect(said.err).toContain(t.json());
    expect(said.err).toContain("session-start.mjs");
    expect(readManifest(resolvePaths(sb.env)).entries.length).toBeGreaterThan(0);

    fs.writeFileSync(t.json(), good);
    said.err = "";
    t.adapter.uninstall(ctxFor(t.scope));
    expect(fs.existsSync(t.json())).toBe(false);
    expect(fs.existsSync(hooksDir)).toBe(false);
    expect(readManifest(resolvePaths(sb.env)).entries).toEqual([]);
    expect(said.err).toBe("");
  });

  it("keeps a file mode and a symlink", () => {
    const real = path.join(sb.root, "dotfiles", "real.json");
    seed(real, '{"model": "x"}\n');
    fs.chmodSync(real, 0o600);
    fs.mkdirSync(path.dirname(t.json()), { recursive: true });
    fs.symlinkSync(real, t.json());
    const before = sha(real);
    t.adapter.install(ctxFor(t.scope));
    expect(fs.lstatSync(t.json()).isSymbolicLink()).toBe(true);
    expect(fs.readFileSync(real, "utf8")).toContain("session-start.mjs");
    t.adapter.uninstall(ctxFor(t.scope));
    expect(fs.lstatSync(t.json()).isSymbolicLink()).toBe(true);
    expect(sha(real)).toBe(before);
    expect(fs.statSync(real).mode & 0o777).toBe(0o600);
  });
});
