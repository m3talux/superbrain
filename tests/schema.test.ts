import { describe, expect, it } from "vitest";
import { validateNote } from "../src/core/schema.js";
import type { Register } from "../src/core/topics.js";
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
    const t = withId({ kind: "daily", area: "[work]", topics: "", session: "" }, "# 2026-12-01\n\n## Work\nA day.\n");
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
    expect(errors("daily/2026-12-01.md", withId({ kind: "daily", area: "[work]", topics: "", session: "" }, "# 2026-12-01\n\n## Work\nA day.\n"))).toEqual([]);
    expect(errors("daily/today.md", withId({ kind: "daily", area: "[work]", topics: "", session: "" }, "# 2026-12-01\n\n## Work\nA day.\n")).join()).toContain("name");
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

const AREAS = ["personal", "work"];
const reg = (slugs: string[], extra: Record<string, string> = {}) =>
  new Map([["work", slugs.map((slug) => ({ slug, fields: { topic_type: "general", description: "d", status: "live", aliases: "none", ...extra } }))]]);
const check = (rel: string, text: string, registers: Map<string, Register> = reg(["tooling"])) =>
  validateNote({ rel, text, areas: AREAS, registers });
const errs = (rel: string, text: string, registers?: Map<string, Register>) =>
  check(rel, text, registers).filter((i) => i.level === "error").map((i) => i.message);

const FM = (lines: string[], body = "# T\n") => `---\n${lines.join("\n")}\n---\n${body}`;

describe("README templates", () => {
  it("accepts a decision with every optional field, in any floating position", () => {
    const t = FM([
      "id: m-1", "summary: s", "kind: decision", "owner: me", "area: work", "topics: [tooling]", "topic_reason: fits",
      "status: superseded", "superseded_by: decisions/newer.md", "created: 2026-12-01", "updated: 2026-12-02", "session: s-1",
      "signed: true", "supersedes: decisions/older.md", "refs: [a-1]", "people: [dana]", "linked: abcd1234",
    ]);
    expect(check("decisions/a.md", t).filter((i) => i.message.includes("unknown"))).toEqual([]);
    expect(errs("decisions/a.md", t)).toEqual([]);
  });

  it("flags tickets as unknown and refs as known", () => {
    const base = ["summary: s", "kind: lesson", "area: work", "topics: [tooling]", "topic_reason: r", "status: active", "created: 2026-12-01", "updated: 2026-12-01", "session: s"];
    const withField = (f: string) => check("lessons/a.md", FM([...base, f]));
    expect(withField("tickets: [x]").some((i) => i.message.includes('"tickets"'))).toBe(true);
    expect(withField("refs: [x]").some((i) => i.message.includes("unknown"))).toBe(false);
  });

  it("accepts a session, todo, research, person and project as their READMEs show", () => {
    const common = (kind: string, extra: string[], over: string[] = []) =>
      FM(["summary: s", `kind: ${kind}`, "area: work", ...(over.length ? over : ["topics: [tooling]", "topic_reason: r"]), "status: active", "created: 2026-12-01", "updated: 2026-12-01", "session: s", ...extra]);
    expect(errs("sessions/a.md", common("session", ["outcome: partly met", "part: [web]", "refs: [x]"]))).toEqual([]);
    expect(errs("todos/a.md", common("todo", ["raised: 2026-12-01", "state: open", "due: 2026-12-09", "part: web", "refs: [x]"]))).toEqual([]);
    expect(errs("research/a.md", common("research", ["confidence: reported", "refs: [x]", "people: [y]"]))).toEqual([]);
    expect(errs("people/dana.md", common("person", ["aliases: [my manager]", "emails: [a@b.c]", "phones: [1]", "country: FR", "linked: abcd1234"], []))).toEqual([]);
    expect(errs("people/dana.md", common("person", [], ["topics: []"]))).toEqual([]);
    expect(errs("projects/web-app.md", common("project", ["project_dir: /x", "aliases: [site]"]))).toEqual([]);
  });

  it("closes confidence and keeps non-active statuses to the kinds that allow them", () => {
    const f = (kind: string, status: string, extra: string[] = []) =>
      FM(["summary: s", `kind: ${kind}`, "area: work", "topics: [tooling]", "topic_reason: r", `status: ${status}`, ...(status === "archived" ? ["archive_reason: r"] : []), "created: 2026-12-01", "updated: 2026-12-01", "session: s", ...extra]);
    expect(errs("research/a.md", f("research", "active", ["confidence: maybe"])).join()).toContain("confidence");
    expect(errs("research/a.md", f("research", "archived"))).toEqual([]);
    expect(errs("todos/a.md", f("todo", "archived")).join()).toContain("always active");
    expect(errs("people/a.md", f("person", "archived")).join()).toContain("always active");
  });

  it("todos and projects take exactly one topic", () => {
    const t = (kind: string) => FM(["summary: s", `kind: ${kind}`, "area: work", "topics: [tooling, other]", "topic_reason: r", "status: active", "created: 2026-12-01", "updated: 2026-12-01", "session: s"]);
    expect(errs("todos/a.md", t("todo"), reg(["tooling", "other"])).join()).toContain("exactly one");
    expect(errs("projects/a.md", t("project"), reg(["tooling", "other"])).join()).toContain("exactly one");
  });

  it("an open session may still lack topics; a closed one may not", () => {
    const s = (outcome: string) => FM(["summary: s", "kind: session", "area: work", "status: active", "created: 2026-12-01", "updated: 2026-12-01", "session: s", `outcome: ${outcome}`]);
    expect(errs("sessions/a.md", s("open"))).toEqual([]);
    expect(errs("sessions/a.md", s("met")).join()).toContain("topics");
  });

  it("created may not be later than updated", () => {
    expect(errs("decisions/a.md", withId({ created: "2026-12-05", updated: "2026-12-01" })).join()).toContain("later");
  });
});

