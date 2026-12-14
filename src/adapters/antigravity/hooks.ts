import { FIT_LINES, guardedBody, withShim } from "../shared.js";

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

${FIT_LINES}`;

const SESSION_START = `
const LIMIT = ${LIMIT};

const input = readInput() || {};
const args = ["session", "open"];
if (typeof input.conversationId === "string" && input.conversationId !== "") args.push("--id", input.conversationId);
const { failure, r } = runShim(args);
if (failure || r.status !== 0) {
  warn("session open failed (" + (failure || firstLine(r.stderr) || "exit " + r.status) + "); no memory digest was loaded.");
} else if (r.stdout.trim() !== "") {
  process.stdout.write(JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: fitLines(r.stdout.trim(), LIMIT) } }] }) + "\\n");
}
`;

const BODIES: Record<HookEvent, string> = { "session-start": SESSION_START };

export function hookScript(event: HookEvent, shim: string): string {
  return `${withShim(PRELUDE, shim)}${guardedBody(BODIES[event])}`;
}
