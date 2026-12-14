import fs from "node:fs";
import path from "node:path";
import {
  fileListText,
  fillPlaceholders,
  installSkillFolder,
  mergedJson,
  nodeCommand,
  planKeeps,
  readCharter,
  readFileList,
  readInstruction,
  readSkills,
  removeRecorded,
  skillFiles,
  uninstallJsonFiles,
  writeManagedBlock,
  writeManagedFile,
  writeMergedJson,
  type JsonDoc,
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
const command = nodeCommand;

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

function ourGroup(ctx: AdapterContext): HookGroup {
  return Object.fromEntries(HOOKS.map((h) => [h.antigravityEvent, [{ type: "command", command: command(script(ctx, h.event)) }]]));
}

function stripGroup(ctx: AdapterContext, hooks: JsonDoc, original: JsonDoc): void {
  const group = hooks[GROUP];
  if (!group || typeof group !== "object" || Array.isArray(group)) return;
  const ours = new Set(ourCommands(ctx));
  const hadEvents = (original[GROUP] && typeof original[GROUP] === "object" ? original[GROUP] : {}) as Record<string, unknown>;
  const g = group as Record<string, unknown>;
  let touched = false;
  for (const [event, entries] of Object.entries(g)) {
    if (!Array.isArray(entries)) continue;
    const kept = entries.filter((e) => !(e && typeof e === "object" && ours.has((e as { command?: string }).command ?? "")));
    if (kept.length === entries.length) continue;
    touched = true;
    if (kept.length === 0 && !(event in hadEvents)) delete g[event];
    else g[event] = kept;
  }
  if (touched && Object.keys(g).length === 0 && !(GROUP in original)) delete hooks[GROUP];
}

const ourCommands = (ctx: AdapterContext): string[] => HOOKS.map((h) => command(script(ctx, h.event)));

const hooksFiles = (ctx: AdapterContext): string[] => [...new Set([...readFileList(sidecar(ctx)), layout(ctx).hooksFile])].sort();

function mergedHooks(ctx: AdapterContext, file: string): string {
  return mergedJson(file, (doc) => {
    doc[GROUP] = ourGroup(ctx);
  });
}

function build(ctx: AdapterContext) {
  const where = layout(ctx);
  const values = { charterPath: where.agent, howToCallLibrarian: HOW_TO_CALL };
  const agent = `---\nname: librarian\ndescription: ${AGENT_DESCRIPTION}\n---\n${fillPlaceholders(readCharter(ctx.env), ctx, values)}`;
  const block = fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, values);
  const scripts = HOOKS.map((h) => ({ path: script(ctx, h.event), content: hookScript(h.event, ctx.paths.shim) }));
  const record = { path: sidecar(ctx), content: fileListText(sidecar(ctx), where.hooksFile) };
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
    const blocks = [{ path: where.instruction, text: block }];
    const hooks = { path: where.hooksFile, content: mergedHooks(ctx, where.hooksFile) };
    return {
      files: [{ path: where.agent, content: agent }, ...skillFiles(ctx, where.skills, values), ...hookFiles, hooks, ...planKeeps(ctx, blocks, [hooks])],
      blocks,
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
    writeMergedJson(ctx, ID, where.hooksFile, merged);
  },
  uninstall(ctx) {
    const ours = ourCommands(ctx);
    const json = ctx.dryRun
      ? { removed: [], keep: [] }
      : uninstallJsonFiles(ctx, hooksFiles(ctx), {
          strip: (doc, original) => stripGroup(ctx, doc, original),
          ours,
          held: [...HOOKS.map((h) => script(ctx, h.event)), sidecar(ctx)],
        });
    return [...json.removed, ...removeRecorded(ctx, ID, { keep: json.keep })];
  },
};
