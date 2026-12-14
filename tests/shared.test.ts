import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AdapterContext } from "../src/adapters/types.js";
import {
  insertBlock,
  fillPlaceholders,
  howToCallWithoutSubagents,
  installSkillFolder,
  readCharter,
  readInstruction,
  readSkills,
  removeBlock,
  removeRecorded,
  writeManagedBlock,
  writeManagedFile,
} from "../src/adapters/shared.js";
import { readManifest, recordEntry } from "../src/core/manifest.js";
import { resolvePaths } from "../src/core/paths.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
afterEach(() => sb?.cleanup());

const START = "<!-- superbrain:start -->";
const END = "<!-- superbrain:end -->";

function ctxFor(dryRun = false, extraEnv: NodeJS.ProcessEnv = {}): AdapterContext {
  sb = sandbox();
  const env = { ...sb.env, ...extraEnv };
  return { scope: "user", paths: resolvePaths(env), userHome: sb.userHome, projectDir: sb.root, env, dryRun, out: () => {}, err: () => {} };
}

describe("marked blocks", () => {
  it("appends a block to existing text without touching it", () => {
    const out = insertBlock("# Mine\n\nkeep this\n", "hello");
    expect(out).toBe(`# Mine\n\nkeep this\n\n${START}\nhello\n${END}\n`);
  });

  it("replaces an existing block in place and is idempotent", () => {
    const base = `top\n\n${START}\nold\n${END}\n\nbottom\n`;
    const once = insertBlock(base, "new");
    expect(once).toBe(`top\n\n${START}\nnew\n${END}\n\nbottom\n`);
    expect(insertBlock(once, "new")).toBe(once);
    expect(once.split(START)).toHaveLength(2);
  });

  it("never eats text outside the markers when asked twice with different text", () => {
    let t = "a\nb\n";
    t = insertBlock(t, "one");
    t = insertBlock(t, "two");
    t = insertBlock(t, "three");
    expect(t.startsWith("a\nb\n")).toBe(true);
    expect(t.match(/superbrain:start/g)).toHaveLength(1);
    expect(t).toContain("three");
  });

  it("refuses a broken marker pair rather than guess", () => {
    expect(() => insertBlock(`x\n${START}\nno end\n`, "t")).toThrow(/marker/);
    expect(() => insertBlock(`${END}\n${START}\n`, "t")).toThrow(/marker/);
  });

  it("removes a block and restores the surrounding text", () => {
    const original = "# Mine\n\nkeep this\n";
    expect(removeBlock(insertBlock(original, "x"))).toBe(original);
    const mid = `top\n\n${START}\nx\n${END}\n\nbottom\n`;
    expect(removeBlock(mid)).toBe("top\n\nbottom\n");
    expect(removeBlock("untouched\n")).toBe("untouched\n");
  });
});

describe("managed writes and removal", () => {
  it("records files and blocks and removes every trace", () => {
    const ctx = ctxFor();
    const file = path.join(sb.root, "proj", "out.md");
    const instr = path.join(sb.root, "proj", "AGENTS.md");
    fs.mkdirSync(path.dirname(instr), { recursive: true });
    fs.writeFileSync(instr, "# Mine\n");
    const fresh = path.join(sb.root, "proj", "FRESH.md");
    writeManagedFile(ctx, "h", file, "content");
    writeManagedBlock(ctx, "h", instr, "block text");
    writeManagedBlock(ctx, "h", fresh, "block text");
    writeManagedBlock(ctx, "h", instr, "block text again");
    expect(readManifest(ctx.paths).entries.filter((e) => !e.path.startsWith(path.join(ctx.paths.home, "backups")))).toHaveLength(3);
    expect(fs.readFileSync(instr, "utf8").match(/superbrain:start/g)).toHaveLength(1);

    removeRecorded(ctx, "h");
    expect(fs.existsSync(file)).toBe(false);
    expect(fs.existsSync(fresh)).toBe(false);
    expect(fs.readFileSync(instr, "utf8")).toBe("# Mine\n");
    expect(readManifest(ctx.paths).entries).toEqual([]);
  });

  it("removes only the named harness's entries", () => {
    const ctx = ctxFor();
    const a = path.join(sb.root, "a.md");
    const b = path.join(sb.root, "b.md");
    writeManagedFile(ctx, "one", a, "a");
    writeManagedFile(ctx, "two", b, "b");
    removeRecorded(ctx, "one");
    expect(fs.existsSync(a)).toBe(false);
    expect(fs.existsSync(b)).toBe(true);
    expect(readManifest(ctx.paths).entries.map((e) => e.harness)).toEqual(["two"]);
  });

  it("refuses to overwrite an unmanaged file with different content", () => {
    const ctx = ctxFor();
    const f = path.join(sb.root, "mine.md");
    fs.writeFileSync(f, "user's own");
    expect(() => writeManagedFile(ctx, "h", f, "ours")).toThrow(/unmanaged/);
    expect(fs.readFileSync(f, "utf8")).toBe("user's own");
  });

  it("writes nothing under a dry run", () => {
    const ctx = ctxFor(true);
    const f = path.join(sb.root, "dry.md");
    writeManagedFile(ctx, "h", f, "x");
    writeManagedBlock(ctx, "h", path.join(sb.root, "dry2.md"), "x");
    expect(fs.existsSync(f)).toBe(false);
    expect(fs.existsSync(ctx.paths.installed)).toBe(false);
  });
});

