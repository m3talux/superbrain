import { describe, expect, it } from "vitest";
import { aliasesOf, parseRegister, validateRegister } from "../src/core/topics.js";

const REG = `# Topics: work

Each topic is a "## <slug>" entry.

## tooling
topic_type: general
description: build tools
borders: none
aliases: tools, build
status: live
decided: 2026-12-01
reason: needed

## website
topic_type: project
description: the site
hub: projects/website.md
status: retired
decided: 2026-12-02
reason: user said so
`;

describe("topic register", () => {
  it("parses ## entries and their fields", () => {
    const r = parseRegister(REG);
    expect(r.map((e) => e.slug)).toEqual(["tooling", "website"]);
    expect(r[1].fields.hub).toBe("projects/website.md");
    expect(aliasesOf(r[0])).toEqual(["tools", "build"]);
    expect(aliasesOf(r[1])).toEqual([]);
  });

  it("an empty register is valid", () => {
    expect(validateRegister(parseRegister("# Topics: work\n"))).toEqual([]);
  });

  it("accepts the charter's entries", () => {
    expect(validateRegister(parseRegister(REG))).toEqual([]);
  });

  it("flags bad types, statuses, missing hubs and duplicates", () => {
    const bad = parseRegister("## a\ntopic_type: odd\ndescription: d\nstatus: dead\n\n## b\ntopic_type: project\ndescription: d\n\n## a\ntopic_type: general\ndescription: d\n");
    const p = validateRegister(bad).join("\n");
    expect(p).toContain("topic_type");
    expect(p).toContain("status");
    expect(p).toContain("hub");
    expect(p).toContain("listed twice");
  });
});
