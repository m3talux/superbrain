import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseNote } from "../src/core/frontmatter.js";
import { lintFiles } from "../src/core/lint.js";
import { resolvePaths } from "../src/core/paths.js";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(async () => {
  sb = sandbox();
  await cli(sb, ["init"]);
});
afterEach(() => sb?.cleanup());

const sessions = () => fs.readdirSync(path.join(sb.store, "sessions")).filter((f) => f !== "README.md");
const note = (name: string) => parseNote(fs.readFileSync(path.join(sb.store, "sessions", name), "utf8"));

describe("session open", () => {
  it("opens a note the repository lint accepts, with its outcome open", async () => {
    const r = await cli(sb, ["session", "open", "--id", "abc-123", "--label", "Fix the upload retry loop"]);
    expect(r.code).toBe(0);
    expect(sessions()).toEqual(["fix-the-upload-retry-loop.md"]);
    const n = note("fix-the-upload-retry-loop.md");
    expect(n.data.outcome).toBe("open");
    expect(n.data.session).toBe("abc-123");
    expect(n.data.kind).toBe("session");
    expect(n.data.summary).toBe("Fix the upload retry loop");
    const paths = resolvePaths(sb.env);
    const report = lintFiles(paths, [{ rel: "sessions/fix-the-upload-retry-loop.md", abs: path.join(sb.store, "sessions/fix-the-upload-retry-loop.md") }], { checkDuplicates: false });
    expect(report.errors).toBe(0);
  });

  it("prints the id and path first, then the digest", async () => {
    const r = await cli(sb, ["session", "open", "--id", "s1"]);
    const lines = r.out.split("\n");
    expect(lines[0]).toBe(`session s1 ${path.join(sb.store, "sessions/untitled-session.md")}`);
    expect(r.out).toContain("memory is empty");
  });

  it("opening the same id twice opens nothing new and prints the same lines", async () => {
    const a = await cli(sb, ["session", "open", "--id", "s1", "--label", "one"]);
    const b = await cli(sb, ["session", "open", "--id", "s1", "--label", "two"]);
    expect(b.out).toBe(a.out);
    expect(sessions()).toEqual(["one.md"]);
  });

  it("takes the id from standard input in any of the three spellings", async () => {
    for (const key of ["session_id", "sessionId", "sessionID"]) {
      const r = await cli(sb, ["session", "open"], { stdin: JSON.stringify({ [key]: `from-${key}` }) });
      expect(r.out.split("\n")[0]).toContain(`session from-${key} `);
    }
    expect(sessions()).toHaveLength(3);
  });

  it("lets --id win over standard input and generates an id when there is none", async () => {
    const a = await cli(sb, ["session", "open", "--id", "given"], { stdin: JSON.stringify({ session_id: "ignored" }) });
    expect(a.out).toContain("session given ");
    const b = await cli(sb, ["session", "open"], { stdin: "not json" });
    expect(b.code).toBe(0);
    const id = /^session (\S+) /.exec(b.out)![1];
    expect(id.length).toBeGreaterThan(8);
    expect(note(sessions().find((s) => String(note(s).data.session) === id)!).data.outcome).toBe("open");
  });

  it("names every earlier session still open, worded for the driving contract", async () => {
    await cli(sb, ["session", "open", "--id", "old-one", "--label", "old work"]);
    const r = await cli(sb, ["session", "open", "--id", "new-one", "--label", "new work"]);
    const lines = r.out.split("\n");
    expect(lines[0]).toContain("session new-one ");
    expect(lines[1]).toBe(`unclosed session old-one ${path.join(sb.store, "sessions/old-work.md")}: it ended without its close; run job:close with recovering: old-one`);
    expect(r.out).not.toContain("unclosed session new-one");
  });

  it("does not name a session whose outcome is set", async () => {
    await cli(sb, ["session", "open", "--id", "done-one", "--label", "done work"]);
    const file = path.join(sb.store, "sessions/done-work.md");
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("outcome: open", "outcome: met"));
    const r = await cli(sb, ["session", "open", "--id", "next"]);
    expect(r.out).not.toContain("unclosed session");
  });

  it("numbers a second note under the same label and keeps the naming rule", async () => {
    await cli(sb, ["session", "open", "--id", "a", "--label", "Ship 2026-12-01 build m-12"]);
    await cli(sb, ["session", "open", "--id", "b", "--label", "Ship 2026-12-01 build m-12"]);
    const long = "word ".repeat(30);
    await cli(sb, ["session", "open", "--id", "c", "--label", long]);
    const names = sessions();
    expect(names).toContain("ship-build-m-12.md");
    expect(names).toContain("ship-build-m-12-2.md");
    for (const n of names) expect(n.replace(/\.md$/, "").length).toBeLessThanOrEqual(60);
    const paths = resolvePaths(sb.env);
    const files = names.map((n) => ({ rel: `sessions/${n}`, abs: path.join(sb.store, "sessions", n) }));
    expect(lintFiles(paths, files, { checkDuplicates: false }).errors).toBe(0);
  });

  it("refuses without a store", async () => {
    fs.rmSync(sb.home, { recursive: true, force: true });
    const r = await cli(sb, ["session", "open", "--id", "x"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("no store");
  });

  it("rejects an unknown subcommand", async () => {
    const r = await cli(sb, ["session", "frobnicate"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("session:");
  });
});

describe("session label", () => {
  it("renames the note and its summary and heading, keeping the id", async () => {
    await cli(sb, ["session", "open", "--id", "s1"]);
    const r = await cli(sb, ["session", "label", "--id", "s1", "Rework the digest"]);
    expect(r.code).toBe(0);
    expect(sessions()).toEqual(["rework-the-digest.md"]);
    const n = note("rework-the-digest.md");
    expect(n.data.summary).toBe("Rework the digest");
    expect(n.body).toContain("# Rework the digest");
    expect(r.out).toContain(path.join(sb.store, "sessions/rework-the-digest.md"));
    const again = await cli(sb, ["session", "open", "--id", "s1"]);
    expect(again.out.split("\n")[0]).toBe(`session s1 ${path.join(sb.store, "sessions/rework-the-digest.md")}`);
  });

  it("refuses to rename a closed note and an unknown session", async () => {
    await cli(sb, ["session", "open", "--id", "s1", "--label", "first"]);
    const file = path.join(sb.store, "sessions/first.md");
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("outcome: open", "outcome: met"));
    const closed = await cli(sb, ["session", "label", "--id", "s1", "second"]);
    expect(closed.code).toBe(1);
    expect(sessions()).toEqual(["first.md"]);
    const unknown = await cli(sb, ["session", "label", "--id", "nope", "second"]);
    expect(unknown.code).toBe(1);
    expect(unknown.err).toContain("nope");
  });
});

describe("session open from a shell whose stdin stays open", () => {
  it("does not wait for input that never comes", async () => {
    const bundle = path.resolve("dist", "superbrain.mjs");
    const child = spawn("node", [bundle, "session", "open", "--label", "idle stdin"], { env: sb.env, cwd: sb.root, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    const code = await new Promise<number | null>((resolve) => {
      const timer = setTimeout(() => {
        child.kill();
        resolve(null);
      }, 8000);
      child.on("exit", (c) => {
        clearTimeout(timer);
        resolve(c);
      });
    });
    expect(code).toBe(0);
    expect(out).toContain("session ");
  }, 15000);
});
