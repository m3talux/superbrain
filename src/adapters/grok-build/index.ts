import fs from "node:fs";
import path from "node:path";
import type { Adapter, AdapterContext, AdapterPlan, PlannedFile } from "../types.js";
import { hookScript, type HookEvent } from "./hooks.js";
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
  uninstallJsonFiles,
  writeManagedBlock,
  writeManagedFile,
  writeMergedJson,
  type JsonDoc,
} from "../shared.js";

const ID = "grok-build";
const CURSOR = ".cursor";
const GROK = ".grok";

const AGENT_DESCRIPTION =
  "The Librarian, the only author and curator of the SuperBrain memory store. Use it to recall from the store, capture decisions and facts into it, curate it, close a session and roll up a period. Send it a brief naming the job.";

const HOW_TO_CALL =
  "Request the `librarian` subagent with the `/librarian` syntax in your prompt, naming the job (for example, \"/librarian job:recall ...\").";

function configRoot(base: string): string {
  const cursor = fs.existsSync(path.join(base, CURSOR));
  const grok = fs.existsSync(path.join(base, GROK));
  return path.join(base, grok && !cursor ? GROK : CURSOR);
}

function baseDir(ctx: Pick<AdapterContext, "userHome" | "projectDir"> & { scope: AdapterContext["scope"] }): string {
  return ctx.scope === "user" ? ctx.userHome : ctx.projectDir;
}

function layout(ctx: AdapterContext) {
  const root = configRoot(baseDir(ctx));
  const hooksDir = path.join(ctx.paths.home, "hooks");
  const terminal = path.basename(root) === GROK;
  const event: HookEvent = terminal ? "terminal-session-start" : "session-start";
  return {
    terminal,
    event,
    script: path.join(hooksDir, `${ID}-${event}.mjs`),
    hooksJson: path.join(root, "hooks.json"),
    terminalHookFile: path.join(root, "hooks", "superbrain.json"),
    sidecar: path.join(hooksDir, `${ID}-hooks-json.json`),
    skillsRoot: path.join(root, "skills"),
    agentFile: path.join(root, "agents", "librarian.md"),
    instructionFile: ctx.scope === "project" ? path.join(ctx.projectDir, "AGENTS.md") : undefined,
  };
}

const command = nodeCommand;
const TERMINAL_NOTE =
  "terminal agent: the session-start hook is installed, but the documentation does not say whether its output reaches the model (unconfirmed); the pre-write gate and the Librarian finalise hook are left out";

interface HookEntry {
  command?: string;
}
interface HooksJson {
  version?: number;
  hooks?: Record<string, HookEntry[]>;
  [key: string]: unknown;
}

function addEntry(cmd: string): (doc: JsonDoc) => void {
  return (doc) => {
    const hooks = ((doc as HooksJson).hooks ??= {});
    const list = (hooks.sessionStart ??= []);
    if (!list.some((e) => e.command === cmd)) list.push({ command: cmd });
  };
}

function stripEntry(cmd: string): (doc: JsonDoc, original: JsonDoc) => void {
  return (doc, original) => {
    const hooks = (doc as HooksJson).hooks;
    if (!hooks || !Array.isArray(hooks.sessionStart)) return;
    const kept = hooks.sessionStart.filter((e) => e?.command !== cmd);
    if (kept.length === hooks.sessionStart.length) return;
    const had = (original as HooksJson).hooks;
    if (kept.length === 0 && !(had && "sessionStart" in had)) delete hooks.sessionStart;
    else hooks.sessionStart = kept;
    if (Object.keys(hooks).length === 0 && !had) delete doc.hooks;
  };
}

const onlyVersion = (doc: JsonDoc): boolean => Object.keys(doc).every((k) => k === "version");

function terminalHookFile(cmd: string): string {
  return `${JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: "command", command: cmd, timeout: 30 }] }] } }, null, 2)}\n`;
}

