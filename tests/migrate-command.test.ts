import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseNote } from "../src/core/frontmatter.js";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "migrate");
const LEGACY = path.join(fixtures, "legacy-vault");
const ADOPTED = path.join(fixtures, "adopted");

let sb: Sandbox;
beforeEach(async () => {
  sb = sandbox();
  await cli(sb, ["init"]);
});
afterEach(() => sb?.cleanup());

function hashTree(root: string): string {
  const h = crypto.createHash("sha256");
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const abs = path.join(dir, e.name);
      h.update(path.relative(root, abs));
      if (e.isDirectory()) walk(abs);
      else h.update(fs.readFileSync(abs));
    }
  };
  walk(root);
  return h.digest("hex");
}

const read = (rel: string) => fs.readFileSync(path.join(sb.store, rel), "utf8");
const exists = (rel: string) => fs.existsSync(path.join(sb.store, rel));
const fm = (rel: string) => parseNote(read(rel));

describe("migrate dry run", () => {
  it("reports every group, writes nothing and adds up to the files read", async () => {
    const before = hashTree(sb.root);
    const sourceBefore = hashTree(LEGACY);
    const r = await cli(sb, ["migrate", "--from", LEGACY]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("dry run");
    expect(r.out).toContain("files read: 18 = 10 migrated + 7 unfiled + 0 already migrated + 1 skipped");
    expect(r.out).toMatch(/project\s+3 found.*projects\//);
    expect(r.out).toMatch(/decision\s+3 found.*decisions\//);
    expect(r.out).toContain("decisions/2026-03-10-use-sqlite.md -> decisions/use-sqlite.md");
    expect(r.out).toContain("topics to add");
    expect(r.out).toContain("garden-planner");
    expect(r.out).toContain("collision");
    expect(r.out).toContain("left for the Librarian");
    expect(r.out).toContain(".trash");
    expect(hashTree(sb.root)).toBe(before);
    expect(hashTree(LEGACY)).toBe(sourceBefore);
  });
});

describe("migrate --apply", () => {
  it("writes notes that pass the repository lint with no errors", async () => {
    const r = await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    expect(r.code).toBe(0);
    const lint = await cli(sb, ["lint"]);
    expect(lint.code).toBe(0);
    expect(lint.out).toMatch(/^.*0 errors/m);
    expect(lint.out).toContain("in 10 notes");
  });

  it("leaves the source vault byte for byte as it was", async () => {
    const before = hashTree(LEGACY);
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    expect(hashTree(LEGACY)).toBe(before);
  });

  it("rewrites a dated decision, keeps its date in created and maps statuses", async () => {
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    expect(exists("decisions/use-sqlite.md")).toBe(true);
    const d = fm("decisions/use-sqlite.md");
    expect(d.keys.slice(0, 11)).toEqual(["id", "summary", "kind", "area", "topics", "topic_reason", "status", "created", "updated", "session", "migrated_from"]);
    expect(d.data.created).toBe("2026-03-10");
    expect(d.data.area).toBe("personal");
    expect(d.data.topics).toEqual(["garden-planner"]);
    expect(d.data.summary).toBe("2026-03-10: Use SQLite for the planner");
    expect(d.data.session).toBe("migration-from-superbrain-0.x");
    expect(d.data.migrated_path).toBe("decisions/2026-03-10-use-sqlite.md");
    expect(String(d.data.id)).toMatch(/^m-\d+$/);

    const skip = fm("decisions/skip-docker.md");
    expect(skip.data.status).toBe("superseded");
    expect(skip.data.superseded_by).toBe("decisions/use-sqlite.md");
    expect(skip.data.legacy_status).toBe("done");

    const arch = fm("decisions/use-sqlite-2.md");
    expect(arch.data.status).toBe("archived");
    expect(String(arch.data.archive_reason)).toContain("archived");
    expect(arch.data.created).toBe("2026-06-01");
  });

  it("keeps a status with no equivalent in an extra field", async () => {
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    const p = fm("projects/pottery-class.md");
    expect(p.data.status).toBe("active");
    expect(p.data.legacy_status).toBe("paused");
    expect(p.data.topics).toEqual(["pottery-class"]);
    const q = fm("projects/garden-planner-2025-q4.md");
    expect(q.data.legacy_status).toBe("archived");
    expect(q.data.topics).toEqual(["garden-planner"]);
    expect(q.data.legacy_project).toBeUndefined();
  });

  it("registers topics from the migration, project topics with a hub", async () => {
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    const reg = read(".machine/topics/personal.md");
    expect(reg).toContain("## garden-planner\ntopic_type: project\nhub: projects/garden-planner.md");
    expect(reg).toContain("## migrated-notes\ntopic_type: general");
    expect(reg).toMatch(/reason: .*migration/);
    expect(fm("people/sam-rivera.md").data.topics).toBeUndefined();
    expect(fm("lessons/back-up-before-migrating.md").data.topics).toEqual(["garden-planner"]);
    expect(fm("daily/2026-06-11.md").data.topics).toBeUndefined();
  });

  it("builds a daily with the area section the schema asks for", async () => {
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    const d = fm("daily/2026-06-11.md");
    expect(d.data.area).toEqual(["personal"]);
    expect(d.body).toContain("## Personal");
    expect(d.body).not.toMatch(/^## Morning/m);
    expect(d.body).toContain("**Morning**");
  });

  it("names a session for what it did and keeps its own id", async () => {
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    const s = fm("sessions/bed-editor-sketch.md");
    expect(s.data.session).toBe("sess-garden-1");
    expect(s.data.kind).toBe("session");
  });

  it("rewrites wikilinks to migrated notes and leaves the rest alone", async () => {
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    const d = read("decisions/use-sqlite.md");
    expect(d).toContain("[[projects/garden-planner]]");
    expect(d).toContain("[[lessons/back-up-before-migrating|the backup lesson]]");
    const l = read("lessons/back-up-before-migrating.md");
    expect(l).toContain("[[decisions/use-sqlite#why]]");
    expect(l).toContain("[[no-such-note]]");
    expect(read("projects/garden-planner.md")).toContain("[[decisions/use-sqlite]]");
  });

  it("copies everything else unchanged to unfiled and writes a brief", async () => {
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    const un = ".machine/migration/unfiled";
    for (const rel of ["capture/2026-05-02-seed-order.md", "meta/preferences.md", "projects/map-of-notes.md", "capture/untyped.md", "capture/broken.md", "capture/mystery.md", "index.md"]) {
      expect(fs.readFileSync(path.join(sb.store, un, rel))).toEqual(fs.readFileSync(path.join(LEGACY, rel)));
    }
    expect(exists(`${un}/.trash/old-idea.md`)).toBe(false);
    const brief = read(".machine/migration/filing-brief.md");
    expect(brief).toContain("capture/broken.md");
    expect(brief).toContain("job:curate");
    expect(brief).toContain("meta/preferences.md");
  });

  it("sends a note whose front matter cannot be read to unfiled and finishes the run", async () => {
    const r = await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("capture/broken.md");
    expect(exists(".machine/migration/unfiled/capture/broken.md")).toBe(true);
    expect(exists("lessons/broken-front-matter.md")).toBe(false);
  });

  it("writes a log naming every source file and where it went", async () => {
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    const logs = fs.readdirSync(path.join(sb.store, ".machine/meta")).filter((f) => f.startsWith("migration-"));
    expect(logs).toHaveLength(1);
    const log = read(`.machine/meta/${logs[0]}`);
    expect(log).toContain("`decisions/2026-03-10-use-sqlite.md` -> `decisions/use-sqlite.md`");
    expect(log).toContain("`.trash/old-idea.md` -> skipped");
    expect(log).toContain("`capture/broken.md` -> `.machine/migration/unfiled/capture/broken.md`");
    expect(log.match(/^- `/gm)).toHaveLength(18);
  });

  it("migrates nothing twice", async () => {
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    const before = hashTree(sb.store);
    const r = await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("0 migrated + 0 unfiled + 17 already migrated + 1 skipped");
    expect(r.out).toContain("nothing to migrate");
    expect(hashTree(sb.store)).toBe(before);
  });

  it("migrates nothing twice even after the Librarian has renamed a note", async () => {
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    fs.renameSync(path.join(sb.store, "decisions/use-sqlite.md"), path.join(sb.store, "decisions/sqlite-for-planner.md"));
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    expect(exists("decisions/use-sqlite.md")).toBe(false);
  });

  it("files into the area named with --area and refuses an unknown one", async () => {
    const bad = await cli(sb, ["migrate", "--from", LEGACY, "--area", "nowhere"]);
    expect(bad.code).toBe(1);
    expect(bad.err).toContain("nowhere");
    await cli(sb, ["migrate", "--from", LEGACY, "--area", "work", "--apply"]);
    expect(fm("decisions/use-sqlite.md").data.area).toBe("work");
    expect(read(".machine/topics/work.md")).toContain("## garden-planner");
    expect(fm("daily/2026-06-11.md").body).toContain("## Work");
    expect((await cli(sb, ["lint"])).code).toBe(0);
  });

  it("keeps a topic that is already in the register and does not list it twice", async () => {
    fs.appendFileSync(path.join(sb.store, ".machine/topics/personal.md"), "\n## garden-planner\ntopic_type: general\ndescription: mine\nborders: none\naliases: none\nstatus: live\ndecided: 2026-01-01\nreason: own\n");
    await cli(sb, ["migrate", "--from", LEGACY, "--apply"]);
    expect(read(".machine/topics/personal.md").match(/^## garden-planner$/gm)).toHaveLength(1);
    expect((await cli(sb, ["lint"])).code).toBe(0);
  });

  it("sends a note the lint would reject to unfiled instead of writing it", async () => {
    const src = path.join(sb.root, "big");
    fs.mkdirSync(path.join(src, "lessons"), { recursive: true });
    fs.writeFileSync(path.join(src, "lessons/huge.md"), `---\ntype: lesson\n---\n# Huge\n\n${"word ".repeat(30000)}\n`);
    fs.writeFileSync(path.join(src, "lessons/small.md"), "---\ntype: lesson\n---\n# Small\n\nfine\n");
    fs.writeFileSync(path.join(src, ".superbrain"), "superbrain-owned\n");
    const r = await cli(sb, ["migrate", "--from", src, "--apply"]);
    expect(r.code).toBe(0);
    expect(exists("lessons/huge.md")).toBe(false);
    expect(exists(".machine/migration/unfiled/lessons/huge.md")).toBe(true);
    expect(exists("lessons/small.md")).toBe(true);
    expect((await cli(sb, ["lint"])).code).toBe(0);
  });

  it("cuts a long first line into a summary of at most 200 characters on a word boundary", async () => {
    const src = path.join(sb.root, "long");
    fs.mkdirSync(path.join(src, "lessons"), { recursive: true });
    fs.writeFileSync(path.join(src, ".superbrain"), "superbrain-owned\n");
    fs.writeFileSync(path.join(src, "lessons/long.md"), `---\ntype: lesson\n---\nThe ${"quick ".repeat(60)}end. More text.\n`);
    await cli(sb, ["migrate", "--from", src, "--apply"]);
    const s = String(fm("lessons/long.md").data.summary);
    expect(s.length).toBeLessThanOrEqual(200);
    expect(s.length).toBeGreaterThan(190);
    expect(s.endsWith("quick")).toBe(true);
  });
});

describe("migrate from a plain Markdown folder", () => {
  it("copies every note to unfiled and migrates none", async () => {
    const before = hashTree(ADOPTED);
    const r = await cli(sb, ["migrate", "--from", ADOPTED, "--apply"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("files read: 4 = 0 migrated + 4 unfiled");
    expect(fs.readFileSync(path.join(sb.store, ".machine/migration/unfiled/journal/trip.md"), "utf8")).toBe(fs.readFileSync(path.join(ADOPTED, "journal/trip.md"), "utf8"));
    expect(hashTree(ADOPTED)).toBe(before);
    expect(read(".machine/migration/filing-brief.md")).toContain("reading/book-notes.md");
    expect((await cli(sb, ["lint"])).code).toBe(0);
  });
});

describe("migrate source rules", () => {
  it("refuses the store, a folder inside it and a folder holding it", async () => {
    for (const from of [sb.store, path.join(sb.store, "decisions"), sb.home, sb.root]) {
      const r = await cli(sb, ["migrate", "--from", from, "--apply"]);
      expect(r.code).toBe(1);
      expect(r.err).toMatch(/store/);
    }
  });

  it("refuses a missing folder", async () => {
    const r = await cli(sb, ["migrate", "--from", path.join(sb.root, "nope")]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("nope");
  });

  it("finds the vault from vault-path, then from vault, under the SuperBrain home", async () => {
    const none = await cli(sb, ["migrate"]);
    expect(none.code).toBe(1);
    expect(none.err).toContain("--from");
    fs.mkdirSync(sb.home, { recursive: true });
    fs.cpSync(ADOPTED, path.join(sb.home, "vault"), { recursive: true });
    const viaVault = await cli(sb, ["migrate"]);
    expect(viaVault.out).toContain(path.join(sb.home, "vault"));
    fs.writeFileSync(path.join(sb.home, "vault-path"), `${LEGACY}\n`);
    const viaPath = await cli(sb, ["migrate"]);
    expect(viaPath.out).toContain(`source: ${LEGACY}`);
  });

  it("needs a store", async () => {
    fs.rmSync(sb.home, { recursive: true, force: true });
    const r = await cli(sb, ["migrate", "--from", LEGACY]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("init");
  });
});
