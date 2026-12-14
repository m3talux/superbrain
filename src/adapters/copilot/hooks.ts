import { nodeCommand, withShim } from "../shared.js";

export const HOOK_FILE = "superbrain.json";

export type HookEvent = "session-start";

const OUTPUT_LIMIT = 10 * 1024 * 1024;

const SESSION_START = `import { spawnSync } from "node:child_process";
import fs from "node:fs";

const SHIM = __SHIM__;
const LIMIT = ${OUTPUT_LIMIT} - 1024;

function firstLine(text) {
  return String(text || "").trim().split("\\n")[0];
}

function trim(text) {
  if (Buffer.byteLength(text) <= LIMIT) return text;
  const lines = text.split("\\n");
  const note = "superbrain: the digest was trimmed to fit the output limit.";
  let size = Buffer.byteLength(note) + 1;
  const kept = [];
  for (const line of lines) {
    size += Buffer.byteLength(line) + 1;
    if (size > LIMIT) break;
    kept.push(line);
  }
  return kept.join("\\n") + "\\n" + note;
}

try {
  let input = {};
  try {
    const value = JSON.parse(fs.readFileSync(0, "utf8"));
    if (value && typeof value === "object") input = value;
  } catch {}
  const args = ["session", "open"];
  if (typeof input.sessionId === "string" && input.sessionId !== "") args.push("--id", input.sessionId);
  const r = spawnSync(SHIM, args, { encoding: "utf8", input: "", timeout: 20000, maxBuffer: 64 * 1024 * 1024 });
  if (r.error || r.status !== 0) {
    process.stderr.write("superbrain: session open failed (" + (r.error ? r.error.message : firstLine(r.stderr) || "exit " + r.status) + "); no memory digest was loaded.\\n");
  } else if (r.stdout.trim() !== "") {
    process.stdout.write(JSON.stringify({ additionalContext: trim(r.stdout.trim()) }) + "\\n");
  }
} catch (e) {
  process.stderr.write("superbrain: the session start hook failed (" + firstLine(e && e.message) + ").\\n");
}
`;

export function hookScript(_event: HookEvent, shim: string): string {
  return withShim(SESSION_START, shim);
}

export function hookConfig(script: string): string {
  const powershell = `node '${script.replace(/'/g, "''")}'`;
  const entry = { type: "command", bash: nodeCommand(script), powershell, cwd: ".", timeoutSec: 30 };
  return `${JSON.stringify({ version: 1, hooks: { sessionStart: [entry] } }, null, 2)}\n`;
}
