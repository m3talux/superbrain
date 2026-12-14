import { spawn } from "node:child_process";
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

const bundle = path.resolve("dist", "superbrain.mjs");

async function runWithReaderGone(args: string[]): Promise<{ code: number | null; err: string }> {
  const child = spawn("node", [bundle, ...args], { env: sb.env, cwd: sb.root, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.destroy();
  let err = "";
  child.stderr.on("data", (d) => (err += d));
  const code = await new Promise<number | null>((resolve) => child.on("exit", resolve));
  return { code, err };
}

describe("a closed standard output", () => {
  it.each([["session", "open", "--id", "s1"], ["help"], ["digest"]])("ends `%s` quietly with status 0", async (...args) => {
    const r = await runWithReaderGone(args);
    expect(r.err).toBe("");
    expect(r.code).toBe(0);
  });
});
