import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { KIND_FOLDERS } from "../src/core/store.js";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
afterEach(() => sb?.cleanup());

function fakeContent(kinds: string[]): string {
  const dir = path.join(sb.root, "content");
  for (const k of kinds) {
    fs.mkdirSync(path.join(dir, "store", k), { recursive: true });
    fs.writeFileSync(path.join(dir, "store", k, "README.md"), `# ${k} schema from content\n`);
  }
  return dir;
}

describe("init", () => {
  it("creates the ten folders, readmes, config, registers and gitignore", async () => {
    sb = sandbox();
    const content = fakeContent(["decisions"]);
    const r = await cli(sb, ["init"], { env: { SUPERBRAIN_CONTENT: content } });
    expect(r.code).toBe(0);
    for (const k of KIND_FOLDERS) expect(fs.statSync(path.join(sb.store, k, "README.md")).isFile()).toBe(true);
    expect(fs.readFileSync(path.join(sb.store, "decisions", "README.md"), "utf8")).toBe("# decisions schema from content\n");
    const placeholder = fs.readFileSync(path.join(sb.store, "lessons", "README.md"), "utf8");
    expect(placeholder.trim().split("\n")).toHaveLength(1);
    const cfg = JSON.parse(fs.readFileSync(path.join(sb.store, ".machine/config/store.json"), "utf8"));
    expect(cfg).toEqual({ format: 2, areas: ["personal", "work"], owner: null });
    expect(fs.existsSync(path.join(sb.store, ".machine/topics/personal.md"))).toBe(true);
    expect(fs.existsSync(path.join(sb.store, ".machine/topics/work.md"))).toBe(true);
    expect(fs.readFileSync(path.join(sb.store, ".gitignore"), "utf8")).toContain(".machine/index.md");
    expect(fs.existsSync(path.join(sb.store, ".git"))).toBe(true);
  });

  it("honours --areas and --store, persisting the store in config.json", async () => {
    sb = sandbox();
    const custom = path.join(sb.root, "elsewhere");
    const r = await cli(sb, ["init", "--store", custom, "--areas", "home,lab"]);
    expect(r.code).toBe(0);
    expect(JSON.parse(fs.readFileSync(path.join(custom, ".machine/config/store.json"), "utf8")).areas).toEqual(["home", "lab"]);
    expect(JSON.parse(fs.readFileSync(path.join(sb.home, "config.json"), "utf8")).store).toBe(custom);
    expect(fs.existsSync(sb.store)).toBe(false);
  });

  it("rejects an area that is not a lower-case word", async () => {
    sb = sandbox();
    const r = await cli(sb, ["init", "--areas", "Bad Area"]);
    expect(r.code).toBe(1);
    expect(fs.existsSync(sb.store)).toBe(false);
  });

  it("leaves an existing store exactly as it was", async () => {
    sb = sandbox();
    await cli(sb, ["init"]);
    fs.writeFileSync(path.join(sb.store, "lessons", "README.md"), "my edited readme\n");
    fs.writeFileSync(path.join(sb.store, "lessons", "keep.md"), "keep\n");
    fs.writeFileSync(path.join(sb.store, ".machine/config/store.json"), JSON.stringify({ format: 2, areas: ["x"], owner: "me" }));
    const r = await cli(sb, ["init", "--areas", "a,b"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("already");
    expect(fs.readFileSync(path.join(sb.store, "lessons", "README.md"), "utf8")).toBe("my edited readme\n");
    expect(fs.readFileSync(path.join(sb.store, "lessons", "keep.md"), "utf8")).toBe("keep\n");
    expect(JSON.parse(fs.readFileSync(path.join(sb.store, ".machine/config/store.json"), "utf8")).areas).toEqual(["x"]);
  });

  it("never overwrites existing files in a folder that has no store config yet", async () => {
    sb = sandbox();
    fs.mkdirSync(path.join(sb.store, "decisions"), { recursive: true });
    fs.writeFileSync(path.join(sb.store, "decisions", "README.md"), "pre-existing\n");
    fs.writeFileSync(path.join(sb.store, ".gitignore"), "mine\n");
    await cli(sb, ["init"]);
    expect(fs.readFileSync(path.join(sb.store, "decisions", "README.md"), "utf8")).toBe("pre-existing\n");
    expect(fs.readFileSync(path.join(sb.store, ".gitignore"), "utf8")).toBe("mine\n");
  });
});
