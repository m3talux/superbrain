import fs from "node:fs";
import path from "node:path";

export interface StandInConfig {
  dist: string;
  limitAtRun?: number | null;
  denyAtRun?: number | null;
  denyWithoutNotes?: boolean;
  refuseOnce?: boolean;
  skipLibrarianFor?: string[];
}

export interface Invocation {
  n: number;
  args: string[];
  cwd: string;
  prompt: string;
  hasProject: boolean;
  storeNotes: string[] | null;
  env: Record<string, string | undefined>;
}

const SCRIPT = String.raw`#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const cp = require("child_process");
const here = __dirname;
const cfg = JSON.parse(fs.readFileSync(path.join(here, "config.json"), "utf8"));
const args = process.argv.slice(2);
if (args.includes("--version")) {
  console.log("2.1.347 (Claude Code)");
  process.exit(0);
}
const prompt = fs.readFileSync(0, "utf8");
const countFile = path.join(here, "count");
const n = (fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, "utf8")) : 0) + 1;
fs.writeFileSync(countFile, String(n));
const home = process.env.SUPERBRAIN_HOME;
const store = home ? path.join(home, "brain") : null;
const sessions = store ? path.join(store, "sessions") : null;
const sessionId = "stand-in-" + n;
const hasProject = fs.existsSync(path.join(process.cwd(), ".claude", "settings.json"));
const storeNotes = sessions && fs.existsSync(sessions) ? fs.readdirSync(sessions).filter((f) => f !== "README.md") : null;
fs.appendFileSync(
  path.join(here, "log.jsonl"),
  JSON.stringify({
    n, args, cwd: process.cwd(), prompt, hasProject, storeNotes,
    env: {
      SUPERBRAIN_HOME: home,
      SUPERBRAIN_USER_HOME: process.env.SUPERBRAIN_USER_HOME,
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: process.env.CLAUDE_CODE_DISABLE_AUTO_MEMORY,
      ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
      OPENAI_API_KEY: process.env.OPENAI_API_KEY,
      HOME: process.env.HOME,
    },
  }) + "\n",
);
const out = (o) => console.log(JSON.stringify(o));
const usage = { input_tokens: 1000, cache_creation_input_tokens: 200, cache_read_input_tokens: 3000, output_tokens: 100 };
const result = (text, extra) => out(Object.assign({ type: "result", subtype: "success", is_error: false, duration_ms: 1500, num_turns: 4, result: text, session_id: sessionId, total_cost_usd: 0.01, usage, permission_denials: [] }, extra || {}));
out({ type: "system", subtype: "init", session_id: sessionId, model: "stand-in", tools: ["Agent", "Read"] });

if (cfg.limitAtRun && n >= cfg.limitAtRun) {
  result("Claude AI usage limit reached|1700000000", { is_error: true });
  process.exit(1);
}
const denials = cfg.denyAtRun && n === cfg.denyAtRun ? [{ tool_name: "Bash", tool_use_id: "tb" + n, tool_input: { command: "ls /" } }] : [];
const noNotes = cfg.denyWithoutNotes && denials.length > 0;

function librarian(job) {
  out({ type: "assistant", message: { content: [{ type: "tool_use", id: "t" + n, name: "Agent", input: { subagent_type: "superbrain-librarian", prompt: job } }] } });
}
function stray() {
  if (!sessions) return;
  fs.mkdirSync(sessions, { recursive: true });
  const note = "---\nsummary: Untitled session\nkind: session\narea: personal\nstatus: active\ncreated: 2026-12-15\nupdated: 2026-12-15\nsession: " + sessionId + "\noutcome: open\n---\n# Untitled session\n\n## TLDR\nNone yet.\n";
  fs.writeFileSync(path.join(sessions, "untitled-session.md"), note);
}

if (prompt.startsWith("Here is the transcript of a past session") || prompt.startsWith("Here are the transcripts of past sessions")) {
  librarian("job:close");
  const items = [...prompt.matchAll(/(\/\S+?\.txt)\D+?(?:id is |session id )(\S+?)[ ,].*?dated (\d{4}-\d{2}-\d{2})/g)];
  fs.mkdirSync(path.join(store, ".machine", "topics"), { recursive: true });
  const reg = path.join(store, ".machine", "topics", "personal.md");
  if (!fs.readFileSync(reg, "utf8").includes("## chats")) fs.appendFileSync(reg, "\n## chats\ntopic_type: general\ndescription: things said in chats\nborders: none\naliases: none\nstatus: live\ndecided: 2023-01-01\nreason: needed\n");
  for (const m of noNotes ? [] : items) {
    const text = fs.readFileSync(m[1], "utf8");
    const first = (/user: ([^\n]*)/.exec(text) || [, "nothing"])[1].slice(0, 120);
    const id = m[2];
    const note = "---\nsummary: " + first + "\ncues: [spoken in a chat]\nkind: session\narea: personal\ntopics: [chats]\ntopic_reason: a chat\nstatus: active\ncreated: " + m[3] + "\nupdated: " + m[3] + "\nsession: " + id + "\noutcome: met\n---\n# Chat " + id.replace(/\d/g, "x") + "\n\n## TLDR\n" + first + "\n";
    fs.writeFileSync(path.join(sessions, "chat-" + id.replace(/\W/g, "-") + ".md"), note);
  }
  stray();
  cp.spawnSync(process.execPath, [cfg.dist, "finalise"], { env: process.env, input: "" });
  if (cfg.refuseOnce) {
    const target = path.join(store, "sessions", "refused.md");
    out({ type: "assistant", message: { content: [{ type: "tool_use", id: "tw" + n, name: "Write", input: { file_path: target, content: "x" } }] } });
    out({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: "tw" + n, is_error: true, content: [{ type: "text", text: "PreToolUse:Write hook error: superbrain gate: refused. sessions/refused.md is not a well-formed note" }] }] } });
    denials.push({ tool_name: "Write", tool_use_id: "tw" + n, tool_input: { file_path: target } });
  }
  result("Closed " + items.length + " session(s).", { permission_denials: denials });
} else if (prompt.startsWith("Today is")) {
  const question = prompt.split("\n").slice(1).join("\n");
  const skip = (cfg.skipLibrarianFor || []).some((s) => question.includes(s));
  if (hasProject) {
    if (!skip) librarian("job:recall");
    const lines = !skip && fs.existsSync(sessions) ? fs.readdirSync(sessions).filter((f) => f.startsWith("chat-")).map((f) => (/summary: (.*)/.exec(fs.readFileSync(path.join(sessions, f), "utf8")) || [, ""])[1]) : [];
    stray();
    result(lines.length ? "From memory: " + lines.join(" / ") : "I do not know.", { permission_denials: denials });
  } else {
    result("I do not have that information.");
  }
} else if (prompt.startsWith("I will give you several history chats")) {
  result("Biscuit, green tea, Lisbon");
} else {
  result(prompt.includes("off-by-one") ? "No" : "Yes");
}
`;

export function writeStandIn(dir: string, config: StandInConfig): string {
  fs.mkdirSync(dir, { recursive: true });
  const bin = path.join(dir, "claude");
  fs.writeFileSync(bin, SCRIPT, { mode: 0o755 });
  setStandIn(dir, config);
  return bin;
}

export function setStandIn(dir: string, config: StandInConfig): void {
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify(config));
}

export function invocations(dir: string): Invocation[] {
  try {
    return fs.readFileSync(path.join(dir, "log.jsonl"), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Invocation);
  } catch {
    return [];
  }
}
