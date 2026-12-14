import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseNote } from "../src/core/frontmatter.js";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(async () => {
  sb = sandbox();
  await cli(sb, ["init"]);
});
afterEach(() => sb?.cleanup());

function folder(name: string, files: Record<string, string>): string {
  const root = path.join(sb.root, name);
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  return root;
}

const decision = (title: string) => `---\ntype: decision\nstatus: active\n---\n# ${title}\n\nWe chose ${title}.\n`;
const legacy = (name: string, title: string) =>
  folder(name, {
    "decisions/use-sqlite.md": decision(title),
    "lessons/l.md": "---\ntype: lesson\n---\n# L\n\nA lesson.\n",
    "projects/p.md": "---\ntype: project\n---\n# P\n\nA project.\n",
  });

const unfiled = ".machine/migration/unfiled";
const stored = (rel: string) => fs.readFileSync(path.join(sb.store, rel), "utf8");
const exists = (rel: string) => fs.existsSync(path.join(sb.store, rel));
const unfiledFiles = (): string[] => {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(dir, e.name));
      else out.push(path.relative(path.join(sb.store, unfiled), path.join(dir, e.name)));
    }
  };
  walk(path.join(sb.store, unfiled));
  return out;
};

describe("migrate with two different sources", () => {
  it("copies a second source's file that shares a path with the first source's, and says so", async () => {
    const one = folder("one", { "index.md": "# One\n\nfirst index\n" });
    const two = folder("two", { "index.md": "# Two\n\nsecond index\n", "unique.md": "# Unique\n" });
    await cli(sb, ["migrate", "--from", one, "--apply"]);
    const r = await cli(sb, ["migrate", "--from", two, "--apply"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("files read: 2 = 0 migrated + 2 unfiled + 0 already migrated + 0 skipped");
    expect(r.out).toContain("collisions: 1");
    expect(stored(`${unfiled}/index.md`)).toBe("# One\n\nfirst index\n");
    const second = unfiledFiles().filter((f) => f.startsWith("index-"));
    expect(second).toHaveLength(1);
    expect(stored(`${unfiled}/${second[0]}`)).toBe("# Two\n\nsecond index\n");
    expect(stored(`${unfiled}/unique.md`)).toBe("# Unique\n");
  });

  it("migrates a second source's note that would take the first source's name", async () => {
    const one = legacy("vault-one", "SQLite one");
    const two = legacy("vault-two", "SQLite two");
    await cli(sb, ["migrate", "--from", one, "--apply"]);
    const r = await cli(sb, ["migrate", "--from", two, "--apply"]);
    expect(r.out).toContain("files read: 3 = 3 migrated + 0 unfiled + 0 already migrated");
    expect(stored("decisions/use-sqlite.md")).toContain("SQLite one");
    expect(stored("decisions/use-sqlite-2.md")).toContain("SQLite two");
    const note = parseNote(stored("decisions/use-sqlite-2.md"));
    expect(note.data.migrated_source).toBe(fs.realpathSync(two));
    expect(typeof note.data.migrated_hash).toBe("string");
  });

  it("migrates nothing twice from the same two sources", async () => {
    const one = legacy("vault-one", "SQLite one");
    const two = legacy("vault-two", "SQLite two");
    const plain = folder("plain", { "index.md": "# Plain\n" });
    for (const from of [one, two, plain]) await cli(sb, ["migrate", "--from", from, "--apply"]);
    const files = (dir: string): string[] => fs.readdirSync(path.join(sb.store, dir)).sort();
    const before = [files("decisions"), files(unfiled), files(".machine/meta")];
    for (const from of [one, two, plain]) {
      const r = await cli(sb, ["migrate", "--from", from, "--apply"]);
      expect(r.out).toContain("0 migrated + 0 unfiled");
      expect(r.out).toContain("nothing to migrate");
    }
    expect([files("decisions"), files(unfiled), files(".machine/meta")]).toEqual(before);
  });
});

describe("migrate a source that changed since the last run", () => {
  it("migrates a changed note again under a new name and names it in the report", async () => {
    const from = legacy("vault", "SQLite old");
    await cli(sb, ["migrate", "--from", from, "--apply"]);
    fs.writeFileSync(path.join(from, "decisions/use-sqlite.md"), decision("SQLite new"));
    const r = await cli(sb, ["migrate", "--from", from, "--apply"]);
    expect(r.out).toContain("files read: 3 = 1 migrated + 0 unfiled + 2 already migrated + 0 skipped");
    expect(r.out).toContain("changed since an earlier run: 1");
    expect(r.out).toMatch(/decisions\/use-sqlite\.md: its content differs.*decisions\/use-sqlite-2\.md/);
    expect(stored("decisions/use-sqlite.md")).toContain("SQLite old");
    expect(stored("decisions/use-sqlite-2.md")).toContain("SQLite new");
    const logs = fs.readdirSync(path.join(sb.store, ".machine/meta")).filter((f) => f.startsWith("migration-"));
    expect(logs).toHaveLength(2);
    const log = logs.map((f) => stored(`.machine/meta/${f}`)).join("\n");
    expect(log).toContain("changed since an earlier run: `decisions/use-sqlite.md` -> `decisions/use-sqlite-2.md`");
    const again = await cli(sb, ["migrate", "--from", from, "--apply"]);
    expect(again.out).toContain("0 migrated + 0 unfiled + 3 already migrated");
  });

  it("copies a changed unfiled file beside the earlier copy and keeps both", async () => {
    const from = folder("plain", { "index.md": "# v1\n" });
    await cli(sb, ["migrate", "--from", from, "--apply"]);
    fs.writeFileSync(path.join(from, "index.md"), "# v2\n");
    const r = await cli(sb, ["migrate", "--from", from, "--apply"]);
    expect(r.out).toContain("files read: 1 = 0 migrated + 1 unfiled + 0 already migrated");
    expect(stored(`${unfiled}/index.md`)).toBe("# v1\n");
    expect(unfiledFiles().filter((f) => f.startsWith("index-"))).toHaveLength(1);
  });

  it("never counts a file as already migrated when its content is not in the store", async () => {
    const from = folder("plain", { "index.md": "# v1\n" });
    await cli(sb, ["migrate", "--from", from, "--apply"]);
    fs.writeFileSync(path.join(sb.store, unfiled, "index.md"), "# something else\n");
    const r = await cli(sb, ["migrate", "--from", from, "--apply"]);
    expect(r.out).toContain("0 migrated + 1 unfiled + 0 already migrated");
    expect(exists(`${unfiled}/index.md`)).toBe(true);
  });
});

describe("migrate notes written before hashes were kept", () => {
  it("counts them as already migrated by path for the same source and says so", async () => {
    const from = legacy("vault", "SQLite old");
    await cli(sb, ["migrate", "--from", from, "--apply"]);
    for (const f of fs.readdirSync(path.join(sb.store, "decisions"))) {
      const abs = path.join(sb.store, "decisions", f);
      fs.writeFileSync(abs, fs.readFileSync(abs, "utf8").replace(/^migrated_(source|hash): .*\n/gm, ""));
    }
    for (const kind of ["lessons", "projects"]) {
      for (const f of fs.readdirSync(path.join(sb.store, kind))) {
        const abs = path.join(sb.store, kind, f);
        if (f.endsWith(".md")) fs.writeFileSync(abs, fs.readFileSync(abs, "utf8").replace(/^migrated_(source|hash): .*\n/gm, ""));
      }
    }
    const r = await cli(sb, ["migrate", "--from", from, "--apply"]);
    expect(r.out).toContain("0 migrated + 0 unfiled + 3 already migrated");
    expect(r.out).toContain("matched by path alone: 3");
    const other = legacy("vault-other", "SQLite other");
    const o = await cli(sb, ["migrate", "--from", other, "--apply"]);
    expect(o.out).toContain("3 migrated + 0 unfiled + 0 already migrated");
  });
});
