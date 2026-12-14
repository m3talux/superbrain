import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hookScript as antigravityScript } from "../src/adapters/antigravity/hooks.js";
import { hookScript as claudeScript } from "../src/adapters/claude-code/hooks.js";
import { sessionStartScript as codexScript } from "../src/adapters/codex/hooks.js";
import { hookScript as copilotScript } from "../src/adapters/copilot/hooks.js";
import { hookScript as grokScript } from "../src/adapters/grok-build/hooks.js";
import { sandbox, type Sandbox } from "./helpers.js";

let sb: Sandbox;
beforeEach(() => {
  sb = sandbox();
});
afterEach(() => sb?.cleanup());

const FIRST = "session s-1 /notes/s-1.md";
const PINNED = "2 earlier sessions were closed as ended unclosed";
const LAST = "weeding due: run job:curate for a weeding pass, listed in .machine/weeding.md";

function digestShim(lines: number, width: number, opts: { pinned?: boolean; weeding?: boolean } = { pinned: true, weeding: true }): string {
  const shim = path.join(sb.root, "shim.sh");
  const body = `node -e 'const out=[${JSON.stringify(FIRST)}];${opts.pinned ? `out.push(${JSON.stringify(PINNED)});` : ""}for(let i=0;i<${lines};i++)out.push("digest "+String(i).padStart(6,"0")+" "+"x".repeat(${width}));${opts.weeding ? `out.push(${JSON.stringify(LAST)});` : ""}process.stdout.write(out.join("\\n")+"\\n")'`;
  fs.writeFileSync(shim, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  return shim;
}

function run(source: string, input: unknown) {
  const file = path.join(sb.root, "wrapper.mjs");
  fs.writeFileSync(file, source);
  return spawnSync("node", [file], { input: JSON.stringify(input), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

interface Wrapper {
  name: string;
  cap: number;
  measure: (s: string) => number;
  lines: number;
  width: number;
  source: (shim: string) => string;
  input: unknown;
  text: (stdout: string) => string;
}

const WRAPPERS: Wrapper[] = [
  {
    name: "claude-code",
    cap: 10000,
    measure: (s) => s.length,
    lines: 400,
    width: 40,
    source: (shim) => claudeScript("session-start", shim),
    input: { session_id: "a" },
    text: (o) => JSON.parse(o).hookSpecificOutput.additionalContext,
  },
  {
    name: "codex",
    cap: 9000,
    measure: (s) => s.length,
    lines: 400,
    width: 40,
    source: (shim) => codexScript(shim),
    input: { session_id: "a" },
    text: (o) => JSON.parse(o).hookSpecificOutput.additionalContext,
  },
  {
    name: "grok-build",
    cap: 10000,
    measure: (s) => s.length,
    lines: 400,
    width: 40,
    source: (shim) => grokScript("session-start", shim),
    input: { session_id: "a" },
    text: (o) => JSON.parse(o).additional_context,
  },
  {
    name: "grok-build terminal",
    cap: 10000,
    measure: (s) => s.length,
    lines: 400,
    width: 40,
    source: (shim) => grokScript("terminal-session-start", shim),
    input: { sessionId: "a" },
    text: (o) => o.replace(/\n$/, ""),
  },
  {
    name: "antigravity",
    cap: 10000,
    measure: (s) => s.length,
    lines: 400,
    width: 40,
    source: (shim) => antigravityScript("session-start", shim),
    input: { conversationId: "a" },
    text: (o) => JSON.parse(o).injectSteps[0].systemMessage.systemMessage,
  },
  {
    name: "copilot",
    cap: 10 * 1024 * 1024 - 1024,
    measure: (s) => Buffer.byteLength(s),
    lines: 120000,
    width: 99,
    source: (shim) => copilotScript("session-start", shim),
    input: { sessionId: "a" },
    text: (o) => JSON.parse(o).additionalContext,
  },
];

describe.each(WRAPPERS)("$name: a digest over the cap", (w) => {
  const digestLines = (lines: string[]) =>
    lines.forEach((l, i) => expect(l).toMatch(new RegExp(`^digest ${String(i).padStart(6, "0")} x{${w.width}}$`)));

  it("keeps the session line, the closed-earlier line and the weeding line, and trims only the digest between them", () => {
    const r = run(w.source(digestShim(w.lines, w.width)), w.input);
    expect(r.status).toBe(0);
    const text = w.text(r.stdout);
    expect(w.measure(text)).toBeLessThanOrEqual(w.cap);
    const lines = text.split("\n");
    expect(lines[0]).toBe(FIRST);
    expect(lines[1]).toBe(PINNED);
    expect(lines.at(-1)).toBe(LAST);
    expect(lines.at(-2)).toMatch(/trimmed/);
    const kept = lines.slice(2, -2);
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.length).toBeLessThan(w.lines);
    digestLines(kept);
  });

  it("without a weeding line, trims the digest from its end and says so last", () => {
    const r = run(w.source(digestShim(w.lines, w.width, { pinned: true })), w.input);
    const lines = w.text(r.stdout).split("\n");
    expect(w.measure(lines.join("\n"))).toBeLessThanOrEqual(w.cap);
    expect(lines[0]).toBe(FIRST);
    expect(lines[1]).toBe(PINNED);
    expect(lines.at(-1)).toMatch(/trimmed/);
    digestLines(lines.slice(2, -1));
  });

  it("passes a digest under the cap through unchanged", () => {
    const r = run(w.source(digestShim(3, 10)), w.input);
    expect(w.text(r.stdout)).toBe(`${FIRST}\n${PINNED}\ndigest 000000 xxxxxxxxxx\ndigest 000001 xxxxxxxxxx\ndigest 000002 xxxxxxxxxx\n${LAST}`);
  });
});