describe("content readers and skill folders", () => {
  function content(): string {
    const dir = path.join(sb.root, "content");
    fs.mkdirSync(path.join(dir, "librarian"), { recursive: true });
    fs.mkdirSync(path.join(dir, "skills", "superbrain-recall", "refs"), { recursive: true });
    fs.mkdirSync(path.join(dir, "instructions"), { recursive: true });
    fs.writeFileSync(path.join(dir, "librarian", "charter.md"), "# Charter\n");
    fs.writeFileSync(path.join(dir, "skills", "superbrain-recall", "SKILL.md"), "---\nname: superbrain-recall\ndescription: Recall when due\n---\nRun {{SUPERBRAIN_BIN}} recall in {{STORE_PATH}}, charter {{CHARTER_PATH}}\n");
    fs.writeFileSync(path.join(dir, "skills", "superbrain-recall", "refs", "more.md"), "see {{SUPERBRAIN_BIN}}\n");
    fs.writeFileSync(path.join(dir, "instructions", "driving-contract.md"), "contract\n");
    return dir;
  }

  it("reads the charter, skills and instruction text", () => {
    const ctx = ctxFor(false);
    const env = { ...ctx.env, SUPERBRAIN_CONTENT: content() };
    expect(readCharter(env)).toBe("# Charter\n");
    expect(readInstruction(env, "driving-contract")).toBe("contract\n");
    const skills = readSkills(env);
    expect(skills.map((s) => s.name)).toEqual(["superbrain-recall"]);
    expect(skills[0].description).toBe("Recall when due");
    expect(skills[0].files.map((f) => f.rel).sort()).toEqual(["SKILL.md", "refs/more.md"]);
  });

  it("says plainly when there is no content", () => {
    const ctx = ctxFor(false);
    expect(() => readCharter({ ...ctx.env, SUPERBRAIN_CONTENT: path.join(sb.root, "nope") })).toThrow(/content/);
  });

  it("refuses to ship an unfilled placeholder", () => {
    const base = ctxFor(false);
    const ctx = { ...base, env: { ...base.env, SUPERBRAIN_CONTENT: content() } };
    expect(() => installSkillFolder(ctx, "h", "superbrain-recall", path.join(sb.root, "t"))).toThrow(/CHARTER_PATH/);
  });

  it("fills the librarian-call text, the charter path first", () => {
    const ctx = ctxFor(false);
    const out = fillPlaceholders("use: {{HOW_TO_CALL_LIBRARIAN}}", ctx, { howToCallLibrarian: howToCallWithoutSubagents("{{CHARTER_PATH}}"), charterPath: "/x/charter.md" });
    expect(out).toContain("charter at `/x/charter.md`");
    expect(out).not.toContain("{{");
  });

  it("installs a skill folder with placeholders filled and records it", () => {
    const base = ctxFor(false);
    const ctx = { ...base, env: { ...base.env, SUPERBRAIN_CONTENT: content() } };
    const target = path.join(sb.root, "harness", "skills");
    installSkillFolder(ctx, "h", "superbrain-recall", target, { charterPath: "/c/charter.md" });
    const skill = fs.readFileSync(path.join(target, "superbrain-recall", "SKILL.md"), "utf8");
    expect(skill).toContain(`Run ${ctx.paths.shim} recall in ${ctx.paths.store}, charter /c/charter.md`);
    expect(skill).not.toContain("{{");
    expect(fs.readFileSync(path.join(target, "superbrain-recall", "refs", "more.md"), "utf8")).toBe(`see ${ctx.paths.shim}\n`);
    installSkillFolder(ctx, "h", "superbrain-recall", target, { charterPath: "/c/charter.md" });
    removeRecorded(ctx, "h");
    expect(fs.existsSync(path.join(target, "superbrain-recall"))).toBe(false);
  });
});

describe("manifest order", () => {
  it("re-recording an entry keeps its position, so installing again leaves the file byte for byte", () => {
    sb = sandbox();
    const paths = resolvePaths(sb.env);
    recordEntry(paths, { harness: "a", kind: "file", path: "/x/1" });
    recordEntry(paths, { harness: "b", kind: "file", path: "/x/2" });
    const before = fs.readFileSync(paths.installed, "utf8");
    recordEntry(paths, { harness: "a", kind: "file", path: "/x/1" });
    expect(fs.readFileSync(paths.installed, "utf8")).toBe(before);
  });
});
