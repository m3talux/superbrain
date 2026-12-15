import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(async () => {
  sb = sandbox();
  await cli(sb, ["init"]);
  await cli(sb, ["session", "open", "--id", "s1", "--label", "Fix the loop"]);
});
afterEach(() => sb?.cleanup());

const file = () => path.join(sb.store, "sessions/fix-the-loop.md");
const today = () => /^created: (\S+)/m.exec(fs.readFileSync(file(), "utf8"))![1];

const SECTIONS = ["TLDR", "Goal", "Facts", "Struggles", "Decided and rejected", "Accepted solution", "Owed", "For later", "Refs", "Written to memory"];

function closeNote(outcome: string, skip: string[] = []): void {
  let text = fs.readFileSync(file(), "utf8").replace("outcome: open", `outcome: ${outcome}`);
  text = text.slice(0, text.indexOf("\n# ") + 1) + "# Fix the loop\n\n" + SECTIONS.map((s) => `## ${s}\n${skip.includes(s) ? "" : "None in the conversation."}\n`).join("\n");
  fs.writeFileSync(file(), text);
}

function writeDaily(line: string): void {
  fs.writeFileSync(
    path.join(sb.store, `daily/${today()}.md`),
    `---\nsummary: a day\nkind: daily\narea: [personal]\nstatus: active\ncreated: ${today()}\nupdated: ${today()}\n---\n# ${today()}\n\n## Personal\nA day.\n\n### Sessions\n${line}\n`,
  );
}

describe("session close-check", () => {
  it("fails on a freshly opened note and names what is missing", async () => {
    const r = await cli(sb, ["session", "close-check", "--id", "s1"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("outcome is still open");
    expect(r.err).toContain("section TLDR is empty");
    expect(r.err).toContain(`daily/${today()}.md`);
  });

  it("fails when the outcome is still open even though every section is filled", async () => {
    closeNote("open");
    writeDaily("- [[sessions/fix-the-loop]], met, personal: fixed it");
    const r = await cli(sb, ["session", "close-check", "--id", "s1"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("outcome is still open");
    expect(r.err).not.toContain("section");
    expect(r.err).not.toContain("daily");
  });

  it("fails naming only the section left empty", async () => {
    closeNote("met", ["Owed"]);
    writeDaily("- [[sessions/fix-the-loop]], met, personal: fixed it");
    const r = await cli(sb, ["session", "close-check", "--id", "s1"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("section Owed is empty");
    expect(r.err.split("\n").filter(Boolean)).toHaveLength(1);
  });

  it("treats a bare None as empty", async () => {
    closeNote("met");
    fs.writeFileSync(file(), fs.readFileSync(file(), "utf8").replace("## Refs\nNone in the conversation.", "## Refs\nNone."));
    writeDaily("- [[sessions/fix-the-loop]], met, personal: fixed it");
    const r = await cli(sb, ["session", "close-check", "--id", "s1"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("section Refs");
  });

  it("fails when the daily has no line for the session", async () => {
    closeNote("met");
    writeDaily("- [[sessions/another-one]], met, personal: other");
    const r = await cli(sb, ["session", "close-check", "--id", "s1"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("no line for sessions/fix-the-loop");
  });

  it("passes when sections are filled, the outcome is set and the daily carries the line", async () => {
    closeNote("partly met");
    writeDaily("- [[sessions/fix-the-loop]], partly met, personal: fixed some of it");
    const r = await cli(sb, ["session", "close-check", "--id", "s1"]);
    expect(r.err).toBe("");
    expect(r.code).toBe(0);
    expect(r.out).toContain("closed");
  });

  it("reads the id from standard input and fails on an unknown session", async () => {
    closeNote("met");
    writeDaily("- [[sessions/fix-the-loop]], met, personal: done");
    expect((await cli(sb, ["session", "close-check"], { stdin: JSON.stringify({ session_id: "s1" }) })).code).toBe(0);
    const none = await cli(sb, ["session", "close-check", "--id", "ghost"]);
    expect(none.code).toBe(1);
    expect(none.err).toContain("ghost");
    const noId = await cli(sb, ["session", "close-check"]);
    expect(noId.code).toBe(1);
    expect(noId.err).toContain("--id");
  });
});
