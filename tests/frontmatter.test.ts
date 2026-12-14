import { describe, expect, it } from "vitest";
import { parseNote, setField, stringifyNote } from "../src/core/frontmatter.js";

const SRC = `---
id: m-3
summary: "Keeps: a colon"
kind: lesson
topics: [a, b]
# keep this comment
status: active
---
# Title

  indented   line with trailing spaces   


last line no newline`;

describe("front matter", () => {
  it("parses keys in file order and returns the body untouched", () => {
    const p = parseNote(SRC);
    expect(p.hasFrontMatter).toBe(true);
    expect(p.keys).toEqual(["id", "summary", "kind", "topics", "status"]);
    expect(p.data.summary).toBe("Keeps: a colon");
    expect(p.body).toBe(SRC.slice(SRC.indexOf("# Title")));
  });

  it("reports a note without front matter", () => {
    const p = parseNote("# Just a heading\n");
    expect(p.hasFrontMatter).toBe(false);
    expect(p.body).toBe("# Just a heading\n");
  });

  it("reports malformed yaml as an error", () => {
    const p = parseNote("---\nkey: [unclosed\n---\nbody\n");
    expect(p.error).toBeTruthy();
  });

  it("setField replaces a value in place and leaves every other byte alone", () => {
    const out = setField(SRC, "status", "archived");
    expect(out).toBe(SRC.replace("status: active", "status: archived"));
  });

  it("setField with first puts the key first and keeps order, comments and body", () => {
    const noId = SRC.replace("id: m-3\n", "");
    const out = setField(noId, "id", "m-9", { first: true });
    expect(out).toBe(SRC.replace("id: m-3", "id: m-9"));
    expect(parseNote(out).keys[0]).toBe("id");
  });

  it("setField appends a new key last", () => {
    const out = setField(SRC, "updated", "2026-12-02");
    expect(parseNote(out).keys.at(-1)).toBe("updated");
    expect(parseNote(out).body).toBe(parseNote(SRC).body);
  });

  it("round-trips CRLF notes", () => {
    const crlf = "---\r\nid: m-1\r\nkind: lesson\r\n---\r\nbody\r\n";
    const out = setField(crlf, "kind", "decision");
    expect(out).toBe("---\r\nid: m-1\r\nkind: decision\r\n---\r\nbody\r\n");
  });

  it("does not fold long values", () => {
    const long = "x".repeat(150);
    const out = setField("---\nid: m-1\n---\nb\n", "summary", long);
    expect(out).toContain(`summary: ${long}\n`);
  });

  it("stringifyNote writes ordered fields with flow lists", () => {
    const out = stringifyNote({ id: "m-1", topics: ["a", "b"], kind: "lesson" }, "# T\n");
    expect(out).toBe("---\nid: m-1\ntopics: [a, b]\nkind: lesson\n---\n# T\n");
  });
});
