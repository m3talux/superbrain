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

const due = () => {
  for (let i = 0; i < 21; i++) fs.writeFileSync(path.join(sb.store, "decisions", `n-${i}.md`), NOTE({}, `# N${i}\n\n[[lessons/missing-${i}]]\n`));
};
const lastLine = (out: string) => out.trimEnd().split("\n").pop();

describe("session open and weeding", () => {
  it("ends its output with the weeding due line when weeding is due, and has written the list the line names", async () => {
    due();
    const r = await cli(sb, ["session", "open", "--id", "s1"]);
    expect(r.code).toBe(0);
    const weeding = await cli(sb, ["weeding"]);
    expect(lastLine(r.out)).toBe(lastLine(weeding.out));
    expect(lastLine(r.out)).toMatch(/^weeding due: run job:curate for a weeding pass, listed in \.machine\/weeding\.md$/);
    expect(fs.readFileSync(path.join(sb.store, ".machine/weeding.md"), "utf8")).toContain("21 flags");
  });

  it("prints it again when the same session is opened a second time", async () => {
    due();
    const a = await cli(sb, ["session", "open", "--id", "s1"]);
    const b = await cli(sb, ["session", "open", "--id", "s1"]);
    expect(lastLine(a.out)).toMatch(/^weeding due/);
    expect(lastLine(b.out)).toBe(lastLine(a.out));
  });

  it("prints no weeding line when nothing is due", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions", "a.md"), NOTE());
    const r = await cli(sb, ["session", "open", "--id", "s1"]);
    expect(r.out).not.toContain("weeding");
  });
});

describe("the instructions on weeding", () => {
  const text = (name: string) => fs.readFileSync(path.join(__dirname, "..", "content", "instructions", `${name}.md`), "utf8");
  const SIZE_BEFORE = { "driving-contract": 3677, "for-orchestrators": 4637 };

  it.each(["driving-contract", "for-orchestrators"] as const)("%s reads the weeding line from the session start whether or not a hook opened it, and has not grown", (name) => {
    const t = text(name);
    expect(t).not.toContain("{{SUPERBRAIN_BIN}} weeding");
    expect(t.replace(/\s+/g, " ")).toMatch(/Either way[^.]*`weeding due`/);
    expect(t.length).toBeLessThanOrEqual(SIZE_BEFORE[name]);
  });
});
