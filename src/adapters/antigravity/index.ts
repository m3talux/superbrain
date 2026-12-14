import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../../core/atomic.js";
import {
  fillPlaceholders,
  installSkillFolder,
  readCharter,
  readInstruction,
  readSkills,
  removeRecorded,
  skillFiles,
  writeManagedBlock,
  writeManagedFile,
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";
import { hookScript, type HookEvent } from "./hooks.js";

const ID = "antigravity";

const AGENT_DESCRIPTION =
  "The Librarian keeps the user's SuperBrain memory store. Delegate to it for recall, capture, curate, close and rollup jobs; the request names the job and carries today's date and the session id.";

const HOW_TO_CALL =
  "Call the `librarian` subagent with the `invoke_subagent` tool, with a brief naming the job, and in the background for a capture, a curate or a rollup where Antigravity allows it. Antigravity's planner picks a subagent from its description, so name the `librarian` agent in the brief.";

interface Layout {
  skills: string;
  agent: string;
  instruction: string;
  hooksFile: string;
}

const GROUP = "superbrain";

const HOOKS: { event: HookEvent; antigravityEvent: string }[] = [
  { event: "session-start", antigravityEvent: "SessionStart" },
];

const hooksDir = (ctx: AdapterContext) => path.join(ctx.paths.home, "hooks");
const script = (ctx: AdapterContext, event: HookEvent) => path.join(hooksDir(ctx), `${ID}-${event}.mjs`);
const sidecar = (ctx: AdapterContext) => path.join(hooksDir(ctx), `${ID}-hooks-files.json`);
const command = (file: string) => `node "${file}"`;

function layout(ctx: Pick<AdapterContext, "scope" | "userHome" | "projectDir">): Layout {
  if (ctx.scope === "user") {
    const config = path.join(ctx.userHome, ".gemini", "config");
    return {
      skills: path.join(config, "skills"),
      agent: path.join(config, "agents", "librarian.md"),
      instruction: path.join(ctx.userHome, ".gemini", "AGENTS.md"),
      hooksFile: path.join(config, "hooks.json"),
    };
  }
  const agents = path.join(ctx.projectDir, ".agents");
  return {
    skills: path.join(agents, "skills"),
    agent: path.join(agents, "agents", "librarian.md"),
    instruction: path.join(ctx.projectDir, "AGENTS.md"),
    hooksFile: path.join(agents, "hooks.json"),
  };
}

type HookGroup = Record<string, { type?: string; command?: string }[]>;

interface ParsedHooks {
  hooks: Record<string, unknown>;
  indent: string | number;
  newline: boolean;
}

function parseHooks(file: string): ParsedHooks | null {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, "utf8");
  let hooks: unknown;
  try {
    hooks = JSON.parse(text);
  } catch (e) {
    throw new Error(`${file} is not valid JSON (${(e as Error).message}); fix it, then run install again. Nothing was changed`);
  }
  if (!hooks || typeof hooks !== "object" || Array.isArray(hooks)) throw new Error(`${file} is not a JSON object; nothing was changed`);
  const indent = /^([ \t]+)"/m.exec(text)?.[1] ?? 2;
  return { hooks: hooks as Record<string, unknown>, indent, newline: text.endsWith("\n") };
}

function writeHooks(file: string, p: ParsedHooks): void {
  atomicWrite(file, `${JSON.stringify(p.hooks, null, p.indent)}${p.newline ? "\n" : ""}`);
}

function ourGroup(ctx: AdapterContext): HookGroup {
  return Object.fromEntries(HOOKS.map((h) => [h.antigravityEvent, [{ type: "command", command: command(script(ctx, h.event)) }]]));
}

