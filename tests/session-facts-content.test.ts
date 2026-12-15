import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FACTS_SECTION, validateNote } from "../src/core/schema.js";

const root = path.join(__dirname, "..");
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

const readme = read("content/store/sessions/README.md");
const close = read("content/skills/superbrain-close/SKILL.md");
const recall = read("content/skills/superbrain-recall/SKILL.md");
const charter = read("content/librarian/charter.md");

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

describe("the Facts section in the shipped words", () => {
  it("is defined once, in the sessions README, under the name the schema checks", () => {
    expect(readme).toContain(`## ${FACTS_SECTION}\n- <date>`);
    expect(readme).toMatch(/^- <date> \("<the words as said>"\), <who stated it>: <the fact>/m);
  });

  it("has every example line in the README pass the check", () => {
    const example = /```\n(- \d{4}[\s\S]*?)```/.exec(readme)?.[1];
    expect(example).toBeDefined();
    const lines = example!.trim().split("\n");
    expect(lines.length).toBeGreaterThanOrEqual(4);
    const note = `---\nsummary: x\nkind: session\narea: work\ntopics: [t]\nstatus: active\ncreated: 2026-03-14\nupdated: 2026-03-14\nsession: s\noutcome: met\n---\n# x\n\n## ${FACTS_SECTION}\n${lines.join("\n")}\n`;
    expect(validateNote({ rel: "sessions/x.md", text: note }).filter((i) => i.message.includes(FACTS_SECTION))).toEqual([]);
  });

  it("is named the same in the close skill as in the README", () => {
    expect(close).toContain(`\`## ${FACTS_SECTION}\``);
    expect(close).toContain("`sessions/` README");
  });

  it("has the close skill find, date and check each fact, keep them all in a long session, and leave decisions and lessons to their notes", () => {
    expect(close).toMatch(/resolve|work(ed)? out/i);
    expect(close).toMatch(/stands? on its own/);
    expect(close).toMatch(/never "he", "she", "it" or "they"/);
    expect(close).toMatch(/nobody could ask about/);
    expect(close).toMatch(/very long session/i);
    expect(close).toMatch(/every fact/i);
    expect(close).toMatch(/never repeats? a decision or lesson/i);
  });

  it("has the close skill set cues and summary from the facts' subjects", () => {
    expect(close).toMatch(/`cues`[^\n]*subjects|subjects[^\n]*`cues`/);
    expect(close).toMatch(/`summary`/);
  });

  it("has the close skill work from a transcript and date the note by the session, never today", () => {
    expect(close).toMatch(/transcript/);
    expect(close).toMatch(/an import/);
    expect(close).toMatch(/the session's date/);
    expect(close).toMatch(/Never write today's date/);
    expect(close).toContain("never writes what it was not told or cannot read in the store");
    expect(close).toMatch(/`ended unclosed`[^.]*stays as it is/);
  });

  it("has the charter say a session note keeps the session's facts", () => {
    expect(charter).toContain(`\`## ${FACTS_SECTION}\``);
  });

  it("has recall answer from the facts, give the date, and treat the later fact as current", () => {
    expect(recall).toContain(`\`## ${FACTS_SECTION}\``);
    expect(recall).toMatch(/later-dated/);
    expect(recall).toMatch(/replaced/);
    expect(recall).toMatch(/when something happened[^.]*date/i);
    expect(recall).toMatch(/never a guess/);
    expect(recall.trimEnd().split("\n").length).toBeLessThanOrEqual(85);
  });

  it("names no benchmark anywhere in the shipped content", () => {
    for (const f of files(path.join(root, "content"))) {
      expect(fs.readFileSync(f, "utf8"), path.relative(root, f)).not.toMatch(/benchmark|longmemeval/i);
    }
  });
});
