import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../../core/atomic.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";
import { hookScript, type HookEvent } from "./hooks.js";
import {
  fillPlaceholders,
  installSkillFolder,
  readCharter,
  readInstruction,
  readSkills,
  removeRecorded,
  writeManagedBlock,
  writeManagedFile,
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

const command = (script: string) => `"${process.execPath}" "${script}"`;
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
interface ParsedJson {
  data: HooksJson;
  indent: string | number;
  newline: boolean;
}

function parseHooksJson(file: string): ParsedJson | null {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, "utf8");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`${file} is not valid JSON (${(e as Error).message}); fix it, then run install again. Nothing was changed`);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`${file} is not a JSON object; nothing was changed`);
  const indent = /^([ \t]+)"/m.exec(text)?.[1] ?? 2;
  return { data: data as HooksJson, indent, newline: text.endsWith("\n") };
}

function writeHooksJson(file: string, p: ParsedJson): void {
  atomicWrite(file, `${JSON.stringify(p.data, null, p.indent)}${p.newline ? "\n" : ""}`);
}

const isOurs = (entry: HookEntry): boolean =>
  typeof entry?.command === "string" && entry.command.endsWith(`${ID}-session-start.mjs"`) && entry.command.includes(`${path.sep}hooks${path.sep}`);

function withEntry(parsed: ParsedJson | null, cmd: string): ParsedJson {
  const out: ParsedJson = parsed ? { ...parsed, data: structuredClone(parsed.data) } : { data: { version: 1 }, indent: 2, newline: true };
  const hooks = (out.data.hooks ??= {});
  const list = (hooks.sessionStart ??= []);
  if (!list.some((e) => e.command === cmd)) list.push({ command: cmd });
  return out;
}

function withoutEntries(parsed: ParsedJson): ParsedJson {
  const data = structuredClone(parsed.data);
  const hooks = data.hooks;
  if (hooks && Array.isArray(hooks.sessionStart)) {
    const kept = hooks.sessionStart.filter((e) => !isOurs(e));
    if (kept.length === 0) delete hooks.sessionStart;
    else hooks.sessionStart = kept;
    if (Object.keys(hooks).length === 0) delete data.hooks;
  }
  return { ...parsed, data };
}

const isEmpty = (data: HooksJson): boolean => Object.keys(data).every((k) => k === "version");

function readSidecar(sidecar: string): string[] {
  try {
    const raw = JSON.parse(fs.readFileSync(sidecar, "utf8")) as { files?: unknown };
    return Array.isArray(raw.files) ? raw.files.map(String) : [];
  } catch {
    return [];
  }
}

function sidecarContent(sidecar: string, current: string): string {
  return `${JSON.stringify({ files: [...new Set([...readSidecar(sidecar), current])].sort() }, null, 2)}\n`;
}

function terminalHookFile(cmd: string): string {
  return `${JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: "command", command: cmd, timeout: 30 }] }] } }, null, 2)}\n`;
}

function agentContent(ctx: AdapterContext, agentFile: string): string {
  const charter = fillPlaceholders(readCharter(ctx.env), ctx, { charterPath: agentFile, howToCallLibrarian: HOW_TO_CALL });
  return `---\ndescription: ${AGENT_DESCRIPTION}\n---\n${charter}`;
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
    if (l.terminal) {
      files.push({ path: l.terminalHookFile, content: terminalHookFile(cmd) });
      notes.push(TERMINAL_NOTE);
    } else {
      const merged = withEntry(parseHooksJson(l.hooksJson), cmd);
      files.push({ path: l.hooksJson, content: `${JSON.stringify(merged.data, null, merged.indent)}${merged.newline ? "\n" : ""}` });
      files.push({ path: l.sidecar, content: sidecarContent(l.sidecar, l.hooksJson) });
      notes.push(`merge a sessionStart hook into ${l.hooksJson}; the pre-write gate and the Librarian finalise hook are left out`);
    }
    const blocks = instructionFile ? [{ path: instructionFile, text: contract(ctx, agentFile) }] : [];
    if (!instructionFile) {
      notes.push("user scope: no user-level instruction file is documented for this harness, so the driving contract is installed only with --scope project");
    }
    return { files, blocks, notes };
  },
  install(ctx) {
    const l = layout(ctx);
    const { skillsRoot, agentFile, instructionFile } = l;
    const values = { charterPath: agentFile, howToCallLibrarian: HOW_TO_CALL };
    const existing = l.terminal ? null : parseHooksJson(l.hooksJson);
    writeManagedFile(ctx, ID, agentFile, agentContent(ctx, agentFile));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, skillsRoot, values);
    if (instructionFile) writeManagedBlock(ctx, ID, instructionFile, contract(ctx, agentFile));
    writeManagedFile(ctx, ID, l.script, hookScript(l.event, ctx.paths.shim));
    const cmd = command(l.script);
    if (l.terminal) {
      writeManagedFile(ctx, ID, l.terminalHookFile, terminalHookFile(cmd));
      return;
    }
    writeManagedFile(ctx, ID, l.sidecar, sidecarContent(l.sidecar, l.hooksJson));
    if (ctx.dryRun) return;
    writeHooksJson(l.hooksJson, withEntry(existing, cmd));
  },
  uninstall(ctx) {
    const l = layout(ctx);
    const removed: string[] = [];
    if (!ctx.dryRun) {
      for (const file of new Set([...readSidecar(l.sidecar), l.hooksJson])) {
        let parsed: ParsedJson | null;
        try {
          parsed = parseHooksJson(file);
        } catch {
          continue;
        }
        if (!parsed) continue;
        const stripped = withoutEntries(parsed);
        if (isEmpty(stripped.data)) {
          fs.rmSync(file);
          removed.push(file);
        } else writeHooksJson(file, stripped);
      }
    }
    return [...removed, ...removeRecorded(ctx, ID)];
  },
};
