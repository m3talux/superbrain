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
  writeManagedBlock,
  writeManagedFile,
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";
import { hookScript, LIBRARIAN_AGENT, type HookEvent } from "./hooks.js";

const ID = "claude-code";
export const LEGACY_PLUGIN = "superbrain@m3talux";

interface HookSpec {
  event: HookEvent;
  claudeEvent: string;
  matcher?: string;
}

const HOOKS: HookSpec[] = [
  { event: "session-start", claudeEvent: "SessionStart" },
  { event: "pre-write", claudeEvent: "PreToolUse", matcher: "Write" },
  { event: "subagent-stop", claudeEvent: "SubagentStop", matcher: LIBRARIAN_AGENT },
];

const AGENT_DESCRIPTION =
  "Keeper of the user's long-term memory store. Use proactively for any memory job: recalling something from before this session, capturing a decision, lesson or to-do, curating, closing a session, or a rollup. Send it the job as job:recall, job:capture, job:curate, job:close or job:rollup, with today's date and the session id.";

const HOW_TO_CALL = `Send the \`${LIBRARIAN_AGENT}\` subagent a brief naming the job and the skill it uses (\`superbrain-capture\` for \`job:capture\`, and so on), and in the background for a capture, a curate or a rollup. Start it by naming it: "Use the ${LIBRARIAN_AGENT} subagent to run job:capture ...".`;

function layout(ctx: AdapterContext) {
  const root = path.join(ctx.scope === "user" ? ctx.userHome : ctx.projectDir, ".claude");
  const hooksDir = path.join(ctx.paths.home, "hooks");
  return {
    root,
    agentFile: path.join(root, "agents", `${LIBRARIAN_AGENT}.md`),
    skillsDir: path.join(root, "skills"),
    instructionFile: ctx.scope === "user" ? path.join(root, "CLAUDE.md") : path.join(ctx.projectDir, "CLAUDE.md"),
    settingsFile: path.join(root, "settings.json"),
    hooksDir,
    script: (event: HookEvent) => path.join(hooksDir, `${ID}-${event}.mjs`),
    sidecar: path.join(hooksDir, `${ID}-settings.json`),
  };
}

const command = (script: string) => `node "${script}"`;

function mergedSettingsList(ctx: AdapterContext): string[] {
  const l = layout(ctx);
  return [...new Set([...readSidecar(l.sidecar), l.settingsFile])].sort();
}

function readSidecar(sidecar: string): string[] {
  try {
    const raw = JSON.parse(fs.readFileSync(sidecar, "utf8")) as { files?: unknown };
    return Array.isArray(raw.files) ? raw.files.map(String) : [];
  } catch {
    return [];
  }
}

interface Settings {
  hooks?: Record<string, Group[]>;
  [key: string]: unknown;
}
interface Group {
  matcher?: string;
  hooks?: { type?: string; command?: string }[];
}

interface ParsedSettings {
  settings: Settings;
  indent: string | number;
  newline: boolean;
}

function parseSettings(file: string): ParsedSettings | null {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, "utf8");
  let settings: unknown;
  try {
    settings = JSON.parse(text);
  } catch (e) {
    throw new Error(`${file} is not valid JSON (${(e as Error).message}); fix it, then run install again. Nothing was changed`);
  }
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) throw new Error(`${file} is not a JSON object; nothing was changed`);
  const indent = /^([ \t]+)"/m.exec(text)?.[1] ?? 2;
  return { settings: settings as Settings, indent, newline: text.endsWith("\n") };
}

function writeSettings(file: string, p: ParsedSettings): void {
  atomicWrite(file, `${JSON.stringify(p.settings, null, p.indent)}${p.newline ? "\n" : ""}`);
}

const isOurs = (c: string | undefined, hooksDir: string): boolean =>
  typeof c === "string" && HOOKS.some((h) => c === command(path.join(hooksDir, `${ID}-${h.event}.mjs`)));

function addHooks(settings: Settings, hooksDir: string): void {
  const hooks = (settings.hooks ??= {});
  for (const h of HOOKS) {
    const groups = (hooks[h.claudeEvent] ??= []);
    const cmd = command(path.join(hooksDir, `${ID}-${h.event}.mjs`));
    if (groups.some((g) => g.hooks?.some((x) => x.command === cmd))) continue;
    groups.push({ ...(h.matcher ? { matcher: h.matcher } : {}), hooks: [{ type: "command", command: cmd }] });
  }
}

function stripHooks(settings: Settings, hooksDir: string): void {
  const hooks = settings.hooks;
  if (!hooks || typeof hooks !== "object") return;
  for (const [event, groups] of Object.entries(hooks)) {
    if (!Array.isArray(groups)) continue;
    const kept = groups
      .map((g) => (Array.isArray(g.hooks) ? { ...g, hooks: g.hooks.filter((x) => !isOurs(x.command, hooksDir)) } : g))
      .filter((g, i) => !(Array.isArray(groups[i].hooks) && g.hooks?.length === 0));
    if (kept.length === 0) delete hooks[event];
    else hooks[event] = kept;
  }
  if (Object.keys(hooks).length === 0) delete settings.hooks;
}

