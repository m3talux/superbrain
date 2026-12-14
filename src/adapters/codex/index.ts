import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../../core/atomic.js";
import {
  fillPlaceholders,
  howToCallWithoutSubagents,
  installSkillFolder,
  neutralCharterPath,
  readInstruction,
  readSkills,
  removeRecorded,
  skillFiles,
  writeManagedBlock,
  writeManagedFile,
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
const command = (script: string) => `node "${script}"`;

function readSidecar(sidecar: string): string[] {
  try {
    const raw = JSON.parse(fs.readFileSync(sidecar, "utf8")) as { files?: unknown };
    return Array.isArray(raw.files) ? raw.files.map(String) : [];
  } catch {
    return [];
  }
}

interface Group {
  matcher?: string;
  hooks?: { type?: string; command?: string }[];
}
interface HooksJson {
  hooks?: Record<string, Group[]>;
  [key: string]: unknown;
}
interface Parsed {
  doc: HooksJson;
  indent: string | number;
  newline: boolean;
}

function parseHooks(file: string): Parsed | null {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, "utf8");
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch (e) {
    throw new Error(`${file} is not valid JSON (${(e as Error).message}); fix it, then run install again. Nothing was changed`);
  }
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) throw new Error(`${file} is not a JSON object; nothing was changed`);
  return { doc: doc as HooksJson, indent: /^([ \t]+)"/m.exec(text)?.[1] ?? 2, newline: text.endsWith("\n") };
}

function writeHooks(file: string, p: Parsed): void {
  atomicWrite(file, `${JSON.stringify(p.doc, null, p.indent)}${p.newline ? "\n" : ""}`);
}

function addEntry(doc: HooksJson, script: string): void {
  const groups = ((doc.hooks ??= {}).SessionStart ??= []);
  const cmd = command(script);
  if (groups.some((g) => g.hooks?.some((x) => x.command === cmd))) return;
  groups.push({ matcher: MATCHER, hooks: [{ type: "command", command: cmd }] });
}

function stripEntry(doc: HooksJson, script: string): void {
  const hooks = doc.hooks;
  if (!hooks || typeof hooks !== "object") return;
  const groups = hooks.SessionStart;
  if (!Array.isArray(groups)) return;
  const cmd = command(script);
  const kept = groups
    .map((g) => (Array.isArray(g.hooks) ? { ...g, hooks: g.hooks.filter((x) => x.command !== cmd) } : g))
    .filter((g, i) => !(Array.isArray(groups[i].hooks) && g.hooks?.length === 0));
  if (kept.length === 0) delete hooks.SessionStart;
  else hooks.SessionStart = kept;
  if (Object.keys(hooks).length === 0) delete doc.hooks;
}

function values(t: Targets) {
  return { charterPath: t.charterFile, howToCallLibrarian: howToCallWithoutSubagents(t.charterFile) };
}

export const codex: Adapter = {
  id: ID,
  name: "Codex",
  implemented: true,
  detect: (ctx) => fs.existsSync(path.join(ctx.userHome, ".codex")) || fs.existsSync(path.join(ctx.projectDir, ".codex")),
  plan(ctx): AdapterPlan {
    const t = targets(ctx);
    const v = values(t);
    const files = skillFiles(ctx, t.skillsRoot, v);
    const block = fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, v);
    files.push({ path: t.script, content: sessionStartScript(ctx.paths.shim) });
    files.push({ path: t.sidecar, content: `${JSON.stringify({ files: [...new Set([...readSidecar(t.sidecar), t.hooksFile])].sort() }, null, 2)}\n` });
    return {
      files,
      blocks: [{ path: t.instructionFile, text: block }],
      notes: [
        `merge a session start hook into ${t.hooksFile}`,
        "no subagent and no write gate: the host follows the skill itself under the charter",
      ],
    };
  },
  install(ctx) {
    const t = targets(ctx);
    const v = values(t);
    const existing = parseHooks(t.hooksFile);
    for (const f of codex.plan(ctx).files) if (!f.path.startsWith(t.skillsRoot + path.sep)) writeManagedFile(ctx, ID, f.path, f.content);
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, t.skillsRoot, v);
    writeManagedBlock(ctx, ID, t.instructionFile, fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, v));
    if (ctx.dryRun) return;
    const target = existing ?? { doc: {}, indent: 2, newline: true };
    addEntry(target.doc, t.script);
    writeHooks(t.hooksFile, target);
  },
  uninstall(ctx) {
    const t = targets(ctx);
    const removed: string[] = [];
    if (!ctx.dryRun) {
      for (const file of new Set([...readSidecar(t.sidecar), t.hooksFile])) {
        let parsed: Parsed | null;
        try {
          parsed = parseHooks(file);
        } catch {
          continue;
        }
        if (!parsed) continue;
        stripEntry(parsed.doc, t.script);
        if (Object.keys(parsed.doc).length === 0) {
          fs.rmSync(file);
          removed.push(file);
        } else writeHooks(file, parsed);
      }
    }
    return [...removed, ...removeRecorded(ctx, ID)];
  },
};
