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

const KIND: Record<string, string> = { decisions: "decision", lessons: "lesson", todos: "todo" };
function add(folder: string, name: string, title: string, summary: string, over: Record<string, string> = {}): void {
  fs.writeFileSync(path.join(sb.store, folder, `${name}.md`), NOTE({ kind: KIND[folder], summary, ...over }, `# ${title}\n\nBody.\n`));
}

async function ask(question: string): Promise<string[]> {
  await cli(sb, ["finalise"]);
  const r = await cli(sb, ["recall", question]);
  expect(r.code).toBe(0);
  return r.out.split("\n").filter((l) => /^m-\d+ /.test(l));
}

describe("the keyword pass", () => {
  it("matches plural and tense variants of a word", async () => {
    add("decisions", "retry", "Retry a failed upload", "One more try");
    expect((await ask("how many retries were allowed"))[0]).toContain("decisions/retry.md");
  });

  it("scores a phrase above the same words scattered", async () => {
    add("decisions", "a-scattered", "Pool sizes for each connection", "set by load");
    add("decisions", "b-phrase", "Size the connection pool by load", "set by load");
    expect((await ask("connection pool"))[0]).toContain("decisions/b-phrase.md");
  });

  it("ignores the question's stop words", async () => {
    add("decisions", "about", "What we have about it", "and so on");
    expect(await ask("what do we have about it")).toEqual([]);
    add("decisions", "retries", "Retry uploads", "Up to five tries, then give up");
    expect(await ask("who signed up")).toEqual([]);
  });

  it("breaks a tie by the most recently updated note", async () => {
    add("decisions", "a-older", "Cache layout", "how it is laid out", { updated: "2026-11-01" });
    add("decisions", "b-newer", "Cache layout", "how it is laid out", { updated: "2026-12-05" });
    const lines = await ask("cache layout");
    expect(lines[0]).toContain("decisions/b-newer.md");
    expect(lines[1]).toContain("decisions/a-older.md");
  });

  it("prefers the area the question names", async () => {
    add("decisions", "a-work", "Budget for the queue", "queue budget", { area: "work" });
    add("decisions", "b-home", "Budget for the queue", "queue budget", { area: "personal" });
    expect((await ask("my personal queue budget"))[0]).toContain("decisions/b-home.md");
  });

  it("prefers the kind the question names", async () => {
    add("decisions", "a-decision", "Caching on the edge", "edge caching");
    add("lessons", "b-lesson", "Caching on the edge", "edge caching");
    expect((await ask("which lesson about edge caching"))[0]).toContain("lessons/b-lesson.md");
    expect((await ask("what did we decide about edge caching"))[0]).toContain("decisions/a-decision.md");
  });

  it("still prints at most five lines in the same form", async () => {
    for (let i = 0; i < 7; i++) add("decisions", `retry-${i}`, `Retry uploads ${i}`, "Uploads retry");
    const lines = await ask("upload retries");
    expect(lines).toHaveLength(5);
    for (const l of lines) expect(l).toMatch(/^m-\d+ decisions\/retry-\d\.md Retry uploads \d \| Uploads retry$/);
  });

  it("rebuilds a catalogue written in an older form before searching", async () => {
    add("decisions", "a", "Adopt a linter", "lint everything");
    await cli(sb, ["finalise"]);
    const index = path.join(sb.store, ".machine/index.md");
    fs.writeFileSync(index, "# Catalogue\nm-1 decisions/a.md Adopt a linter | lint everything | decision | work | active\n");
    const r = await cli(sb, ["recall", "linter"]);
    expect(r.out.split("\n")[0]).toMatch(/^m-1 decisions\/a\.md Adopt a linter \| lint everything$/);
    expect(fs.readFileSync(index, "utf8")).toContain("| active | 2026-12-01");
  });
});
