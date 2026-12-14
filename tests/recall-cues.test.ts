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

const add = (name: string, title: string, summary: string, cues?: string) =>
  fs.writeFileSync(path.join(sb.store, "decisions", `${name}.md`), NOTE({ summary, ...(cues ? { cues } : {}) }, `# ${title}\n\nBody.\n`));

describe("recall scores cues", () => {
  it("finds a note by a cue the title and summary do not share", async () => {
    add("retry", "Use exponential backoff on uploads", "Uploads retry with a growing wait", "[flaky connection]");
    await cli(sb, ["finalise"]);
    const r = await cli(sb, ["recall", "what about a flaky connection"]);
    expect(r.out.split("\n")[0]).toContain("decisions/retry.md");
  });

  it("ranks a cue hit between a title hit and a summary hit", async () => {
    add("a-summary", "Something else", "mentions the cache once");
    add("b-cue", "Another thing", "a different subject", "[cache]");
    add("c-title", "The cache layout", "a third subject");
    await cli(sb, ["finalise"]);
    const lines = (await cli(sb, ["recall", "cache"])).out.split("\n");
    expect(lines[0]).toContain("decisions/c-title.md");
    expect(lines[1]).toContain("decisions/b-cue.md");
    expect(lines[2]).toContain("decisions/a-summary.md");
  });

  it("prints the line in the same form, without the cues", async () => {
    add("retry", "Use exponential backoff on uploads", "Uploads retry with a growing wait", "[flaky connection]");
    await cli(sb, ["finalise"]);
    const r = await cli(sb, ["recall", "flaky connection"]);
    expect(r.out.split("\n")[0]).toMatch(/^m-\d+ decisions\/retry\.md Use exponential backoff on uploads \| Uploads retry with a growing wait$/);
  });
});
