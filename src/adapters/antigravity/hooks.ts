import { guardedBody, withShim } from "../shared.js";

export type HookEvent = "session-start";

const LIMIT = 10000;

const PRELUDE = `import { spawnSync } from "node:child_process";
import fs from "node:fs";

const SHIM = __SHIM__;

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

function runShim(args) {
  const r = spawnSync(SHIM, args, { encoding: "utf8", input: "", timeout: 20000 });
  return { failure: r.error ? r.error.message : null, r };
}

function firstLine(text) {
  return String(text || "").trim().split("\\n")[0];
}
`;

const SESSION_START = `
const LIMIT = ${LIMIT};
const NOTE = "[digest trimmed to fit " + LIMIT + " characters]";

function fit(text) {
  if (text.length <= LIMIT) return text;
  const lines = text.split("\\n");
  while (lines.length > 1 && lines.join("\\n").length + 1 + NOTE.length > LIMIT) lines.pop();
  return (lines.join("\\n") + "\\n" + NOTE).slice(0, LIMIT);
}

const input = readInput() || {};
const args = ["session", "open"];
if (typeof input.conversationId === "string" && input.conversationId !== "") args.push("--id", input.conversationId);
const { failure, r } = runShim(args);
if (failure || r.status !== 0) {
  warn("session open failed (" + (failure || firstLine(r.stderr) || "exit " + r.status) + "); no memory digest was loaded.");
} else if (r.stdout.trim() !== "") {
  process.stdout.write(JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: fit(r.stdout.trim()) } }] }) + "\\n");
}
`;

const BODIES: Record<HookEvent, string> = { "session-start": SESSION_START };

export function hookScript(event: HookEvent, shim: string): string {
  return `${withShim(PRELUDE, shim)}${guardedBody(BODIES[event])}`;
}
