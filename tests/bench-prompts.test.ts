import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { contentHash, loadInstructions } from "../bench/librarian.js";
import { Tool } from "../bench/tool.js";
import { WRAPPERS, render } from "../bench/wrappers.js";

const ROOT = path.join(__dirname, "..");
const CONTENT = path.join(ROOT, "content");
const BIN = path.join(ROOT, "dist", "superbrain.mjs");

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sb-bench-"));
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("wrappers", () => {
  it("fills a marker once and leaves braces and marker-like text in the values alone", () => {
    expect(render("a <<x>> b <<y>>", { x: "<<y>>", y: "{}" })).toBe("a <<y>> b {}");
  });

  it("refuses a template whose marker has no value", () => {
    expect(() => render("a <<x>>", {})).toThrow(/x/);
  });

  it("names no benchmark, question type or hint", () => {
    expect(JSON.stringify(WRAPPERS)).not.toMatch(/longmemeval|benchmark|temporal|knowledge-update|abstention|preference|multi-session|example/i);
  });

  it("holds each wrapper to a short stretch of plain text", () => {
    for (const [name, text] of Object.entries(WRAPPERS)) {
      if (typeof text === "string") expect(text.length, name).toBeLessThan(700);
    }
  });
});

describe("instructions", () => {
  it("fills every placeholder the way an install does, pointing at the store and the built tool", () => {
    const store = path.join(tmp, "home", "brain");
    const i = loadInstructions({ content: CONTENT, store, bin: BIN, home: path.join(tmp, "home"), folders: ["sessions"] });
    for (const text of [i.charter, i.closeSkill, i.recallSkill, i.readme("sessions")]) expect(text).not.toMatch(/\{\{[A-Z_]+\}\}/);
    expect(i.charter).toContain(`\`${store}\``);
    expect(i.closeSkill).toContain(`${BIN} finalise`);
    expect(i.recallSkill).toContain(`${BIN} recall "<wording>"`);
    expect(i.readme("sessions")).toBe(fs.readFileSync(path.join(CONTENT, "store", "sessions", "README.md"), "utf8"));
  });

  it("hashes the content folder, and a changed word changes the hash", () => {
    const copy = path.join(tmp, "content");
    fs.cpSync(CONTENT, copy, { recursive: true });
    const before = contentHash(copy);
    expect(before).toBe(contentHash(CONTENT));
    fs.appendFileSync(path.join(copy, "librarian", "charter.md"), "\nOne more rule.\n");
    expect(contentHash(copy)).not.toBe(before);
  });
});

describe("tool", () => {
  it("runs the built tool in a lane's own home and never sees the caller's keys", () => {
    const tool = new Tool(BIN, CONTENT, path.join(tmp, "work"), { ...process.env, ANTHROPIC_API_KEY: "sk-secret-a", OPENAI_API_KEY: "sk-secret-o" });
    const lane = tool.lane(0);
    const init = tool.run(lane, ["init"]);
    expect(init.status).toBe(0);
    expect(fs.existsSync(path.join(lane.store, ".machine", "config", "store.json"))).toBe(true);
    expect(lane.store.startsWith(path.join(tmp, "work"))).toBe(true);
    const printed = tool.run(lane, ["version"]);
    expect(printed.stdout).not.toContain("sk-secret");
    expect(JSON.stringify(tool.env(lane))).not.toContain("sk-secret");
  });

  it("starts a lane from nothing each time it is reset", () => {
    const tool = new Tool(BIN, CONTENT, path.join(tmp, "work"), process.env);
    const lane = tool.lane(1);
    tool.run(lane, ["init"]);
    fs.writeFileSync(path.join(lane.store, "sessions", "stray.md"), "x");
    tool.reset(lane);
    expect(fs.existsSync(lane.store)).toBe(false);
    tool.run(lane, ["init"]);
    expect(fs.existsSync(path.join(lane.store, "sessions", "stray.md"))).toBe(false);
  });

  it("clears only a lane's store when it resets, and runs a command in the folder it is given", () => {
    const tool = new Tool(BIN, CONTENT, path.join(tmp, "work"), process.env);
    const lane = tool.lane(2);
    tool.run(lane, ["init"]);
    fs.mkdirSync(path.join(lane.dir, "project"), { recursive: true });
    fs.writeFileSync(path.join(lane.dir, "project", "keep.txt"), "kept");
    fs.writeFileSync(path.join(lane.home, "keep.txt"), "kept");
    tool.reset(lane);
    expect(fs.existsSync(lane.store)).toBe(false);
    expect(fs.readFileSync(path.join(lane.dir, "project", "keep.txt"), "utf8")).toBe("kept");
    expect(fs.readFileSync(path.join(lane.home, "keep.txt"), "utf8")).toBe("kept");
    const where = tool.run(lane, ["version"], "", path.join(lane.dir, "project"));
    expect(where.status).toBe(0);
  });

  it("returns the gate's refusal status and message", () => {
    const tool = new Tool(BIN, CONTENT, path.join(tmp, "work"), process.env);
    const lane = tool.lane(0);
    tool.run(lane, ["init"]);
    const r = tool.run(lane, ["gate", "--file", path.join(lane.store, "decisions", "x.md")], "no front matter");
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("superbrain gate: refused");
  });
});