function stripGroup(ctx: AdapterContext, hooks: Record<string, unknown>): void {
  const group = hooks[GROUP];
  if (!group || typeof group !== "object" || Array.isArray(group)) return;
  const ours = new Set(HOOKS.map((h) => command(script(ctx, h.event))));
  const g = group as Record<string, unknown>;
  for (const [event, entries] of Object.entries(g)) {
    if (!Array.isArray(entries)) continue;
    const kept = entries.filter((e) => !(e && typeof e === "object" && ours.has((e as { command?: string }).command ?? "")));
    if (kept.length === 0) delete g[event];
    else g[event] = kept;
  }
  if (Object.keys(g).length === 0) delete hooks[GROUP];
}

function readSidecar(file: string): string[] {
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as { files?: unknown };
    return Array.isArray(raw.files) ? raw.files.map(String) : [];
  } catch {
    return [];
  }
}

function hooksFiles(ctx: AdapterContext): string[] {
  return [...new Set([...readSidecar(sidecar(ctx)), layout(ctx).hooksFile])].sort();
}

function mergedHooks(ctx: AdapterContext, file: string): string {
  const target = parseHooks(file) ?? { hooks: {}, indent: 2, newline: true };
  target.hooks[GROUP] = ourGroup(ctx);
  return `${JSON.stringify(target.hooks, null, target.indent)}${target.newline ? "\n" : ""}`;
}

function build(ctx: AdapterContext) {
  const where = layout(ctx);
  const values = { charterPath: where.agent, howToCallLibrarian: HOW_TO_CALL };
  const agent = `---\nname: librarian\ndescription: ${AGENT_DESCRIPTION}\n---\n${fillPlaceholders(readCharter(ctx.env), ctx, values)}`;
  const block = fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, values);
  const scripts = HOOKS.map((h) => ({ path: script(ctx, h.event), content: hookScript(h.event, ctx.paths.shim) }));
  const record = { path: sidecar(ctx), content: `${JSON.stringify({ files: hooksFiles(ctx) }, null, 2)}\n` };
  return { where, values, agent, block, hookFiles: [...scripts, record] };
}

export const antigravity: Adapter = {
  id: ID,
  name: "Antigravity",
  implemented: true,
  detect: ({ userHome, projectDir }) =>
    fs.existsSync(path.join(userHome, ".gemini")) || fs.existsSync(path.join(projectDir, ".agents", "agents")),
  plan(ctx): AdapterPlan {
    const { where, values, agent, block, hookFiles } = build(ctx);
    return {
      files: [{ path: where.agent, content: agent }, ...skillFiles(ctx, where.skills, values), ...hookFiles, { path: where.hooksFile, content: mergedHooks(ctx, where.hooksFile) }],
      blocks: [{ path: where.instruction, text: block }],
      notes: [
        `merge a "${GROUP}" group with a session start hook into ${where.hooksFile}`,
        "the pre-write gate is not installed: the PreToolUse refusal and the file path and content fields of a write are not documented precisely enough",
      ],
    };
  },
  install(ctx) {
    const { where, values, agent, block, hookFiles } = build(ctx);
    const merged = mergedHooks(ctx, where.hooksFile);
    writeManagedFile(ctx, ID, where.agent, agent);
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, where.skills, values);
    writeManagedBlock(ctx, ID, where.instruction, block);
    for (const f of hookFiles) writeManagedFile(ctx, ID, f.path, f.content);
    if (ctx.dryRun) return;
    atomicWrite(where.hooksFile, merged);
  },
  uninstall(ctx) {
    const removed: string[] = [];
    if (!ctx.dryRun) {
      for (const file of hooksFiles(ctx)) {
        let parsed: ParsedHooks | null;
        try {
          parsed = parseHooks(file);
        } catch {
          continue;
        }
        if (!parsed) continue;
        stripGroup(ctx, parsed.hooks);
        if (Object.keys(parsed.hooks).length === 0) {
          fs.rmSync(file);
          removed.push(file);
        } else writeHooks(file, parsed);
      }
    }
    return [...removed, ...removeRecorded(ctx, ID)];
  },
};
