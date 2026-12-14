import fs from "node:fs";
import path from "node:path";
import {
  fileListText,
  fillPlaceholders,
  howToCallWithoutSubagents,
  installSkillFolder,
  mergedJson,
  neutralCharterPath,
  nodeCommand,
  planKeeps,
  readFileList,
  readInstruction,
  readSkills,
  removeRecorded,
  skillFiles,
  stripCommandGroups,
  uninstallJsonFiles,
  writeManagedBlock,
  writeManagedFile,
  writeMergedJson,
  type JsonDoc,
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";
import { sessionStartScript } from "./hooks.js";

const ID = "codex";

interface Targets {
  skillsRoot: string;
  instructionFile: string;
  charterFile: string;
  hooksFile: string;
  hooksDir: string;
  script: string;
  sidecar: string;
}

function targets(ctx: AdapterContext): Targets {
  const user = ctx.scope === "user";
  const instructionDir = user ? path.join(ctx.userHome, ".codex") : ctx.projectDir;
  const override = path.join(instructionDir, "AGENTS.override.md");
  return {
    skillsRoot: path.join(user ? ctx.userHome : ctx.projectDir, ".agents", "skills"),
    instructionFile: fs.existsSync(override) ? override : path.join(instructionDir, "AGENTS.md"),
    charterFile: neutralCharterPath(ctx),
    hooksFile: path.join(user ? ctx.userHome : ctx.projectDir, ".codex", "hooks.json"),
    hooksDir: path.join(ctx.paths.home, "hooks"),
    script: path.join(ctx.paths.home, "hooks", `${ID}-session-start.mjs`),
    sidecar: path.join(ctx.paths.home, "hooks", `${ID}-hooks-files.json`),
  };
}

const MATCHER = "startup|resume";
const command = nodeCommand;

interface Group {
  matcher?: string;
  hooks?: { type?: string; command?: string }[];
}
interface HooksJson {
  hooks?: Record<string, Group[]>;
  [key: string]: unknown;
}

function addEntry(doc: JsonDoc, script: string): void {
  const groups = (((doc as HooksJson).hooks ??= {}).SessionStart ??= []);
  const cmd = command(script);
  if (groups.some((g) => g.hooks?.some((x) => x.command === cmd))) return;
  groups.push({ matcher: MATCHER, hooks: [{ type: "command", command: cmd }] });
}

function values(t: Targets) {
  return { charterPath: t.charterFile, howToCallLibrarian: howToCallWithoutSubagents(t.charterFile) };
}

function build(ctx: AdapterContext) {
  const t = targets(ctx);
  const v = values(t);
  const files = skillFiles(ctx, t.skillsRoot, v);
  files.push({ path: t.script, content: sessionStartScript(ctx.paths.shim) });
  files.push({ path: t.sidecar, content: fileListText(t.sidecar, t.hooksFile) });
  const hooks = { path: t.hooksFile, content: mergedJson(t.hooksFile, (doc) => addEntry(doc, t.script)) };
  const blocks = [{ path: t.instructionFile, text: fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, v) }];
  return { t, v, files, hooks, blocks };
}

export const codex: Adapter = {
  id: ID,
  name: "Codex",
  implemented: true,
  detect: (ctx) => fs.existsSync(path.join(ctx.userHome, ".codex")) || fs.existsSync(path.join(ctx.projectDir, ".codex")),
  plan(ctx): AdapterPlan {
    const { t, files, hooks, blocks } = build(ctx);
    return {
      files: [...files, hooks, ...planKeeps(ctx, blocks, [hooks])],
      blocks,
      notes: [
        `merge a session start hook into ${t.hooksFile}`,
        "no subagent and no write gate: the host follows the skill itself under the charter",
      ],
    };
  },
  install(ctx) {
    const { t, v, files, hooks, blocks } = build(ctx);
    for (const f of files) if (!f.path.startsWith(t.skillsRoot + path.sep)) writeManagedFile(ctx, ID, f.path, f.content);
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, t.skillsRoot, v);
    writeManagedBlock(ctx, ID, blocks[0].path, blocks[0].text);
    writeMergedJson(ctx, ID, hooks.path, hooks.content);
  },
  uninstall(ctx) {
    const t = targets(ctx);
    const ours = command(t.script);
    const json = ctx.dryRun
      ? { removed: [], keep: [] }
      : uninstallJsonFiles(ctx, new Set([...readFileList(t.sidecar), t.hooksFile]), {
          strip: (doc, original) => stripCommandGroups(doc, original, (c) => c === ours),
          ours: [ours],
          held: [t.script, t.sidecar],
        });
    return [...json.removed, ...removeRecorded(ctx, ID, { keep: json.keep })];
  },
};
