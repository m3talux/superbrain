import { describe, expect, it } from "vitest";
import { validateNote } from "../src/core/schema.js";
import { NOTE } from "./helpers.js";

const ID = { id: "m-1" };
const withId = (over: Record<string, string> = {}, body?: string) => NOTE({ ...over }, body).replace("---\n", "---\nid: m-1\n");
const errors = (rel: string, text: string, o: { requireId?: boolean } = { requireId: true }) =>
  validateNote({ rel, text, areas: ["personal", "work"], ...o }).filter((i) => i.level === "error").map((i) => i.message);

describe("validateNote", () => {
  it("accepts a well-formed note", () => {
    expect(errors("decisions/chose-x.md", withId())).toEqual([]);
  });

  it("requires front matter", () => {
    expect(errors("decisions/chose-x.md", "# no fm\n")).toEqual([expect.stringContaining("front matter")]);
  });

  it("reports malformed yaml", () => {
    expect(errors("decisions/a.md", "---\nk: [x\n---\nb")[0]).toContain("front matter");
  });

  it("requires id only when asked, and the m-<n> shape", () => {
    expect(errors("decisions/a.md", NOTE(), { requireId: false })).toEqual([]);
    expect(errors("decisions/a.md", NOTE()).join()).toContain("id");
    expect(errors("decisions/a.md", NOTE().replace("---\n", "---\nid: 12\n")).join()).toContain("m-<number>");
  });

  it("requires every base field", () => {
    for (const k of ["summary", "kind", "area", "topics", "status", "created", "updated", "session"]) {
      expect(errors("decisions/a.md", withId({ [k]: "" })).join(), k).toContain(k);
    }
  });

  it("exempts daily notes from session", () => {
    const t = withId({ kind: "daily", area: "[work]", session: "" });
    expect(errors("daily/2026-12-01.md", t)).toEqual([]);
  });

  it("enforces summary length and single line", () => {
    expect(errors("decisions/a.md", withId({ summary: `"${"x".repeat(201)}"` })).join()).toContain("200");
    expect(errors("decisions/a.md", withId({ summary: `"${"x".repeat(200)}"` }))).toEqual([]);
    expect(errors("decisions/a.md", withId({ summary: `"a\\nb"` })).join()).toContain("one line");
  });

  it("requires kind to match the folder", () => {
    expect(errors("lessons/a.md", withId({ kind: "decision" })).join()).toContain("lesson");
  });

  it("closes status and requires its companions", () => {
    expect(errors("decisions/a.md", withId({ status: "done" })).join()).toContain("status");
    expect(errors("decisions/a.md", withId({ status: "superseded" })).join()).toContain("superseded_by");
    expect(errors("decisions/a.md", withId({ status: "archived" })).join()).toContain("archive_reason");
    expect(errors("decisions/a.md", withId({ status: "archived" }).replace("created:", "archive_reason: no longer true\ncreated:"))).toEqual([]);
  });

  it("checks area against the configured areas", () => {
    expect(errors("decisions/a.md", withId({ area: "elsewhere" })).join()).toContain("area");
  });

  it("checks dates", () => {
    expect(errors("decisions/a.md", withId({ created: "yesterday" })).join()).toContain("created");
  });

  it("enforces base field order", () => {
    const t = "---\nid: m-1\nkind: decision\nsummary: s\narea: work\ntopics: [t]\nstatus: active\ncreated: 2026-12-01\nupdated: 2026-12-01\nsession: s\n---\nb";
    expect(errors("decisions/a.md", t).join()).toContain("order");
  });

  it("closes per-kind extras", () => {
    expect(errors("todos/a.md", withId({ kind: "todo", state: "waiting" })).join()).toContain("state");
    expect(errors("todos/a.md", withId({ kind: "todo", state: "open" }))).toEqual([]);
    expect(errors("sessions/a.md", withId({ kind: "session", outcome: "met" }))).toEqual([]);
    expect(errors("sessions/a.md", withId({ kind: "session", outcome: "great" })).join()).toContain("outcome");
  });

  it("warns on unknown fields without failing", () => {
    const issues = validateNote({ rel: "decisions/a.md", text: withId({ colour: "red" }), areas: ["work"], requireId: true });
    expect(issues.some((i) => i.level === "warning" && i.message.includes("colour"))).toBe(true);
    expect(issues.some((i) => i.level === "error")).toBe(false);
  });

  it("applies the naming rule", () => {
    for (const bad of ["Bad-Name", "has_underscore", "with-2026-12-01-date", "m-4-thing", "x".repeat(61)]) {
      expect(errors(`decisions/${bad}.md`, withId()).join(), bad).toContain("name");
    }
    expect(errors(`decisions/${"x".repeat(60)}.md`, withId())).toEqual([]);
    expect(errors("daily/2026-12-01.md", withId({ kind: "daily", area: "[work]", session: "" }))).toEqual([]);
    expect(errors("daily/today.md", withId({ kind: "daily", area: "[work]", session: "" })).join()).toContain("name");
  });

  it("flags 500 lines and refuses past 100 KB", () => {
    const longBody = "line\n".repeat(501);
    const issues = validateNote({ rel: "decisions/a.md", text: withId({}, longBody), areas: ["work"], requireId: true });
    expect(issues.some((i) => i.level === "warning" && i.message.includes("500"))).toBe(true);
    expect(issues.some((i) => i.level === "error")).toBe(false);
    const huge = withId({}, "x".repeat(100 * 1024));
    expect(errors("decisions/a.md", huge).join()).toContain("100 KB");
  });

  it("rejects sub-folders and unknown folders", () => {
    expect(errors("decisions/sub/a.md", withId()).join()).toContain("sub-folder");
    expect(errors("misc/a.md", withId()).join()).toContain("folder");
  });
});
void ID;
