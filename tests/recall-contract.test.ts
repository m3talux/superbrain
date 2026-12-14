import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const content = (rel: string) => fs.readFileSync(path.join(__dirname, "..", "content", rel), "utf8");

function section(text: string, heading: string): string {
  const start = text.indexOf(heading);
  expect(start, heading).toBeGreaterThanOrEqual(0);
  const next = text.indexOf("\n### ", start + heading.length);
  return text.slice(start, next === -1 ? undefined : next);
}

describe("the driving contract sends a recall to the Librarian first", () => {
  const contract = content("instructions/driving-contract.md");
  const recall = section(contract, "### Before you answer: recall");

  it("hands the question to job:recall before any keyword command", () => {
    expect(recall).toContain("job:recall");
    expect(recall.indexOf("job:recall")).toBeLessThan(recall.indexOf("recall \""));
  });

  it("keeps the keyword command only for a note known by name", () => {
    const line = recall.split("\n- ").find((l) => l.includes("recall \""))!;
    expect(line).toMatch(/by name/);
    expect(recall).not.toMatch(/does not settle it/);
  });

  it("stays as short as it was", () => {
    expect(contract.split("\n").length).toBeLessThanOrEqual(55);
  });
});

describe("the orchestrator section sends a recall to the Librarian first", () => {
  const text = content("instructions/for-orchestrators.md");

  it("dispatches job:recall whenever an answer depends on the past", () => {
    const row = text.split("\n").find((l) => l.startsWith("| `job:recall`"))!;
    expect(row).not.toMatch(/quick recall/);
    expect(row).toMatch(/before this session/);
  });

  it("names the keyword command as a look-up by name, not the first step", () => {
    const moment = text.split("\n").find((l) => l.startsWith("2. "))!;
    expect(moment).toContain("job:recall");
    expect(text).not.toMatch(/then `job:recall` if that does not settle it/);
    expect(text).toMatch(/recall "<[^"]*>"`[^.]*by name/);
  });
});

describe("the session start opens one session only", () => {
  for (const file of ["instructions/driving-contract.md", "instructions/for-orchestrators.md"]) {
    it(`${file} skips session open when a start hook already printed the session line`, () => {
      const text = content(file);
      expect(text).toContain("`session <id> <note path>`");
      expect(text).toMatch(/do not\s+run `session open`/);
      expect(text).toMatch(/Only when no such line was given, run `\{\{SUPERBRAIN_BIN\}\} session open`\s+yourself, once/);
    });
  }
});