export interface LegacyPluginStatus {
  enabled: boolean;
  file: string | null;
}

export function legacyPluginEnabled(ctx: Pick<AdapterContext, "scope" | "userHome" | "projectDir">): LegacyPluginStatus {
  const root = path.join(ctx.scope === "user" ? ctx.userHome : ctx.projectDir, ".claude");
  for (const name of ["settings.json", "settings.local.json"]) {
    const file = path.join(root, name);
    try {
      const raw = JSON.parse(fs.readFileSync(file, "utf8")) as { enabledPlugins?: Record<string, unknown> };
      if (raw.enabledPlugins?.[LEGACY_PLUGIN] === true) return { enabled: true, file };
    } catch {
      continue;
    }
  }
  return { enabled: false, file: null };
}

function legacyWarning(file: string): string {
  return `${LEGACY_PLUGIN} (SuperBrain 0.x) is enabled in ${file}. Its hooks and the hooks installed here would both run. Disable the old plugin (/plugin, or set "${LEGACY_PLUGIN}": false in enabledPlugins) before relying on SuperBrain 1.0.`;
}

function agentFile(ctx: AdapterContext): string {
  const l = layout(ctx);
  const header = `---\nname: ${LIBRARIAN_AGENT}\ndescription: ${JSON.stringify(AGENT_DESCRIPTION)}\ntools: Read, Grep, Glob, Write, Edit, Bash\n---\n\nUse the shell only to run \`${ctx.paths.shim}\`, and nothing else.\n\n`;
  return header + fillPlaceholders(readCharter(ctx.env), ctx, { charterPath: l.agentFile });
}

function contract(ctx: AdapterContext): string {
  return fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, { charterPath: layout(ctx).agentFile, howToCallLibrarian: HOW_TO_CALL });
}

function plan(ctx: AdapterContext): AdapterPlan {
  const l = layout(ctx);
  const values = { charterPath: l.agentFile, howToCallLibrarian: HOW_TO_CALL };
  const files = [{ path: l.agentFile, content: agentFile(ctx) }];
  for (const skill of readSkills(ctx.env)) {
    for (const f of skill.files) files.push({ path: path.join(l.skillsDir, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, values) });
  }
  for (const h of HOOKS) files.push({ path: l.script(h.event), content: hookScript(h.event, ctx.paths.shim) });
  files.push({ path: l.sidecar, content: `${JSON.stringify({ files: mergedSettingsList(ctx) }, null, 2)}\n` });
  const notes = [`merge session start, pre-write gate and Librarian stop hooks into ${l.settingsFile}`];
  const legacy = legacyPluginEnabled(ctx);
  if (legacy.enabled && legacy.file) notes.push(`WARNING: ${legacyWarning(legacy.file)}`);
  return { files, blocks: [{ path: l.instructionFile, text: contract(ctx) }], notes };
}

function install(ctx: AdapterContext): void {
  const l = layout(ctx);
  const existing = parseSettings(l.settingsFile);
  const legacy = legacyPluginEnabled(ctx);
  if (legacy.enabled && legacy.file && !ctx.dryRun) ctx.err(`superbrain: WARNING: ${legacyWarning(legacy.file)}\n`);
  const planned = plan(ctx);
  for (const f of planned.files) if (!f.path.startsWith(l.skillsDir + path.sep)) writeManagedFile(ctx, ID, f.path, f.content);
  const values = { charterPath: l.agentFile, howToCallLibrarian: HOW_TO_CALL };
  for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, l.skillsDir, values);
  writeManagedBlock(ctx, ID, l.instructionFile, contract(ctx));
  if (ctx.dryRun) return;
  const target = existing ?? { settings: {}, indent: 2, newline: true };
  addHooks(target.settings, l.hooksDir);
  writeSettings(l.settingsFile, target);
}

function uninstall(ctx: AdapterContext): string[] {
  const l = layout(ctx);
  const removed: string[] = [];
  const files = new Set([...readSidecar(l.sidecar), l.settingsFile]);
  if (!ctx.dryRun) {
    for (const file of files) {
      let parsed: ParsedSettings | null;
      try {
        parsed = parseSettings(file);
      } catch {
        continue;
      }
      if (!parsed) continue;
      stripHooks(parsed.settings, l.hooksDir);
      if (Object.keys(parsed.settings).length === 0) {
        fs.rmSync(file);
        removed.push(file);
      } else writeSettings(file, parsed);
    }
  }
  return [...removed, ...removeRecorded(ctx, ID)];
}

export const claudeCode: Adapter = {
  id: ID,
  name: "Claude Code",
  implemented: true,
  detect: (ctx) => fs.existsSync(path.join(ctx.userHome, ".claude")) || fs.existsSync(path.join(ctx.projectDir, ".claude")),
  plan,
  install,
  uninstall,
};
