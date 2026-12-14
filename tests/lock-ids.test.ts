import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { withLock } from "../src/core/lock.js";
import { assignMissingIds, mintIds } from "../src/core/ids.js";
import { resolvePaths } from "../src/core/paths.js";
import { parseNote } from "../src/core/frontmatter.js";
import { NOTE, sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
afterEach(() => sb?.cleanup());

function store(): ReturnType<typeof resolvePaths> {
  sb = sandbox();
  const p = resolvePaths(sb.env);
  for (const d of ["decisions", "lessons", ".machine/meta", ".machine/locks"]) fs.mkdirSync(path.join(p.store, d), { recursive: true });
  return p;
}

describe("withLock", () => {
  it("is exclusive and releases on throw", () => {
    const p = store();
    const lock = path.join(p.store, ".machine/locks/t");
    expect(() => withLock(lock, () => { throw new Error("boom"); })).toThrow("boom");
    expect(fs.existsSync(lock)).toBe(false);
    withLock(lock, () => {
      expect(() => withLock(lock, () => 1, { timeoutMs: 50 })).toThrow(/lock/);
    });
  });

  it("reclaims a lock whose holder is dead", () => {
    const p = store();
    const lock = path.join(p.store, ".machine/locks/t");
    fs.mkdirSync(lock);
    fs.writeFileSync(path.join(lock, "pid"), "2147483646");
    expect(withLock(lock, () => "ok", { timeoutMs: 500 })).toBe("ok");
  });
});

describe("ids", () => {
  it("mints the next free number across the store and never reuses the high-water mark", () => {
    const p = store();
    fs.writeFileSync(path.join(p.store, "decisions/a.md"), NOTE().replace("---\n", "---\nid: m-7\n"));
    expect(mintIds(p, 2)).toEqual(["m-8", "m-9"]);
    fs.rmSync(path.join(p.store, "decisions/a.md"));
    expect(mintIds(p, 1)).toEqual(["m-10"]);
  });

  it("assignMissingIds writes ids first, leaves notes with ids alone, and is idempotent", () => {
    const p = store();
    fs.writeFileSync(path.join(p.store, "decisions/a.md"), NOTE().replace("---\n", "---\nid: m-3\n"));
    fs.writeFileSync(path.join(p.store, "decisions/b.md"), NOTE());
    fs.writeFileSync(path.join(p.store, "lessons/c.md"), NOTE({ kind: "lesson" }));
    const first = assignMissingIds(p);
    expect(first.map((x) => x.id).sort()).toEqual(["m-4", "m-5"]);
    const b = fs.readFileSync(path.join(p.store, "decisions/b.md"), "utf8");
    expect(parseNote(b).keys[0]).toBe("id");
    expect(b.endsWith("We chose X.\n")).toBe(true);
    const snapshot = fs.readFileSync(path.join(p.store, "lessons/c.md"), "utf8");
    expect(assignMissingIds(p)).toEqual([]);
    expect(fs.readFileSync(path.join(p.store, "lessons/c.md"), "utf8")).toBe(snapshot);
  });
});
