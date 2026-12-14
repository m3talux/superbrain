import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../core/atomic.js";
import { contentDir } from "../core/content.js";
import { parseNote } from "../core/frontmatter.js";
import { readManifest, recordEntry, writeManifest, type ManifestEntry } from "../core/manifest.js";
import type { AdapterContext } from "./types.js";

export const BLOCK_START = "<!-- superbrain:start -->";
export const BLOCK_END = "<!-- superbrain:end -->";

function locateBlock(text: string): { start: number; end: number } | null {
  const start = text.indexOf(BLOCK_START);
  const end = text.indexOf(BLOCK_END);
  if (start === -1 && end === -1) return null;
  if (start === -1 || end === -1 || end < start || text.indexOf(BLOCK_START, start + 1) !== -1 || text.indexOf(BLOCK_END, end + 1) !== -1) {
    throw new Error(`the superbrain markers in this file are unbalanced; fix or remove them by hand (${BLOCK_START} ... ${BLOCK_END})`);
  }
  return { start, end: end + BLOCK_END.length };
}

export function insertBlock(existing: string, text: string): string {
  const block = `${BLOCK_START}\n${text.replace(/\n+$/, "")}\n${BLOCK_END}`;
  const at = locateBlock(existing);
  if (at) return existing.slice(0, at.start) + block + existing.slice(at.end);
  if (existing === "") return `${block}\n`;
  return `${existing.endsWith("\n") ? existing : `${existing}\n`}\n${block}\n`;
}

export function removeBlock(existing: string): string {
  const at = locateBlock(existing);
  if (!at) return existing;
  let before = existing.slice(0, at.start);
  let after = existing.slice(at.end).replace(/^\n/, "");
  if (before.endsWith("\n\n") && (after === "" || after.startsWith("\n"))) before = before.slice(0, -1);
  return before + after;
}

function sameFile(entry: ManifestEntry, harness: string, kind: ManifestEntry["kind"], file: string): boolean {
  return entry.harness === harness && entry.kind === kind && entry.path === file;
}

export function writeManagedFile(ctx: AdapterContext, harness: string, file: string, content: string, opts: { overwrite?: boolean } = {}): void {
  if (ctx.dryRun) return;
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") !== content) {
    const managed = readManifest(ctx.paths).entries.some((e) => sameFile(e, harness, "file", file));
    if (!managed && !opts.overwrite) throw new Error(`refusing to overwrite unmanaged file ${file}`);
  }
  atomicWrite(file, content);
  recordEntry(ctx.paths, { harness, kind: "file", path: file });
}

export function writeManagedBlock(ctx: AdapterContext, harness: string, file: string, text: string): void {
  if (ctx.dryRun) return;
  const existed = fs.existsSync(file);
  const current = existed ? fs.readFileSync(file, "utf8") : "";
  atomicWrite(file, insertBlock(current, text));
  recordEntry(ctx.paths, { harness, kind: "block", path: file, createdFile: !existed });
}

export function removeRecorded(ctx: AdapterContext, harness?: string): string[] {
  const manifest = readManifest(ctx.paths);
  const mine = manifest.entries.filter((e) => harness === undefined || e.harness === harness);
  const removed: string[] = [];
  for (const e of mine.filter((x) => x.kind !== "dir")) {
    if (!fs.existsSync(e.path)) continue;
    if (e.kind === "file") {
      if (!ctx.dryRun) fs.rmSync(e.path);
      removed.push(e.path);
    } else {
      const left = removeBlock(fs.readFileSync(e.path, "utf8"));
      if (!ctx.dryRun) {
        if (e.createdFile && left.trim() === "") fs.rmSync(e.path);
        else atomicWrite(e.path, left);
      }
      removed.push(e.path);
    }
  }
  const dirs = mine.filter((x) => x.kind === "dir").sort((a, b) => b.path.length - a.path.length);
  for (const d of dirs) {
    if (!ctx.dryRun) {
      try {
        fs.rmdirSync(d.path);
      } catch {
        continue;
      }
    }
    removed.push(d.path);
  }
  if (!ctx.dryRun) writeManifest(ctx.paths, { version: 1, entries: manifest.entries.filter((e) => !mine.includes(e)) });
  return removed;
}

