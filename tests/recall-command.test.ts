import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cli } from "./cli-helpers.js";
import { NOTE, registerTopic, sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(async () => {
  sb = sandbox();
  await cli(sb, ["init"]);
  registerTopic(sb, "work", "tooling");
  registerTopic(sb, "personal", "tooling");
});
afterEach(() => sb?.cleanup());

function add(folder: string, name: string, title: string, summary: string, over: Record<string, string> = {}): void {
  const kind = { decisions: "decision", lessons: "lesson", todos: "todo" }[folder]!;
  fs.writeFileSync(path.join(sb.store, folder, `${name}.md`), NOTE({ kind, summary, ...over }, `# ${title}\n\nBody.\n`));
}

const LAST = "keyword pass";

describe("recall", () => {
  it("prints the best matches as m-<n> <path> <title> | <summary>, at most five", async () => {
    for (let i = 0; i < 7; i++) add("decisions", `retry-${i}`, `Use exponential backoff on uploads ${i}`, "Uploads retry with backoff");
    add("decisions", "unrelated", "Pick a font", "We picked a serif font");
    await cli(sb, ["finalise"]);
    const r = await cli(sb, ["recall", "what did we pick for upload retries"]);
    expect(r.code).toBe(0);
    const lines = r.out.split("\n").filter(Boolean);
    const hits = lines.filter((l) => /^m-\d+ decisions\//.test(l));
    expect(hits).toHaveLength(5);
    expect(hits[0]).toMatch(/^m-\d+ decisions\/retry-\d\.md Use exponential backoff on uploads \d \| Uploads retry with backoff$/);
    expect(r.out).not.toContain("unrelated");
    expect(lines[lines.length - 1]).toContain(LAST);
    expect(lines[lines.length - 1]).toContain("Librarian");
  });

  it("ranks a title hit above a summary hit", async () => {
    add("decisions", "a-summary-hit", "Something else", "mentions the cache once");
    add("decisions", "b-title-hit", "The cache layout", "a different thing");
    await cli(sb, ["finalise"]);
    const r = await cli(sb, ["recall", "cache"]);
    expect(r.out.split("\n")[0]).toContain("decisions/b-title-hit.md");
  });

  it("includes superseded, archived and finished notes, marked", async () => {
    add("decisions", "old-choice", "Choose database", "We chose the old database", { status: "superseded", superseded_by: "decisions/new-choice" });
    add("lessons", "stale", "Database tip", "A tip about the database", { kind: "lesson", status: "archived", archive_reason: "retired 2026-12-01" });
    add("todos", "migrate", "Migrate database", "Move the database", { kind: "todo", state: "done", topics: "[tooling]" });
    await cli(sb, ["finalise"]);
    const r = await cli(sb, ["recall", "database"]);
    expect(r.out).toContain("[superseded by decisions/new-choice]");
    expect(r.out).toContain("[archived: retired 2026-12-01]");
    expect(r.out).toContain("[done]");
  });

  it("puts notes of the asked area first and still falls back to other areas", async () => {
    add("decisions", "work-one", "Queue sizing", "queue sizing for work", { area: "work" });
    add("decisions", "home-one", "Queue sizing at home", "queue sizing for home", { area: "personal" });
    await cli(sb, ["finalise"]);
    const r = await cli(sb, ["recall", "queue sizing", "--area", "personal"]);
    const lines = r.out.split("\n");
    expect(lines[0]).toContain("decisions/home-one.md");
    expect(lines[1]).toContain("decisions/work-one.md");
  });

  it("prints nothing held when nothing matches, then the keyword note", async () => {
    add("decisions", "a", "Pick a font", "serif");
    await cli(sb, ["finalise"]);
    const r = await cli(sb, ["recall", "kubernetes ingress"]);
    expect(r.code).toBe(0);
    expect(r.out.split("\n")[0]).toBe("nothing held");
    expect(r.out.trim().split("\n").pop()).toContain(LAST);
  });

  it("rebuilds a stale catalogue before searching", async () => {
    add("decisions", "a", "Pick a font", "serif");
    await cli(sb, ["finalise"]);
    add("decisions", "b", "Adopt a linter", "lint everything");
    const r = await cli(sb, ["recall", "linter"]);
    expect(r.out).toContain("decisions/b.md");
  });

  it("builds the catalogue when it is missing", async () => {
    add("decisions", "a", "Adopt a linter", "lint everything");
    const r = await cli(sb, ["recall", "linter"]);
    expect(r.out).toContain("decisions/a.md");
  });

  it("fails with recall: on stderr, never nothing held, when the catalogue cannot be read", async () => {
    add("decisions", "a", "Adopt a linter", "lint everything");
    fs.rmSync(path.join(sb.store, ".machine/index.md"), { force: true });
    fs.mkdirSync(path.join(sb.store, ".machine/index.md"), { recursive: true });
    const r = await cli(sb, ["recall", "linter"]);
    expect(r.code).not.toBe(0);
    expect(r.err).toMatch(/^recall:/);
    expect(r.out).not.toContain("nothing held");
  });

  it("fails with recall: on a missing store or an empty question", async () => {
    const q = await cli(sb, ["recall"]);
    expect(q.code).toBe(1);
    expect(q.err).toMatch(/^recall:/);
    fs.rmSync(sb.home, { recursive: true, force: true });
    const r = await cli(sb, ["recall", "anything"]);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/^recall:/);
    expect(r.out).toBe("");
  });
});
