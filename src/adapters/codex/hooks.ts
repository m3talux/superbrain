import { guardedBody, withShim } from "../shared.js";

const CONTEXT_BUDGET = 9000;

const SESSION_START = `import { spawnSync } from "node:child_process";
import fs from "node:fs";

const SHIM = __SHIM__;
const BUDGET = ${CONTEXT_BUDGET};

function warn(message) {
  process.stderr.write("superbrain: " + message + "\\n");
}

function sessionId() {
  try {
    const value = JSON.parse(fs.readFileSync(0, "utf8"));
    return value && typeof value.session_id === "string" ? value.session_id : "";
  } catch {
    return "";
  }
}

function fit(text) {
  if (text.length <= BUDGET) return text;
  const lines = text.split("\\n");
  const last = lines.pop();
  const isKept = (l) => l.startsWith("session ") || l.startsWith("unclosed session ");
  const head = lines.filter(isKept);
  const rest = lines.filter((l) => !isKept(l));
  const total = (xs) => xs.join("\\n").length;
  const note = "superbrain: " + rest.length + " digest lines trimmed to fit the context limit; run superbrain digest for the rest.";
  const out = [...head];
  for (const l of rest) {
    if (total([...out, l, note, last]) > BUDGET) break;
    out.push(l);
  }
  return [...out, note, last].join("\\n");
}

`;

const SESSION_START_BODY = `
const id = sessionId();
const args = ["session", "open"];
if (id !== "") args.push("--id", id);
const r = spawnSync(SHIM, args, { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"] });
if (r.error || r.status !== 0) {
  const why = r.error ? r.error.message : String(r.stderr || "").trim().split("\\n")[0] || "exit " + r.status;
  warn("session open failed (" + why + "); no memory digest was loaded.");
} else if (r.stdout.trim() !== "") {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: fit(r.stdout.trim()) } }) + "\\n");
}
`;

export function sessionStartScript(shim: string): string {
  return `${withShim(SESSION_START, shim)}${guardedBody(SESSION_START_BODY)}`;
}
