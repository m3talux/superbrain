import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseNote } from "../src/core/frontmatter.js";
import { validateNote } from "../src/core/schema.js";
import { cli } from "./cli-helpers.js";
import { registerTopic, sandbox, type Sandbox } from "./helpers.js";

const FACTS = [
  "- 2026-03-14, the user: The user is moving from Berlin to Lisbon.",
  '- 2026-05-02 ("the first Saturday in May"), the user: The user\'s move to Lisbon is set for 2026-05-02. Replaces: the move date 2026-04-18 in [[sessions/first-look-at-flats-in-lisbon]].',
  '- 2026-03-10 ("last Tuesday"), the user: Dana, the user\'s sister, started a job as a nurse in Porto.',
  "- 2026-03-14, the user: The user switched from Vim to Zed as a code editor.",
  "- 2026-03, the agent: The agent recommended the Alfama district of Lisbon to the user for a quiet flat.",
  "- 2026-03-14: The user prefers a flat with a balcony.",
];

const sessionNote = (facts: string[]) => `---
id: m-1
summary: "Planning the move to Lisbon. Facts: the move date, the user's new editor, Dana's new job"
cues: [relocating abroad, moving house, switched code editor, sister's new job]
kind: session
area: personal
topics: [home]
topic_reason: the session was about the user's own move
status: active
created: 2026-03-14
updated: 2026-03-14
session: s-1
outcome: met
---
# Planning the move to Lisbon

## TLDR
The user planned the move to Lisbon and settled its date.

## Goal
The user asked at 10:02: "help me plan the move".
Met: the date is set.

## Facts
${facts.join("\n")}

## Struggles
None in the conversation.

## Decided and rejected
None in the conversation.

## Accepted solution
A move on 2026-05-02.

## Owed
None in the conversation.

## For later
None in the conversation.

## Refs
None in the conversation.

## Written to memory
None in the conversation.
`;

const issues = (text: string) => validateNote({ rel: "sessions/planning-the-move-to-lisbon.md", text, areas: ["personal", "work"], requireId: true });

describe("a session note's Facts section", () => {
  let sb: Sandbox;
  beforeEach(async () => {
    sb = sandbox();
    await cli(sb, ["init"]);
    registerTopic(sb, "personal", "home");
  });
  afterEach(() => sb?.cleanup());

  it("passes lint with no errors and no warnings when every line keeps the form", async () => {
    fs.writeFileSync(path.join(sb.store, "sessions/planning-the-move-to-lisbon.md"), sessionNote(FACTS));
    const r = await cli(sb, ["lint"]);
    expect(r.out).toContain("0 errors, 0 warnings in 1 notes");
    expect(r.code).toBe(0);
  });

  it("is reported by lint when a line breaks the form", async () => {
    fs.writeFileSync(path.join(sb.store, "sessions/planning-the-move-to-lisbon.md"), sessionNote([...FACTS, "- The user likes tea."]));
    const r = await cli(sb, ["lint"]);
    expect(r.code).toBe(1);
    expect(r.out).toContain('sessions/planning-the-move-to-lisbon.md: error: a line in Facts must read "- <date>');
    expect(r.out).toContain("- The user likes tea.");
  });

  it("names each line that breaks the form and no line that keeps it", () => {
    const bad = ["- The user likes tea.", "- 14 March, the user: The user moved.", "The user owns a bike.", "- 2026-03-14 the user moved house"];
    const found = issues(sessionNote([...FACTS, ...bad])).map((i) => i.message);
    expect(found).toHaveLength(bad.length);
    bad.forEach((line, n) => expect(found[n]).toContain(line));
  });

  it("accepts the empty forms every section takes", () => {
    expect(issues(sessionNote(["None in the conversation."]))).toEqual([]);
    expect(issues(sessionNote(["Not recorded: the digest held only the agent's replies."]))).toEqual([]);
  });

  it("checks nothing outside the Facts section", () => {
    const text = sessionNote(FACTS).replace("A move on 2026-05-02.", "- not a fact line, and not in Facts");
    expect(issues(text)).toEqual([]);
  });

  it("is checked in session notes only", () => {
    const decision = sessionNote(["- no date here"]).replace("kind: session", "kind: decision").replace("outcome: met\n", "");
    const found = validateNote({ rel: "decisions/move-to-lisbon.md", text: decision, areas: ["personal", "work"], requireId: true });
    expect(found.map((i) => i.message).join()).not.toContain("Facts");
  });
});

describe("the session template and the Facts section", () => {
  let sb: Sandbox;
  beforeEach(async () => {
    sb = sandbox();
    await cli(sb, ["init"]);
  });
  afterEach(() => sb?.cleanup());

  const file = (name: string) => path.join(sb.store, "sessions", name);

  it("opens a note with an empty Facts section after Goal", async () => {
    await cli(sb, ["session", "open", "--id", "s1", "--label", "Plan the move"]);
    const body = parseNote(fs.readFileSync(file("plan-the-move.md"), "utf8")).body;
    expect(body).toMatch(/## Goal\n\n## Facts\n\n## Struggles\n/);
  });

  it("does not pass close-check while Facts is empty", async () => {
    await cli(sb, ["session", "open", "--id", "s1", "--label", "Plan the move"]);
    const r = await cli(sb, ["session", "close-check", "--id", "s1"]);
    expect(r.err).toContain("section Facts is empty");
  });

  it("drops the empty Facts section from a session the tool closes as ended unclosed", async () => {
    await cli(sb, ["session", "open", "--id", "old", "--label", "Old work"]);
    fs.writeFileSync(file("old-work.md"), fs.readFileSync(file("old-work.md"), "utf8").replace(/^created: .*$/m, "created: 2020-01-01"));
    await cli(sb, ["session", "open", "--id", "new", "--label", "New work"]);
    const n = parseNote(fs.readFileSync(file("old-work.md"), "utf8"));
    expect(n.data.outcome).toBe("ended unclosed");
    expect(n.body).not.toContain("## Facts");
    expect(n.body).toMatch(/## Goal\n\n## Struggles\n/);
  });

  it("keeps facts a close already wrote when the session still ends unclosed", async () => {
    await cli(sb, ["session", "open", "--id", "old", "--label", "Old work"]);
    const text = fs.readFileSync(file("old-work.md"), "utf8").replace(/^created: .*$/m, "created: 2020-01-01").replace("## Facts\n", "## Facts\n- 2020-01-01, the user: The user owns a bike.\n");
    fs.writeFileSync(file("old-work.md"), text);
    await cli(sb, ["session", "open", "--id", "new", "--label", "New work"]);
    expect(fs.readFileSync(file("old-work.md"), "utf8")).toContain("## Facts\n- 2020-01-01, the user: The user owns a bike.\n");
  });
});
