import fs from "node:fs";
import path from "node:path";
import {
  fillPlaceholders,
  fileListText,
  installSkillFolder,
  mergedJson,
  nodeCommand,
  planKeeps,
  readCharter,
  readFileList,
  readInstruction,
  readSkills,
  removeRecorded,
  stripCommandGroups,
  uninstallJsonFiles,
  writeManagedBlock,
  writeManagedFile,
  writeMergedJson,
  type JsonDoc,
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";
import { FINALISE_SEEN, hookScript, LIBRARIAN_AGENT, type HookEvent } from "./hooks.js";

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

const command = nodeCommand;

function mergedSettingsList(ctx: AdapterContext): string {
  const l = layout(ctx);
  return fileListText(l.sidecar, l.settingsFile);
}

interface Settings {
  hooks?: Record<string, Group[]>;
  [key: string]: unknown;
}
interface Group {
  matcher?: string;
  hooks?: { type?: string; command?: string }[];
}

const hookCommands = (hooksDir: string): string[] => HOOKS.map((h) => command(path.join(hooksDir, `${ID}-${h.event}.mjs`)));

function addHooks(doc: JsonDoc, hooksDir: string): void {
  const hooks = ((doc as Settings).hooks ??= {});
  for (const h of HOOKS) {
    const groups = (hooks[h.claudeEvent] ??= []);
    const cmd = command(path.join(hooksDir, `${ID}-${h.event}.mjs`));
    if (groups.some((g) => g.hooks?.some((x) => x.command === cmd))) continue;
    groups.push({ ...(h.matcher ? { matcher: h.matcher } : {}), hooks: [{ type: "command", command: cmd }] });
  }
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

function build(ctx: AdapterContext) {
  const l = layout(ctx);
  const values = { charterPath: l.agentFile, howToCallLibrarian: HOW_TO_CALL };
  const files = [{ path: l.agentFile, content: agentFile(ctx) }];
  for (const skill of readSkills(ctx.env)) {
    for (const f of skill.files) files.push({ path: path.join(l.skillsDir, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, values) });
  }
  for (const h of HOOKS) files.push({ path: l.script(h.event), content: hookScript(h.event, ctx.paths.shim) });
  files.push({ path: l.sidecar, content: mergedSettingsList(ctx) });
  const settings = { path: l.settingsFile, content: mergedJson(l.settingsFile, (doc) => addHooks(doc, l.hooksDir)) };
  return { l, values, files, settings, blocks: [{ path: l.instructionFile, text: contract(ctx) }] };
}

function plan(ctx: AdapterContext): AdapterPlan {
  const { l, files, settings, blocks } = build(ctx);
  const notes = [`merge session start, pre-write gate and Librarian stop hooks into ${l.settingsFile}`];
  const legacy = legacyPluginEnabled(ctx);
  if (legacy.enabled && legacy.file) notes.push(`WARNING: ${legacyWarning(legacy.file)}`);
  return { files: [...files, settings, ...planKeeps(ctx, blocks, [settings])], blocks, notes };
}

function install(ctx: AdapterContext): void {
  const { l, values, files, settings, blocks } = build(ctx);
  const legacy = legacyPluginEnabled(ctx);
  if (legacy.enabled && legacy.file && !ctx.dryRun) ctx.err(`superbrain: WARNING: ${legacyWarning(legacy.file)}\n`);
  for (const f of files) if (!f.path.startsWith(l.skillsDir + path.sep)) writeManagedFile(ctx, ID, f.path, f.content);
  for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, l.skillsDir, values);
  writeManagedBlock(ctx, ID, blocks[0].path, blocks[0].text);
  writeMergedJson(ctx, ID, settings.path, settings.content);
}

function uninstall(ctx: AdapterContext): string[] {
  const l = layout(ctx);
  const ours = hookCommands(l.hooksDir);
  const json = ctx.dryRun
    ? { removed: [], keep: [] }
    : uninstallJsonFiles(ctx, new Set([...readFileList(l.sidecar), l.settingsFile]), {
        strip: (doc, original) => stripCommandGroups(doc, original, (c) => c !== undefined && ours.includes(c)),
        ours,
        held: [...HOOKS.map((h) => l.script(h.event)), l.sidecar],
      });
  if (!ctx.dryRun) fs.rmSync(path.join(l.hooksDir, FINALISE_SEEN), { force: true });
  return [...json.removed, ...removeRecorded(ctx, ID, { keep: json.keep })];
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
