import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pluginSource } from "../src/adapters/opencode/plugin.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(() => {
  sb = sandbox();
});
afterEach(() => sb?.cleanup());

function fakeShim(body: string): string {
  const shim = path.join(sb.root, "shim.sh");
  fs.writeFileSync(shim, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  return shim;
}

function load(shim: string, n = 0) {
  const dir = path.join(sb.root, `plug${n}`);
  const stubDir = path.join(dir, "node_modules", "@opencode", "plugin");
  fs.mkdirSync(stubDir, { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), '{"type":"module"}');
  fs.writeFileSync(path.join(stubDir, "package.json"), '{"name":"@opencode/plugin","type":"module","exports":"./index.js"}');
  fs.writeFileSync(path.join(stubDir, "index.js"), "export const Plugin = { define: (p) => p };\n");
  fs.writeFileSync(path.join(dir, "superbrain.js"), pluginSource(shim));
  return import(pathToFileURL(path.join(dir, "superbrain.js")).href) as Promise<{ default: { id: string; setup(ctx: unknown): Promise<void> } }>;
}

function fakeCtx() {
  const hooks: Record<string, (event: { system: { type: string; text: string }[] }) => void> = {};
  return {
    hooks,
    ctx: {
      session: {
        hook: async (name: string, fn: (event: { system: { type: string; text: string }[] }) => void) => {
          hooks[name] = fn;
        },
      },
    },
  };
}

describe("opencode plugin", () => {
  it("runs session open once at load and gives its output to the context hook on the first turn only", async () => {
    const log = path.join(sb.root, "calls.log");
    const mod = await load(fakeShim(`echo "$@" >> "${log}"\necho "session s-1 opened"\necho "digest line"`), 1);
    expect(mod.default.id).toBe("superbrain");
    const { ctx, hooks } = fakeCtx();
    await mod.default.setup(ctx);
    expect(fs.readFileSync(log, "utf8")).toBe("session open\n");
    const first = { system: [] as { type: string; text: string }[] };
    hooks.context(first);
    expect(first.system).toEqual([{ type: "text", text: "session s-1 opened\ndigest line" }]);
    const second = { system: [] as { type: string; text: string }[] };
    hooks.context(second);
    expect(second.system).toEqual([]);
    expect(fs.readFileSync(log, "utf8")).toBe("session open\n");
  });

  it("trims whole lines from the end and says so in one line when the digest is too long", async () => {
    const mod = await load(fakeShim(`i=0\nwhile [ $i -lt 400 ]; do echo "line $i of the digest padded out to length ........"; i=$((i+1)); done`), 2);
    const { ctx, hooks } = fakeCtx();
    await mod.default.setup(ctx);
    const e = { system: [] as { type: string; text: string }[] };
    hooks.context(e);
    const text = e.system[0].text;
    expect(text.length).toBeLessThanOrEqual(10000);
    const lines = text.split("\n");
    expect(lines.at(-1)).toMatch(/^\[superbrain: \d+ digest lines trimmed to fit 10000 characters\]$/);
    expect(lines[0]).toBe("line 0 of the digest padded out to length ........");
    expect(lines.at(-2)).toMatch(/^line \d+ of the digest padded out to length \.{8}$/);
  });

  it("registers no context hook and does not throw when session open fails", async () => {
    const mod = await load(fakeShim("echo boom >&2\nexit 3"), 3);
    const { ctx, hooks } = fakeCtx();
    await expect(mod.default.setup(ctx)).resolves.toBeUndefined();
    expect(hooks.context).toBeUndefined();
  });

  it("does not throw when the shim does not exist", async () => {
    const mod = await load(path.join(sb.root, "missing-shim"), 4);
    const { ctx, hooks } = fakeCtx();
    await expect(mod.default.setup(ctx)).resolves.toBeUndefined();
    expect(hooks.context).toBeUndefined();
  });

  it("does not wait on an open standard input", async () => {
    const mod = await load(fakeShim("cat >/dev/null\necho ok"), 5);
    const { ctx, hooks } = fakeCtx();
    await mod.default.setup(ctx);
    const e = { system: [] as { type: string; text: string }[] };
    hooks.context(e);
    expect(e.system[0].text).toBe("ok");
  });
});

describe("opencode plugin: failure handling and awkward paths", () => {
  it("prints one line and registers nothing when the host's hook call rejects", async () => {
    const mod = await load(fakeShim("echo ok"), 6);
    const lines: string[] = [];
    const real = console.error;
    console.error = (...a: unknown[]) => void lines.push(a.join(" "));
    try {
      await expect(mod.default.setup({ session: { hook: async () => Promise.reject(new Error("no such hook\nsecond line")) } })).resolves.toBeUndefined();
    } finally {
      console.error = real;
    }
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^superbrain: /);
    expect(lines[0]).not.toContain("\n");
  });

  it("does not reject when the host gives it no session at all", async () => {
    const mod = await load(fakeShim("echo ok"), 7);
    const real = console.error;
    console.error = () => {};
    try {
      await expect(mod.default.setup({})).resolves.toBeUndefined();
    } finally {
      console.error = real;
    }
  });

  it("embeds a shim path holding replacement patterns as text", () => {
    const shim = "/Users/a$&b$'c$$d \"q\" `t`/bin/superbrain";
    expect(pluginSource(shim)).toContain(`const SHIM = ${JSON.stringify(shim)}`);
  });
});

describe("opencode plugin: a digest over the cap", () => {
  it("keeps the first and the last line and trims the middle", async () => {
    const first = "session s-1 /notes/s-1.md";
    const last = "weeding due: run job:curate for a weeding pass, listed in .machine/weeding.md";
    const mod = await load(fakeShim(`echo "${first}"\necho "1 earlier session was closed as ended unclosed"\ni=0\nwhile [ $i -lt 400 ]; do echo "digest $i padded out to length ........"; i=$((i+1)); done\necho "${last}"`), 8);
    const { ctx, hooks } = fakeCtx();
    await mod.default.setup(ctx);
    const e = { system: [] as { type: string; text: string }[] };
    hooks.context(e);
    const lines = e.system[0].text.split("\n");
    expect(e.system[0].text.length).toBeLessThanOrEqual(10000);
    expect(lines[0]).toBe(first);
    expect(lines[1]).toBe("1 earlier session was closed as ended unclosed");
    expect(lines.at(-1)).toBe(last);
    expect(lines.at(-2)).toMatch(/trimmed/);
  });
});
