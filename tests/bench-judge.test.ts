import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { JUDGE_MAX_TOKENS, JUDGE_MODEL, JUDGE_TEMPERATURE, JUDGE_TEMPLATES, judgePrompt, templateFor, verdict } from "../bench/judge-prompts.js";

const source = fs.readFileSync(path.join(__dirname, "fixtures", "bench", "get_anscheck_prompt.py.txt"), "utf8");
const literals = [...source.matchAll(/template = "((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\n/g, "\n"));

describe("ported judge prompts", () => {
  it("reads five templates out of the reference source", () => {
    expect(literals).toHaveLength(5);
  });

  it("match the reference source character for character", () => {
    expect(JUDGE_TEMPLATES.basic).toBe(literals[0]);
    expect(JUDGE_TEMPLATES["temporal-reasoning"]).toBe(literals[1]);
    expect(JUDGE_TEMPLATES["knowledge-update"]).toBe(literals[2]);
    expect(JUDGE_TEMPLATES["single-session-preference"]).toBe(literals[3]);
    expect(JUDGE_TEMPLATES.abstention).toBe(literals[4]);
  });

  it("uses the official judge model and settings", () => {
    expect(JUDGE_MODEL).toBe("gpt-4o-2024-08-06");
    expect(JUDGE_TEMPERATURE).toBe(0);
    expect(JUDGE_MAX_TOKENS).toBe(10);
  });
});

describe("prompt selection", () => {
  it("picks the abstention prompt on an _abs id whatever the type", () => {
    expect(templateFor("abc_abs", "temporal-reasoning")).toBe("abstention");
    expect(templateFor("abc_abs", "single-session-preference")).toBe("abstention");
  });

  it("picks by type otherwise", () => {
    expect(templateFor("q1", "single-session-user")).toBe("basic");
    expect(templateFor("q1", "single-session-assistant")).toBe("basic");
    expect(templateFor("q1", "multi-session")).toBe("basic");
    expect(templateFor("q1", "temporal-reasoning")).toBe("temporal-reasoning");
    expect(templateFor("q1", "knowledge-update")).toBe("knowledge-update");
    expect(templateFor("q1", "single-session-preference")).toBe("single-session-preference");
  });

  it("refuses an unknown type", () => {
    expect(() => templateFor("q1", "abstention")).toThrow(/no judge prompt/);
  });
});

describe("prompt filling", () => {
  it("puts question, answer and response in order, as str.format does", () => {
    const text = judgePrompt("q1", "multi-session", "Q?", "A!", "R.");
    expect(text).toContain("\n\nQuestion: Q?\n\nCorrect Answer: A!\n\nModel Response: R.\n\nIs the model response correct?");
  });

  it("does not treat dollar sequences or braces in the values as markers", () => {
    const text = judgePrompt("q1", "multi-session", "costs $& {}", "$1 {}", "$' {}");
    expect(text).toContain("Question: costs $& {}\n\nCorrect Answer: $1 {}\n\nModel Response: $' {}\n\n");
  });

  it("writes a numeric answer as Python's str would for an integer", () => {
    expect(judgePrompt("q1", "multi-session", "Q", 3, "R")).toContain("Correct Answer: 3\n");
  });

  it("calls the answer a rubric for a preference question and an explanation for an abstention", () => {
    expect(judgePrompt("q1", "single-session-preference", "Q", "A", "R")).toContain("Rubric: A");
    expect(judgePrompt("q1_abs", "multi-session", "Q", "A", "R")).toContain("Explanation: A");
  });
});

describe("verdict", () => {
  it("is a substring test on the lower-cased reply", () => {
    expect(verdict("yes")).toBe(true);
    expect(verdict("Yes.")).toBe(true);
    expect(verdict("YES, it is")).toBe(true);
    expect(verdict("no")).toBe(false);
    expect(verdict("")).toBe(false);
    expect(verdict("eyes")).toBe(true);
  });
});
