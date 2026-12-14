import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BASE_FIELDS, validateNote } from "../src/core/schema.js";

const FM = (lines: string[], body = "# Retry uploads with backoff\n\nBody.\n") => `---\n${lines.join("\n")}\n---\n${body}`;
const decision = (cues: string[]) =>
  FM(["summary: Uploads retry with exponential backoff", ...cues, "kind: decision", "area: work", "topics: [tooling]", "topic_reason: r", "status: active", "created: 2026-12-01", "updated: 2026-12-01", "session: s"]);
const issues = (rel: string, text: string) => validateNote({ rel, text, areas: ["personal", "work"] });
const errors = (rel: string, text: string) => issues(rel, text).filter((i) => i.level === "error").map((i) => i.message);

describe("cues", () => {
  it("sits after summary in the base field order", () => {
    const base = BASE_FIELDS as readonly string[];
    expect(base.indexOf("cues")).toBe(base.indexOf("summary") + 1);
  });

  it("accepts up to five short phrases after summary, with no unknown-field warning", () => {
    const t = decision(["cues: [flaky network, failed transfer, how long to wait between tries, give up after, timeouts]"]);
    expect(issues("decisions/a.md", t)).toEqual([]);
  });

  it("is optional", () => {
    expect(errors("decisions/a.md", decision([]))).toEqual([]);
  });

  it("refuses more than five", () => {
    expect(errors("decisions/a.md", decision(["cues: [one, two, three, four, five, six]"])).join()).toContain("at most 5");
  });

  it("refuses a cue past 80 characters", () => {
    expect(errors("decisions/a.md", decision([`cues: ["${"word ".repeat(17)}"]`])).join()).toContain("at most 80");
  });

  it("refuses a value that is not a list of phrases", () => {
    expect(errors("decisions/a.md", decision(["cues: flaky network"])).join()).toContain("list");
    expect(errors("decisions/a.md", decision(["cues: [[nested]]"])).join()).toContain("list");
    expect(errors("decisions/a.md", decision(['cues: [""]'])).join()).toContain("empty");
  });

  it("refuses a cue made only of the title's words, and a repeated cue", () => {
    expect(errors("decisions/a.md", decision(["cues: [Backoff uploads]"])).join()).toContain("title");
    expect(errors("decisions/a.md", decision(["cues: [flaky network, Flaky Network]"])).join()).toContain("twice");
  });

  it("must come straight after summary", () => {
    const t = FM(["summary: s", "kind: decision", "cues: [x y]", "area: work", "topics: [tooling]", "topic_reason: r", "status: active", "created: 2026-12-01", "updated: 2026-12-01", "session: s"]);
    expect(errors("decisions/a.md", t).join()).toContain("order");
  });

  it("is refused on daily, weekly and monthly notes, and allowed on a session", () => {
    const daily = FM(["summary: s", "cues: [x y]", "kind: daily", "area: [work]", "status: active", "created: 2026-12-01", "updated: 2026-12-01"], "# 2026-12-01\n\n## Work\nx\n");
    expect(errors("daily/2026-12-01.md", daily).join()).toContain("no cues");
    const session = FM(["summary: s", "cues: [x y]", "kind: session", "area: work", "topics: [tooling]", "topic_reason: r", "status: active", "created: 2026-12-01", "updated: 2026-12-01", "session: s", "outcome: met"]);
    expect(errors("sessions/a.md", session)).toEqual([]);
  });
});

describe("the content describes cues", () => {
  const content = (rel: string) => fs.readFileSync(path.join(__dirname, "..", "content", rel), "utf8");

  it("lists the field in the README of every kind recalled by subject, and in none of the dated roll-ups' templates", () => {
    for (const kind of ["decisions", "lessons", "projects", "people", "todos", "research", "sessions"]) {
      expect(content(`store/${kind}/README.md`), kind).toMatch(/^- `cues`/m);
      expect(content(`store/${kind}/README.md`), kind).toMatch(/^summary: .*\ncues: /m);
    }
    for (const kind of ["daily", "weekly", "monthly"]) expect(content(`store/${kind}/README.md`), kind).not.toMatch(/^cues: /m);
  });

  it("puts cues in the charter's field list and tells the capture to write them, with good and bad examples", () => {
    expect(content("librarian/charter.md")).toMatch(/`cues`/);
    const capture = content("skills/superbrain-capture/SKILL.md");
    expect(capture).toMatch(/cues/);
    expect(capture).toMatch(/[Gg]ood cues/);
    expect(capture).toMatch(/[Bb]ad cues/);
  });
});
