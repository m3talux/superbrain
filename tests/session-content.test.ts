import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (...parts: string[]) => fs.readFileSync(path.join(__dirname, "..", ...parts), "utf8");

describe("the shipped words no longer recover a dead session", () => {
  const files = [
    "content/instructions/driving-contract.md",
    "content/instructions/for-orchestrators.md",
    "content/skills/superbrain-close/SKILL.md",
    "content/librarian/charter.md",
  ];

  it.each(files)("%s names no recovery", (f) => {
    expect(read(f)).not.toMatch(/recovering|recovery|recovered/i);
  });

  it("keeps the driving contract and the orchestrator text no longer than before", () => {
    expect(Buffer.byteLength(read(files[0]))).toBeLessThanOrEqual(3671);
    expect(Buffer.byteLength(read(files[1]))).toBeLessThanOrEqual(4633);
  });

  it("has the close skill close only the present session", () => {
    expect(read("content/skills/superbrain-close/SKILL.md")).toContain("never writes what it was not told or cannot read in the store");
  });

  it("has the close skill name the session first", () => {
    expect(read("content/skills/superbrain-close/SKILL.md")).toContain('session label "<five or six\n   plain words>" --id <id>');
  });

  it("has the capture skill name an untitled session", () => {
    expect(read("content/skills/superbrain-capture/SKILL.md")).toContain("session label");
  });
});
