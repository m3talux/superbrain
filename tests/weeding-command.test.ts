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
});
afterEach(() => sb?.cleanup());

const put = (rel: string, text: string) => fs.writeFileSync(path.join(sb.store, rel), text);
const list = () => fs.readFileSync(path.join(sb.store, ".machine/weeding.md"), "utf8");
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

describe("weeding", () => {
  it("writes an empty list and prints zero flags for a clean store", async () => {
    put("decisions/a.md", NOTE());
    const r = await cli(sb, ["weeding"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("0 flags");
    expect(r.out).not.toContain("weeding due");
    expect(list()).toContain("0 flags");
  });

  it("flags a link to a note that does not exist and ignores code fences", async () => {
    put("decisions/a.md", NOTE({}, "# A\n\nSee [[lessons/missing]] and [[decisions/b]].\n\n```\n[[lessons/in-a-fence]]\n```\n"));
    put("decisions/b.md", NOTE());
    const r = await cli(sb, ["weeding"]);
    expect(list()).toContain("decisions/a.md");
    expect(list()).toContain("lessons/missing");
    expect(list()).not.toContain("in-a-fence");
    expect(list()).not.toMatch(/decisions\/b\]\], which/);
    expect(r.out).toContain("broken link: 1");
  });

  it("flags a note past 500 lines", async () => {
    put("lessons/long.md", NOTE({ kind: "lesson" }, `# Long\n${"line\n".repeat(520)}`));
    const r = await cli(sb, ["weeding"]);
    expect(r.out).toContain("too long: 1");
    expect(list()).toContain("lessons/long.md");
  });

  it("flags a superseded note with no pointer or a pointer to nowhere, not one pointing at a real note", async () => {
    put("decisions/real.md", NOTE({}, "# Real\n"));
    put("decisions/no-pointer.md", NOTE({ status: "superseded" }, "# No pointer\n"));
    put("decisions/dead-pointer.md", NOTE({ status: "superseded", superseded_by: "decisions/ghost" }, "# Dead pointer\n"));
    put("decisions/good-pointer.md", NOTE({ status: "superseded", superseded_by: "[[decisions/real]]" }, "# Good pointer\n"));
    const r = await cli(sb, ["weeding"]);
    expect(r.out).toContain("superseded without a successor: 2");
    expect(list()).toContain("decisions/no-pointer.md");
    expect(list()).toContain("decisions/dead-pointer.md");
    expect(list()).not.toContain("good-pointer");
  });

  it("flags an active note whose topic is retired", async () => {
    registerTopic(sb, "work", "old-tool", { status: "retired" });
    put("decisions/uses-old.md", NOTE({ topics: "[old-tool]" }));
    put("decisions/uses-new.md", NOTE());
    const r = await cli(sb, ["weeding"]);
    expect(r.out).toContain("retired topic: 1");
    expect(list()).toContain("decisions/uses-old.md");
  });

  it("flags duplicate titles in one folder but not across folders", async () => {
    put("decisions/one.md", NOTE({}, "# Same title\n"));
    put("decisions/two.md", NOTE({}, "# Same Title\n"));
    put("lessons/three.md", NOTE({ kind: "lesson" }, "# Same title\n"));
    const r = await cli(sb, ["weeding"]);
    expect(r.out).toContain("duplicate title: 1");
    expect(list()).toMatch(/decisions\/one\.md.*decisions\/two\.md/);
  });

  it("rebuilds the list from scratch on every run", async () => {
    put("decisions/a.md", NOTE({}, "# A\n\n[[lessons/missing]]\n"));
    await cli(sb, ["weeding"]);
    put("decisions/a.md", NOTE());
    await cli(sb, ["weeding"]);
    expect(list()).toContain("0 flags");
    expect(list()).not.toContain("missing");
  });

  it("prints weeding due past twenty flags", async () => {
    for (let i = 0; i < 21; i++) put(`decisions/n-${i}.md`, NOTE({}, `# N${i}\n\n[[lessons/missing-${i}]]\n`));
    await cli(sb, ["weeding"]);
    const r = await cli(sb, ["weeding"]);
    expect(r.out).toContain("weeding due");
  });

  it("is not due at exactly twenty flags with a recent pass", async () => {
    for (let i = 0; i < 20; i++) put(`decisions/n-${i}.md`, NOTE({}, `# N${i}\n\n[[lessons/missing-${i}]]\n`));
    fs.mkdirSync(path.join(sb.store, ".machine/meta"), { recursive: true });
    put(".machine/meta/weeding-log.md", `# Weeding log\n- ${daysAgo(3)}: 12 flags: 12 applied, 0 dismissed\n`);
    expect((await cli(sb, ["weeding"])).out).not.toContain("weeding due");
  });

  it("prints weeding due when the last pass is over thirty days old and a flag exists", async () => {
    put("decisions/a.md", NOTE({}, "# A\n\n[[lessons/missing]]\n"));
    fs.mkdirSync(path.join(sb.store, ".machine/meta"), { recursive: true });
    put(".machine/meta/weeding-log.md", `# Weeding log\n- ${daysAgo(45)}: 3 flags: 3 applied, 0 dismissed\n`);
    expect((await cli(sb, ["weeding"])).out).toContain("weeding due");
  });

  it("is not due when the last pass is old but nothing is flagged", async () => {
    put("decisions/a.md", NOTE());
    fs.mkdirSync(path.join(sb.store, ".machine/meta"), { recursive: true });
    put(".machine/meta/weeding-log.md", `# Weeding log\n- ${daysAgo(90)}: 3 flags: 3 applied, 0 dismissed\n`);
    expect((await cli(sb, ["weeding"])).out).not.toContain("weeding due");
  });

  it("measures staleness from the oldest note when no pass was ever logged", async () => {
    put("decisions/a.md", NOTE({ created: daysAgo(60), updated: daysAgo(60) }, "# A\n\n[[lessons/missing]]\n"));
    expect((await cli(sb, ["weeding"])).out).toContain("weeding due");
    put("decisions/a.md", NOTE({ created: daysAgo(2), updated: daysAgo(2) }, "# A\n\n[[lessons/missing]]\n"));
    expect((await cli(sb, ["weeding"])).out).not.toContain("weeding due");
  });

  it("fails without a store", async () => {
    fs.rmSync(sb.home, { recursive: true, force: true });
    const r = await cli(sb, ["weeding"]);
    expect(r.code).toBe(1);
  });
});