function requireContent(env: NodeJS.ProcessEnv): string {
  const dir = contentDir(env);
  if (!dir) throw new Error("the packaged content/ folder was not found next to the app");
  return dir;
}

function readContentFile(env: NodeJS.ProcessEnv, ...parts: string[]): string {
  const file = path.join(requireContent(env), ...parts);
  if (!fs.existsSync(file)) throw new Error(`content file ${parts.join("/")} is missing from the packaged content`);
  return fs.readFileSync(file, "utf8");
}

export function readCharter(env: NodeJS.ProcessEnv): string {
  return readContentFile(env, "librarian", "charter.md");
}

export function readInstruction(env: NodeJS.ProcessEnv, name: "driving-contract" | "for-orchestrators" | string): string {
  return readContentFile(env, "instructions", `${name}.md`);
}

export interface SkillFile {
  rel: string;
  content: string;
}

export interface Skill {
  name: string;
  description: string;
  files: SkillFile[];
}

function walkFiles(root: string, dir = ""): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walkFiles(root, rel));
    else if (e.isFile()) out.push(rel);
  }
  return out.sort();
}

export function readSkills(env: NodeJS.ProcessEnv): Skill[] {
  const root = path.join(requireContent(env), "skills");
  if (!fs.existsSync(root)) throw new Error("content/skills is missing from the packaged content");
  const skills: Skill[] = [];
  for (const e of fs.readdirSync(root, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const dir = path.join(root, e.name);
    if (!e.isDirectory() || !fs.existsSync(path.join(dir, "SKILL.md"))) continue;
    const files = walkFiles(dir).map((rel) => ({ rel, content: fs.readFileSync(path.join(dir, rel), "utf8") }));
    const skillMd = files.find((f) => f.rel === "SKILL.md")!;
    const fm = parseNote(skillMd.content).data;
    skills.push({ name: String(fm.name ?? e.name), description: String(fm.description ?? ""), files });
  }
  return skills;
}

export interface PlaceholderValues {
  charterPath?: string;
  howToCallLibrarian?: string;
}

export function howToCallWithoutSubagents(charterPath: string): string {
  return `Do the job yourself: read the Librarian's charter at \`${charterPath}\`, load the skill named for the job (\`superbrain-capture\` for \`job:capture\`, and so on), and follow it as the Librarian would. While you do, you are the Librarian: you may read and write the store, under the charter's rules. When the job is done, go back to the user's work and keep out of the store again.`;
}

export function fillPlaceholders(text: string, ctx: AdapterContext, values: PlaceholderValues = {}): string {
  let out = text;
  if (values.howToCallLibrarian !== undefined) out = out.replaceAll("{{HOW_TO_CALL_LIBRARIAN}}", values.howToCallLibrarian);
  if (values.charterPath !== undefined) out = out.replaceAll("{{CHARTER_PATH}}", values.charterPath);
  out = out.replaceAll("{{SUPERBRAIN_BIN}}", ctx.paths.shim).replaceAll("{{STORE_PATH}}", ctx.paths.store);
  const left = /\{\{[A-Z_]+\}\}/.exec(out);
  if (left) throw new Error(`placeholder ${left[0]} has no value; pass it to fillPlaceholders`);
  return out;
}

export function installSkillFolder(ctx: AdapterContext, harness: string, skillName: string, targetRoot: string, values: PlaceholderValues = {}): string[] {
  const skill = readSkills(ctx.env).find((s) => s.name === skillName);
  if (!skill) throw new Error(`no skill named ${skillName} in the packaged content`);
  const base = path.join(targetRoot, skillName);
  const written: string[] = [];
  const dirs = new Set<string>([base]);
  for (const f of skill.files) {
    let d = path.dirname(path.join(base, f.rel));
    while (d.length > base.length) {
      dirs.add(d);
      d = path.dirname(d);
    }
  }
  if (!ctx.dryRun) {
    for (const d of dirs) if (!fs.existsSync(d)) recordEntry(ctx.paths, { harness, kind: "dir", path: d });
  }
  for (const f of skill.files) {
    const file = path.join(base, f.rel);
    writeManagedFile(ctx, harness, file, fillPlaceholders(f.content, ctx, values));
    written.push(file);
  }
  return written;
}
