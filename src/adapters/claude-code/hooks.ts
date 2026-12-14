import { FIT_LINES, guardedBody, withShim } from "../shared.js";

export const LIBRARIAN_AGENT = "superbrain-librarian";
export const FINALISE_SEEN = "claude-code-finalise-seen.json";

export type HookEvent = "session-start" | "pre-write" | "subagent-stop";

const PRELUDE = `import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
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

function runShim(args, input) {
  const r = spawnSync(SHIM, args, { encoding: "utf8", input, timeout: 20000 });
  if (r.error) return { failure: r.error.message, r };
  return { failure: null, r };
}

function firstLine(text) {
  return String(text || "").trim().split("\\n")[0];
}

${FIT_LINES}
function reply(event, text) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: fitLines(text, 10000) } }) + "\\n");
}
`;

const SESSION_START = `
const input = readInput() || {};
const args = ["session", "open"];
if (typeof input.session_id === "string" && input.session_id !== "") args.push("--id", input.session_id);
const { failure, r } = runShim(args);
if (failure || r.status !== 0) {
  warn("session open failed (" + (failure || firstLine(r.stderr) || "exit " + r.status) + "); no memory digest was loaded.");
} else if (r.stdout.trim() !== "") {
  reply("SessionStart", r.stdout.trim());
}
`;

const PRE_WRITE = `
const input = readInput();
const target = input && input.tool_input && typeof input.tool_input === "object" ? input.tool_input : null;
if (!target) {
  warn("could not read the hook input; the write was not checked.");
} else if (typeof target.file_path === "string" && target.file_path !== "") {
  const content = typeof target.content === "string" ? target.content : "";
  const { failure, r } = runShim(["gate", "--file", target.file_path], content);
  if (!failure && r.status === 2) {
    process.stderr.write(r.stderr);
    process.exit(2);
  }
  if (failure || r.status !== 0) {
    warn("the write check failed (" + (failure || firstLine(r.stderr) || "exit " + r.status) + "); the write was allowed unchecked.");
  }
}
`;

const SUBAGENT_STOP = `
const SEEN = new URL(${JSON.stringify(FINALISE_SEEN)}, import.meta.url);
const input = readInput() || {};
if (typeof input.agent_type === "string" && input.agent_type !== ${JSON.stringify(LIBRARIAN_AGENT)}) process.exit(0);
const { failure, r } = runShim(["finalise"]);
if (failure) {
  warn("finalise failed (" + failure + "); run it by hand.");
} else if (r.status !== 0) {
  const report = (r.stdout + r.stderr).trim();
  const key = crypto.createHash("sha256").update(String(input.session_id || "") + "\\n" + report).digest("hex");
  let seen = [];
  try {
    seen = JSON.parse(fs.readFileSync(SEEN, "utf8"));
  } catch {}
  if (!Array.isArray(seen)) seen = [];
  if (!seen.includes(key)) {
    try {
      fs.writeFileSync(SEEN, JSON.stringify([...seen, key].slice(-20)));
    } catch {}
    reply("SubagentStop", "superbrain finalise:\\n" + report + "\\nfinalise exited " + r.status + "; act on what it reports.");
  }
}
`;

const BODIES: Record<HookEvent, string> = { "session-start": SESSION_START, "pre-write": PRE_WRITE, "subagent-stop": SUBAGENT_STOP };

export function hookScript(event: HookEvent, shim: string): string {
  return `${withShim(PRELUDE, shim)}${guardedBody(BODIES[event])}`;
}
