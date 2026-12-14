import { guardedBody, withShim } from "../shared.js";

export type HookEvent = "session-start" | "terminal-session-start";

const CONTEXT_CAP = 10000;

const PRELUDE = `import { spawnSync } from "node:child_process";
import fs from "node:fs";

const SHIM = __SHIM__;
const CAP = ${CONTEXT_CAP};

function warn(message) {
  process.stderr.write("superbrain: " + message + "\\n");
}

function readInput() {
  try {
    const value = JSON.parse(fs.readFileSync(0, "utf8"));
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function firstLine(text) {
  return String(text || "").trim().split("\\n")[0];
}

function capLines(text) {
  if (text.length <= CAP) return text;
  const lines = text.split("\\n");
  let kept = lines.slice();
  while (kept.length > 1 && kept.join("\\n").length > CAP - 120) kept.pop();
  return kept.join("\\n") + "\\n[superbrain: digest trimmed, " + (lines.length - kept.length) + " lines dropped]";
}

function sessionOpen(id) {
  const args = ["session", "open"];
  if (typeof id === "string" && id !== "") args.push("--id", id);
  const r = spawnSync(SHIM, args, { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"] });
  if (r.error || r.status !== 0) {
    warn("session open failed (" + (r.error ? r.error.message : firstLine(r.stderr) || "exit " + r.status) + "); no memory digest was loaded.");
    return "";
  }
  return capLines(r.stdout.trim());
}
`;

const SESSION_START = `
const input = readInput() || {};
const text = sessionOpen(input.session_id);
if (text !== "") process.stdout.write(JSON.stringify({ additional_context: text }) + "\\n");
`;

const TERMINAL_SESSION_START = `
const input = readInput() || {};
const text = sessionOpen(input.sessionId);
if (text !== "") process.stdout.write(text + "\\n");
`;

const BODIES: Record<HookEvent, string> = { "session-start": SESSION_START, "terminal-session-start": TERMINAL_SESSION_START };

export function hookScript(event: HookEvent, shim: string): string {
  return `${withShim(PRELUDE, shim)}${guardedBody(BODIES[event])}`;
}
