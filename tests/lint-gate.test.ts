import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { run } from "../src/cli.js";
import { cli } from "./cli-helpers.js";
import { NOTE, registerTopic, sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(async () => {
  sb = sandbox();
  await cli(sb, ["init"]);
  registerTopic(sb, "work", "tooling");
});
afterEach(() => sb?.cleanup());

const good = () => NOTE().replace("---\n", "---\nid: m-1\n");

describe("lint", () => {
  it("passes a valid store and reports counts", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions/chose-x.md"), good());
    const r = await cli(sb, ["lint"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("0 errors");
  });

  it("exits 1 and names the file on an invalid note", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions/Bad_Name.md"), good());
    const r = await cli(sb, ["lint"]);
    expect(r.code).toBe(1);
    expect(r.out).toContain("decisions/Bad_Name.md: error:");
  });

  it("lints only the given paths", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions/Bad_Name.md"), good());
    fs.writeFileSync(path.join(sb.store, "decisions/fine.md"), good().replace("m-1", "m-2"));
    const r = await cli(sb, ["lint", path.join(sb.store, "decisions/fine.md")]);
    expect(r.code).toBe(0);
  });

  it("flags duplicate ids across the store", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions/a.md"), good());
    fs.writeFileSync(path.join(sb.store, "lessons/b.md"), good().replace("kind: decision", "kind: lesson"));
    const r = await cli(sb, ["lint"]);
    expect(r.code).toBe(1);
    expect(r.out).toContain("duplicate id m-1");
  });
});

describe("gate", () => {
  const target = () => path.join(sb.store, "decisions/new-note.md");

  it("allows a valid new note", async () => {
    const r = await cli(sb, ["gate", "--file", target()], { stdin: NOTE() });
    expect(r.code).toBe(0);
  });

  it("refuses a malformed note with exit 2 and a reason", async () => {
    const r = await cli(sb, ["gate", "--file", target()], { stdin: "no front matter\n" });
    expect(r.code).toBe(2);
    expect(r.err).toContain("front matter");
  });

  it("refuses a whole-file write over an existing note, even an empty one", async () => {
    fs.writeFileSync(target(), "");
    const r = await cli(sb, ["gate", "--file", target()], { stdin: NOTE() });
    expect(r.code).toBe(2);
    expect(r.err).toContain("existing");
  });

  it("refuses an overwrite given as a relative path", async () => {
    fs.writeFileSync(target(), good());
    const r = await cli(sb, ["gate", "--file", "decisions/new-note.md"], { stdin: NOTE(), cwd: sb.store });
    expect(r.code).toBe(2);
  });

  it("allows files outside the store, readmes and non-markdown files", async () => {
    expect((await cli(sb, ["gate", "--file", path.join(sb.root, "other.md")], { stdin: "x" })).code).toBe(0);
    fs.rmSync(path.join(sb.store, "decisions/README.md"));
    expect((await cli(sb, ["gate", "--file", path.join(sb.store, "decisions/README.md")], { stdin: "x" })).code).toBe(0);
    expect((await cli(sb, ["gate", "--file", path.join(sb.store, "decisions/pic.png")], { stdin: "x" })).code).toBe(0);
  });

  it("fails open with a loud warning on an internal error", async () => {
    const r = await cli(sb, ["gate"], { stdin: NOTE() });
    expect(r.code).toBe(0);
    expect(r.err).toContain("WARNING");
  });

  it("fails open when reading stdin throws", async () => {
    let err = "";
    const code = await run(["gate", "--file", target()], {
      env: sb.env,
      cwd: sb.root,
      stdin: async () => {
        throw new Error("stdin exploded");
      },
      out: () => undefined,
      err: (s) => (err += s),
    });
    expect(code).toBe(0);
    expect(err).toContain("WARNING");
    expect(err).toContain("stdin exploded");
  });
});

describe("register and meta handling", () => {
  it("lint reports an unregistered topic and gate refuses it", async () => {
    const note = NOTE({ topics: "[unlisted]" });
    fs.writeFileSync(path.join(sb.store, "decisions/a.md"), note);
    const l = await cli(sb, ["lint"]);
    expect(l.code).toBe(1);
    expect(l.out).toContain("not in the work register");
    const g = await cli(sb, ["gate", "--file", path.join(sb.store, "decisions/b.md")], { stdin: note });
    expect(g.code).toBe(2);
  });

  it("a note without an id is valid at lint and gate", async () => {
    fs.writeFileSync(path.join(sb.store, "decisions/a.md"), NOTE());
    expect((await cli(sb, ["lint"])).code).toBe(0);
    expect((await cli(sb, ["gate", "--file", path.join(sb.store, "decisions/b.md")], { stdin: NOTE() })).code).toBe(0);
  });

  it("lint checks the register file itself", async () => {
    fs.appendFileSync(path.join(sb.store, ".machine/topics/work.md"), "\n## broken\ntopic_type: nonsense\ndescription: d\n");
    const r = await cli(sb, ["lint"]);
    expect(r.code).toBe(1);
    expect(r.out).toContain(".machine/topics/work.md");
  });

  it("does not treat .machine/meta files as notes", async () => {
    const meta = path.join(sb.store, ".machine/meta");
    fs.mkdirSync(meta, { recursive: true });
    for (const f of ["curation-log-2026-12.md", "weeding-log.md", "recall-misses.md"]) fs.writeFileSync(path.join(meta, f), "# log\n");
    const whole = await cli(sb, ["lint"]);
    expect(whole.code).toBe(0);
    expect(whole.out).toContain("0 errors, 0 warnings in 0 notes");
    const explicit = await cli(sb, ["lint", path.join(meta, "weeding-log.md"), meta]);
    expect(explicit.code).toBe(0);
    expect((await cli(sb, ["gate", "--file", path.join(meta, "weeding-log.md")], { stdin: "x" })).code).toBe(0);
    expect((await cli(sb, ["finalise"])).code).toBe(0);
  });

  it("init writes a register that lints clean", async () => {
    const reg = fs.readFileSync(path.join(sb.store, ".machine/topics/personal.md"), "utf8");
    expect(reg).toContain("## <slug>");
    expect((await cli(sb, ["lint"])).code).toBe(0);
  });
});
