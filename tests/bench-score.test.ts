import { describe, expect, it } from "vitest";
import { score } from "../bench/score.js";

const item = (id: string, type: string, label: boolean) => ({ id, type, label });

describe("scoring", () => {
  it("is the mean of the labels overall and per question type, four places", () => {
    const r = score([
      item("a", "multi-session", true),
      item("b", "multi-session", false),
      item("c", "multi-session", false),
      item("d", "temporal-reasoning", true),
      item("e_abs", "temporal-reasoning", true),
      item("f", "knowledge-update", false),
    ]);
    expect(r.overall).toEqual({ n: 6, correct: 3, accuracy: 0.5 });
    expect(r.perType["multi-session"]).toEqual({ n: 3, correct: 1, accuracy: 0.3333 });
    expect(r.perType["temporal-reasoning"]).toEqual({ n: 2, correct: 2, accuracy: 1 });
    expect(r.perType["knowledge-update"]).toEqual({ n: 1, correct: 0, accuracy: 0 });
  });

  it("groups an abstention question under its base type", () => {
    const r = score([item("x_abs", "single-session-user", false)]);
    expect(Object.keys(r.perType)).toEqual(["single-session-user"]);
    expect(r.abstention).toEqual({ n: 1, correct: 0, accuracy: 0 });
  });

  it("reports an empty run as zero questions, not NaN", () => {
    const r = score([]);
    expect(r.overall).toEqual({ n: 0, correct: 0, accuracy: null });
    expect(r.perType).toEqual({});
  });

  it("lists the types in a fixed order", () => {
    const r = score([item("a", "temporal-reasoning", true), item("b", "single-session-user", true), item("c", "multi-session", true)]);
    expect(Object.keys(r.perType)).toEqual(["single-session-user", "multi-session", "temporal-reasoning"]);
  });
});