describe("area lists and dated roll-ups", () => {
  const fm = (kind: string, area: string, extra: string[] = []) =>
    ["summary: s", `kind: ${kind}`, `area: ${area}`, "status: active", "created: 2026-12-01", "updated: 2026-12-01", ...extra];

  it("daily, weekly and monthly notes take an area list and no session or topics", () => {
    const body = "# 2026-12-01\n\n## Personal\nx\n\n### Sessions\n- y\n\n## Work\nz\n";
    expect(errs("daily/2026-12-01.md", FM(fm("daily", "[personal, work]"), body))).toEqual([]);
    expect(errs("daily/2026-12-01.md", FM(fm("daily", "work"), body)).join()).toContain("list");
    expect(errs("daily/2026-12-01.md", FM(fm("daily", "[work]", ["session: s"]), "## Work\n")).join()).toContain("no session");
    expect(errs("weekly/2026-W03.md", FM(fm("weekly", "[work]"), "# Week 3\n\n## Work\n"))).toEqual([]);
    expect(errs("monthly/2026-03.md", FM(fm("monthly", "[work]"), "# March 2026\n\n## Work\n"))).toEqual([]);
  });

  it("section headings are the capitalised area names in config order", () => {
    const wrongOrder = FM(fm("daily", "[work, personal]"), "# d\n\n## Work\n\n## Personal\n");
    expect(errs("daily/2026-12-01.md", wrongOrder).join()).toContain("configured order");
    const mismatch = FM(fm("daily", "[personal, work]"), "# d\n\n## Personal\n\n## Misc\n");
    expect(errs("daily/2026-12-01.md", mismatch).join()).toContain("section headings");
    const lower = FM(fm("daily", "[work]"), "# d\n\n## work\n");
    expect(errs("daily/2026-12-01.md", lower).join()).toContain("## Work");
  });

  it("does not read headings inside code fences", () => {
    const body = "# d\n\n## Work\n\n```\n## Not a section\n```\n";
    expect(errs("daily/2026-12-01.md", FM(fm("daily", "[work]"), body))).toEqual([]);
  });
});

describe("topics against the register", () => {
  const note = (topics: string) => withId({ topics });
  it("rejects a topic missing from the register, naming the fix", () => {
    expect(errs("decisions/a.md", note("[nonsuch]")).join()).toContain("add it there first");
  });
  it("rejects an alias and names the slug", () => {
    const r = new Map([["work", [{ slug: "tooling", fields: { aliases: "tools, build", status: "live" } }]]]);
    expect(errs("decisions/a.md", note("[tools]"), r).join()).toContain('write its slug "tooling"');
  });
  it("warns on a retired topic without failing", () => {
    const issues = check("decisions/a.md", note("[tooling]"), reg(["tooling"], { status: "retired" }));
    expect(issues.some((i) => i.level === "warning" && i.message.includes("retired"))).toBe(true);
    expect(issues.some((i) => i.level === "error")).toBe(false);
  });
  it("skips the check when the area has no register file", () => {
    expect(errs("decisions/a.md", note("[nonsuch]"), new Map())).toEqual([]);
  });
});
