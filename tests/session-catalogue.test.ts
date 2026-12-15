import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(async () => {
  sb = sandbox();
  await cli(sb, ["init"]);
});
afterEach(() => sb?.cleanup());

const catalogue = () => path.join(sb.store, ".machine/index.md");
const stale = (out: string) => out.includes("catalogue: missing or out of date");

describe("session commands keep the catalogue true", () => {
  it("leaves nothing for doctor to repair after session open, and lists the session note", async () => {
    await cli(sb, ["session", "open", "--id", "abc-123", "--label", "Fix the upload loop"]);
    const r = await cli(sb, ["doctor"]);
    expect(stale(r.out)).toBe(false);
    expect(fs.readFileSync(catalogue(), "utf8")).toContain("sessions/fix-the-upload-loop.md");
  });

  it("changes nothing on a second open for the same id", async () => {
    await cli(sb, ["session", "open", "--id", "abc-123", "--label", "Fix the upload loop"]);
    const before = fs.statSync(catalogue()).mtimeMs;
    const text = fs.readFileSync(catalogue(), "utf8");
    await new Promise((r) => setTimeout(r, 20));
    await cli(sb, ["session", "open", "--id", "abc-123"]);
    expect(fs.readFileSync(catalogue(), "utf8")).toBe(text);
    expect(fs.statSync(catalogue()).mtimeMs).toBe(before);
  });

  it("keeps it true after session label renames the note", async () => {
    await cli(sb, ["session", "open", "--id", "abc-123"]);
    await cli(sb, ["session", "label", "Settle the retry policy", "--id", "abc-123"]);
    const r = await cli(sb, ["doctor"]);
    expect(stale(r.out)).toBe(false);
    expect(fs.readFileSync(catalogue(), "utf8")).toContain("settle-the-retry-policy");
  });

  it("keeps it true when opening closes an earlier session as unclosed", async () => {
    await cli(sb, ["session", "open", "--id", "one", "--label", "First"]);
    const file = path.join(sb.store, "sessions", "first.md");
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/^created: .*$/m, "created: 2020-01-01"));
    await cli(sb, ["session", "open", "--id", "two", "--label", "Second"]);
    const r = await cli(sb, ["doctor"]);
    expect(stale(r.out)).toBe(false);
  });
});
