import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { checkNode, NODE_END_OF_LIFE, NODE_FLOOR } from "../src/core/node-support.js";

describe("checkNode", () => {
  it("accepts the floor itself and every later patch of a supported line", () => {
    expect(checkNode("22.12.0")).toEqual({ ok: true, endOfLife: false });
    expect(checkNode("22.24.0")).toEqual({ ok: true, endOfLife: false });
    expect(checkNode("24.24.0")).toEqual({ ok: true, endOfLife: false });
    expect(checkNode("26.15.0")).toEqual({ ok: true, endOfLife: false });
  });

  it("refuses anything below the floor", () => {
    expect(checkNode("22.11.0").ok).toBe(false);
    expect(checkNode("20.20.2").ok).toBe(false);
    expect(checkNode("18.20.0").ok).toBe(false);
  });

  it("passes but marks an end-of-life line above the floor", () => {
    expect(checkNode("25.9.0")).toEqual({ ok: true, endOfLife: true });
    expect(checkNode("23.11.0")).toEqual({ ok: true, endOfLife: true });
  });

  it("keeps package.json engines on the floor", () => {
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
    expect(pkg.engines.node).toBe(`>=${NODE_FLOOR.replace(/\.0$/, "")}`);
  });

  it("never lists a line that the floor accepts as supported and also end-of-life", () => {
    expect(NODE_END_OF_LIFE.lines).not.toContain(Number(NODE_FLOOR.split(".")[0]));
    expect(NODE_END_OF_LIFE.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