function agentContent(ctx: AdapterContext, agentFile: string): string {
  const charter = fillPlaceholders(readCharter(ctx.env), ctx, { charterPath: agentFile, howToCallLibrarian: HOW_TO_CALL });
  return `---\nname: librarian\ndescription: ${AGENT_DESCRIPTION}\n---\n${charter}`;
}

function contract(ctx: AdapterContext, agentFile: string): string {
  return fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, { charterPath: agentFile, howToCallLibrarian: HOW_TO_CALL });
}

export const grokBuild: Adapter = {
  id: ID,
  name: "Grok Build (formerly Cursor)",
  implemented: true,
  detect: ({ userHome, projectDir }) =>
    [userHome, projectDir].some((base) => fs.existsSync(path.join(base, CURSOR)) || fs.existsSync(path.join(base, GROK))),
  plan(ctx): AdapterPlan {
    const l = layout(ctx);
    const { skillsRoot, agentFile, instructionFile } = l;
    const values = { charterPath: agentFile, howToCallLibrarian: HOW_TO_CALL };
    const files = [{ path: agentFile, content: agentContent(ctx, agentFile) }];
    for (const skill of readSkills(ctx.env)) {
      for (const f of skill.files) {
        files.push({ path: path.join(skillsRoot, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, values) });
      }
    }
    const cmd = command(l.script);
    files.push({ path: l.script, content: hookScript(l.event, ctx.paths.shim) });
    const notes: string[] = [];
    const merged: PlannedFile[] = [];
    if (l.terminal) {
      files.push({ path: l.terminalHookFile, content: terminalHookFile(cmd) });
      notes.push(TERMINAL_NOTE);
    } else {
      merged.push({ path: l.hooksJson, content: mergedJson(l.hooksJson, addEntry(cmd), { version: 1 }) });
      files.push(merged[0]);
      files.push({ path: l.sidecar, content: fileListText(l.sidecar, l.hooksJson) });
      notes.push(`merge a sessionStart hook into ${l.hooksJson}; the pre-write gate and the Librarian finalise hook are left out`);
    }
    const blocks = instructionFile ? [{ path: instructionFile, text: contract(ctx, agentFile) }] : [];
    if (!instructionFile) {
      notes.push("user scope: no user-level instruction file is documented for this harness, so the driving contract is installed only with --scope project");
    }
    files.push(...planKeeps(ctx, blocks, merged));
    return { files, blocks, notes };
  },
  install(ctx) {
    const l = layout(ctx);
    const { skillsRoot, agentFile, instructionFile } = l;
    const values = { charterPath: agentFile, howToCallLibrarian: HOW_TO_CALL };
    const cmd = command(l.script);
    const merged = l.terminal ? null : mergedJson(l.hooksJson, addEntry(cmd), { version: 1 });
    writeManagedFile(ctx, ID, agentFile, agentContent(ctx, agentFile));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, skillsRoot, values);
    if (instructionFile) writeManagedBlock(ctx, ID, instructionFile, contract(ctx, agentFile));
    writeManagedFile(ctx, ID, l.script, hookScript(l.event, ctx.paths.shim));
    if (l.terminal) {
      writeManagedFile(ctx, ID, l.terminalHookFile, terminalHookFile(cmd));
      return;
    }
    writeManagedFile(ctx, ID, l.sidecar, fileListText(l.sidecar, l.hooksJson));
    writeMergedJson(ctx, ID, l.hooksJson, merged as string);
  },
  uninstall(ctx) {
    const l = layout(ctx);
    const script = path.join(path.dirname(l.script), `${ID}-session-start.mjs`);
    const ours = command(script);
    const json = ctx.dryRun
      ? { removed: [], keep: [] }
      : uninstallJsonFiles(ctx, new Set([...readFileList(l.sidecar), l.hooksJson]), {
          strip: stripEntry(ours),
          ours: [ours],
          held: [script, l.sidecar],
          isEmpty: onlyVersion,
        });
    return [...json.removed, ...removeRecorded(ctx, ID, { keep: json.keep })];
  },
};
