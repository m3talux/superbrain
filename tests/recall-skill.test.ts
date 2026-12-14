import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const content = (rel: string) => fs.readFileSync(path.join(__dirname, "..", "content", rel), "utf8");

describe("the recall skill", () => {
  const skill = content("skills/superbrain-recall/SKILL.md");

  it("is due whenever an answer depends on the past, not after a keyword pass", () => {
    const description = /^description: (.*)$/m.exec(skill)![1];
    expect(description).not.toMatch(/did not settle/);
    expect(description).toMatch(/before this session/);
  });

  it("restates the question, bounds the catalogue read in lines, and gathers candidates above the bound", () => {
    expect(skill).toMatch(/two or three different wordings/);
    expect(skill).toMatch(/Up to \d+ lines: read it whole/);
    expect(skill).toMatch(/Over \d+ lines/);
    expect(skill).toMatch(/\{\{SUPERBRAIN_BIN\}\} recall "<wording>"`[^\n]*each wording/);
  });

  it("quotes the store path in the line-count command, so a path with a space works", () => {
    expect(skill).toContain('`wc -l < "{{STORE_PATH}}/.machine/index.md"`');
    expect(skill).not.toMatch(/< \{\{STORE_PATH\}\}/);
  });

  it("picks up to fifteen by meaning, reads them, keeps those that answer, follows a superseded note", () => {
    expect(skill).toMatch(/up to fifteen candidates by meaning/);
    expect(skill).toMatch(/cues/);
    expect(skill).toMatch(/Never pick a note only because it shares a word/);
    expect(skill).toMatch(/superseded_by/);
    expect(skill).toContain("`nothing held`");
  });

  it("logs a recall miss and is the only skill that does", () => {
    expect(skill).toContain(".machine/meta/recall-misses.md");
    expect(skill).toContain("missed:");
    expect(content("skills/superbrain-capture/SKILL.md")).not.toContain("recall-misses");
  });

  it("stays short enough for a weak model", () => {
    expect(skill.trimEnd().split("\n").length).toBeLessThanOrEqual(85);
  });
});

describe("a reminder from the user goes to the recall job", () => {
  it("in the driving contract and the orchestrator section", () => {
    const contract = content("instructions/driving-contract.md");
    expect(contract).toMatch(/`job:recall` with `missed:/);
    expect(contract).not.toMatch(/the user had to remind you of something the memory held/);
    expect(content("instructions/for-orchestrators.md")).toMatch(/`job:recall` with `missed:/);
  });
});
