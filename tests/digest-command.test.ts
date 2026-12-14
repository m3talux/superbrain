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

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

function daily(date: string, areas: string[], summary: string, openings: Record<string, string> = {}): void {
  const sections = areas.map((a) => `## ${a[0].toUpperCase()}${a.slice(1)}\n${openings[a] ?? `${a} day.`}\n\n### Sessions\n- [[sessions/x]], met, ${a}: did a thing\n`).join("\n");
  fs.writeFileSync(path.join(sb.store, `daily/${date}.md`), `---\nsummary: ${summary}\nkind: daily\narea: [${areas.join(", ")}]\nstatus: active\ncreated: ${date}\nupdated: ${date}\n---\n# ${date}\n\n${sections}`);
}

function lesson(name: string, title: string, updated: string, over: Record<string, string> = {}, folder = "lessons"): void {
  const kind = folder === "lessons" ? "lesson" : "decision";
  fs.writeFileSync(path.join(sb.store, folder, `${name}.md`), NOTE({ kind, created: updated, updated, ...over }, `# ${title}\n\nBody.\n`));
}

describe("digest", () => {
  it("prints one short line for an empty store and exits 0", async () => {
    const r = await cli(sb, ["digest"]);
    expect(r.code).toBe(0);
    expect(r.out.trim().split("\n")).toHaveLength(1);
    expect(r.out).toContain("memory is empty");
  });

  it("lists the last days' dailies, each as its summary, newest first, and drops older ones", async () => {
    daily(daysAgo(1), ["work"], "shipped the importer");
    daily(daysAgo(3), ["work"], "reviewed the plan");
    daily(daysAgo(20), ["work"], "ancient history");
    const r = await cli(sb, ["digest"]);
    expect(r.out).toContain(`${daysAgo(1)}: shipped the importer`);
    expect(r.out).toContain(`${daysAgo(3)}: reviewed the plan`);
    expect(r.out).not.toContain("ancient history");
    expect(r.out.indexOf(daysAgo(1))).toBeLessThan(r.out.indexOf(daysAgo(3)));
    const wide = await cli(sb, ["digest", "--days", "30"]);
    expect(wide.out).toContain("ancient history");
  });

  it("falls back to the section opening when the summary is empty and uses the area's own section with --area", async () => {
    daily(daysAgo(1), ["personal", "work"], "", { personal: "Booked the dentist.", work: "Fixed the cache." });
    const all = await cli(sb, ["digest"]);
    expect(all.out).toContain("Booked the dentist.");
    const work = await cli(sb, ["digest", "--area", "work"]);
    expect(work.out).toContain("Fixed the cache.");
    expect(work.out).not.toContain("Booked the dentist.");
    daily(daysAgo(2), ["personal"], "only personal");
    expect((await cli(sb, ["digest", "--area", "work"])).out).not.toContain("only personal");
  });

  it("lists recent lessons and decisions as title - path, newest first", async () => {
    lesson("older-rule", "Older rule", "2026-11-01");
    lesson("newer-rule", "Newer rule", "2026-12-01");
    lesson("chose-x", "Chose X", "2026-11-15", {}, "decisions");
    lesson("gone", "Gone rule", "2026-12-05", { status: "superseded", superseded_by: "lessons/newer-rule" });
    const r = await cli(sb, ["digest"]);
    expect(r.out).toContain("Newer rule - lessons/newer-rule.md");
    expect(r.out).toContain("Chose X - decisions/chose-x.md");
    expect(r.out.indexOf("Newer rule")).toBeLessThan(r.out.indexOf("Older rule"));
    expect(r.out).not.toContain("Gone rule");
  });

  it("never cuts a line in half at the cap and marks the clip", async () => {
    for (let i = 0; i < 7; i++) daily(daysAgo(i), ["work"], `day ${i} ${"y".repeat(300)}`);
    for (let i = 0; i < 12; i++) lesson(`rule-${i}`, `Rule ${i} ${"word ".repeat(70)}`.trim(), "2026-12-01");
    for (let i = 0; i < 12; i++) lesson(`choice-${i}`, `Choice ${i} ${"word ".repeat(70)}`.trim(), "2026-12-01", {}, "decisions");
    const r = await cli(sb, ["digest"]);
    expect(r.out.length).toBeLessThanOrEqual(9200);
    const lines = r.out.split("\n").filter(Boolean);
    const handles = lines.filter((l) => l.includes(" - lessons/") || l.includes(" - decisions/"));
    expect(handles.length).toBeGreaterThan(3);
    for (const h of handles) expect(h).toMatch(/ - (lessons\/rule|decisions\/choice)-\d+\.md$/);
    expect(lines[lines.length - 1]).toMatch(/^\[digest clipped: \d+ more lines not shown\]$/);
  });

  it("keeps every line within 500 characters", async () => {
    daily(daysAgo(1), ["work"], "x".repeat(2000));
    const r = await cli(sb, ["digest"]);
    for (const l of r.out.split("\n")) expect(l.length).toBeLessThanOrEqual(500);
  });

  it("rejects a bad --days and reports a missing store", async () => {
    expect((await cli(sb, ["digest", "--days", "soon"])).code).toBe(1);
    fs.rmSync(sb.home, { recursive: true, force: true });
    const r = await cli(sb, ["digest"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("no store");
  });
});
