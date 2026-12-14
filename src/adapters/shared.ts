import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../core/atomic.js";
import { contentDir } from "../core/content.js";
import { parseNote } from "../core/frontmatter.js";
import { readManifest, recordEntry, writeManifest, type ManifestEntry } from "../core/manifest.js";
import type { AdapterContext, PlannedBlock, PlannedFile } from "./types.js";

export const BLOCK_START = "<!-- superbrain:start -->";
export const BLOCK_END = "<!-- superbrain:end -->";
const SHARED_SKILLS = path.join(".agents", "skills");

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
  if (existing.endsWith("\n")) return `${existing}\n${block}\n`;
  return `${existing}\n\n${block}`;
}

export function removeBlock(existing: string): string {
  const at = locateBlock(existing);
  if (!at) return existing;
  let before = existing.slice(0, at.start);
  const raw = existing.slice(at.end);
  if (raw === "" && before.endsWith("\n\n")) return before.slice(0, -2);
  let after = raw.replace(/^\n/, "");
  if (before.endsWith("\n\n") && (after === "" || after.startsWith("\n"))) before = before.slice(0, -1);
  return before + after;
}

function sameFile(entry: ManifestEntry, harness: string, kind: ManifestEntry["kind"], file: string): boolean {
  return entry.harness === harness && entry.kind === kind && entry.path === file;
}

function recordFolders(ctx: AdapterContext, harness: string, file: string): void {
  const known = new Set(readManifest(ctx.paths).entries.filter((e) => e.kind === "dir").map((e) => e.path));
  const fresh: string[] = [];
  for (let d = path.dirname(file); ; d = path.dirname(d)) {
    if (fs.existsSync(d) && !known.has(d)) break;
    fresh.push(d);
    if (path.dirname(d) === d) break;
  }
  for (const d of fresh.reverse()) recordEntry(ctx.paths, { harness, kind: "dir", path: d, scope: ctx.scope });
}

const BACKUPS = "backups";

const sha = (data: string | Uint8Array): string => crypto.createHash("sha256").update(data).digest("hex");

function readBytes(file: string): Buffer | null {
  try {
    return fs.readFileSync(file);
  } catch {
    return null;
  }
}

function rewrite(file: string, content: string | Uint8Array): void {
  let target = file;
  let mode: number | undefined;
  try {
    target = fs.realpathSync(file);
    mode = fs.statSync(target).mode & 0o777;
  } catch {
    /* a file that does not exist yet is written where it is named */
  }
  atomicWrite(target, content, mode);
  if (mode !== undefined) fs.chmodSync(target, mode);
}

interface Kept {
  path: string;
  existed: boolean;
  original: string | null;
  written: string | null;
}

function keptPaths(ctx: Pick<AdapterContext, "paths">, file: string): { record: string; original: string } {
  const id = sha(path.resolve(file)).slice(0, 24);
  const dir = path.join(ctx.paths.home, BACKUPS);
  return { record: path.join(dir, `${id}.json`), original: path.join(dir, `${id}.orig`) };
}

function readKept(record: string): Kept | null {
  try {
    const raw = JSON.parse(fs.readFileSync(record, "utf8")) as Partial<Kept>;
    if (typeof raw.existed !== "boolean") return null;
    return { path: String(raw.path), existed: raw.existed, original: raw.original ?? null, written: raw.written ?? null };
  } catch {
    return null;
  }
}

function isBackup(ctx: Pick<AdapterContext, "paths">, file: string): boolean {
  return file.startsWith(path.join(ctx.paths.home, BACKUPS) + path.sep);
}

function nextKept(file: string, prior: Kept | null, before: Buffer | null, after: string): Kept {
  const written = sha(after);
  if (!prior) return { path: file, existed: before !== null, original: before ? sha(before) : null, written };
  const asLeft = before === null ? !prior.existed : sha(before) === prior.written;
  return { ...prior, written: asLeft ? written : null };
}

const keptText = (kept: Kept): string => `${JSON.stringify(kept, null, 2)}\n`;

function keepOriginal(ctx: AdapterContext, harness: string, file: string, before: Buffer | null, after: string): void {
  const k = keptPaths(ctx, file);
  const prior = readKept(k.record);
  const next = nextKept(file, prior, before, after);
  if (!prior && before) atomicWrite(k.original, before, 0o600);
  recordFolders(ctx, harness, k.record);
  atomicWrite(k.record, keptText(next), 0o600);
  recordEntry(ctx.paths, { harness, kind: "file", path: k.record, scope: ctx.scope });
  if (next.existed) recordEntry(ctx.paths, { harness, kind: "file", path: k.original, scope: ctx.scope });
}

export function planKeeps(ctx: AdapterContext, blocks: PlannedBlock[], merged: PlannedFile[]): PlannedFile[] {
  const items = [
    ...blocks.map((b) => ({ path: b.path, after: insertBlock(readBytes(b.path)?.toString("utf8") ?? "", b.text) })),
    ...merged.map((m) => ({ path: m.path, after: m.content })),
  ];
  return items.flatMap(({ path: file, after }) => {
    const k = keptPaths(ctx, file);
    const prior = readKept(k.record);
    const before = readBytes(file);
    const next = nextKept(file, prior, before, after);
    const out: PlannedFile[] = [{ path: k.record, content: keptText(next) }];
    if (next.existed) out.push({ path: k.original, content: (prior?.existed ? readBytes(k.original) : before)?.toString("utf8") ?? "" });
    return out;
  });
}

export type Given = "absent" | "restored" | "removed" | "cleaned";

function giveBack(
  ctx: AdapterContext,
  file: string,
  strip: (text: string, original: string) => { text: string; empty: boolean },
  createdFallback: boolean,
): Given {
  const current = readBytes(file);
  if (current === null) return "absent";
  const k = keptPaths(ctx, file);
  const kept = readKept(k.record);
  if (kept && kept.written === sha(current)) {
    if (!kept.existed) {
      fs.rmSync(file);
      return "removed";
    }
    const original = readBytes(k.original);
    if (original && sha(original) === kept.original) {
      rewrite(file, original);
      return "restored";
    }
  }
  const original = kept?.existed ? readBytes(k.original) : null;
  const priorText = original && sha(original) === kept?.original ? original.toString("utf8") : "";
  const { text, empty } = strip(current.toString("utf8"), priorText);
  if (empty && (kept ? !kept.existed : createdFallback)) {
    fs.rmSync(file);
    return "removed";
  }
  if (text === current.toString("utf8")) return "absent";
  rewrite(file, text);
  ctx.err(`superbrain: ${file} was edited since install and was cleaned in place: only SuperBrain's entries were removed, the rest is as it was.\n`);
  return "cleaned";
}

export function writeManagedFile(ctx: AdapterContext, harness: string, file: string, content: string, opts: { overwrite?: boolean } = {}): void {
  if (ctx.dryRun) return;
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") !== content) {
    const managed = readManifest(ctx.paths).entries.some((e) => sameFile(e, harness, "file", file));
    if (!managed && !opts.overwrite) throw new Error(`refusing to overwrite unmanaged file ${file}`);
  }
  recordFolders(ctx, harness, file);
  atomicWrite(file, content);
  recordEntry(ctx.paths, { harness, kind: "file", path: file, scope: ctx.scope });
}

export function writeManagedBlock(ctx: AdapterContext, harness: string, file: string, text: string): void {
  if (ctx.dryRun) return;
  const before = readBytes(file);
  const existed = before !== null;
  const next = insertBlock(existed ? before.toString("utf8") : "", text);
  const createdBySibling = readManifest(ctx.paths).entries.some((e) => e.kind === "block" && e.path === file && e.createdFile);
  keepOriginal(ctx, harness, file, before, next);
  recordFolders(ctx, harness, file);
  rewrite(file, next);
  recordEntry(ctx.paths, { harness, kind: "block", path: file, createdFile: !existed || createdBySibling, scope: ctx.scope });
}

export type JsonDoc = Record<string, unknown>;

interface JsonShape {
  indent: string | number;
  newline: boolean;
  eol: string;
}

function readJsonObject(file: string, text: string): { doc: JsonDoc; shape: JsonShape } {
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch (e) {
    throw new Error(`${file} is not valid JSON (${(e as Error).message})`);
  }
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) throw new Error(`${file} is not a JSON object`);
  return {
    doc: doc as JsonDoc,
    shape: { indent: /^([ \t]+)"/m.exec(text)?.[1] ?? (text.trim().includes("\n") ? 2 : 0), newline: text.endsWith("\n"), eol: text.includes("\r\n") ? "\r\n" : "\n" },
  };
}

function writeJsonText(doc: JsonDoc, shape: JsonShape): string {
  const out = `${JSON.stringify(doc, null, shape.indent)}${shape.newline ? "\n" : ""}`;
  return shape.eol === "\n" ? out : out.replace(/\n/g, shape.eol);
}

export function mergedJson(file: string, add: (doc: JsonDoc) => void, fresh: JsonDoc = {}): string {
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  let parsed: { doc: JsonDoc; shape: JsonShape };
  try {
    parsed = text === null ? { doc: fresh, shape: { indent: 2, newline: true, eol: "\n" } } : readJsonObject(file, text);
  } catch (e) {
    throw new Error(`${(e as Error).message}; fix it, then run install again. Nothing was changed`);
  }
  add(parsed.doc);
  return writeJsonText(parsed.doc, parsed.shape);
}

export function writeMergedJson(ctx: AdapterContext, harness: string, file: string, merged: string): void {
  if (ctx.dryRun) return;
  keepOriginal(ctx, harness, file, readBytes(file), merged);
  recordFolders(ctx, harness, file);
  rewrite(file, merged);
}

export interface JsonStrip {
  strip(doc: JsonDoc, original: JsonDoc): void;
  ours: string[];
  held: string[];
  isEmpty?(doc: JsonDoc): boolean;
}

function originalDoc(text: string): JsonDoc {
  try {
    const doc = JSON.parse(text) as unknown;
    return doc && typeof doc === "object" && !Array.isArray(doc) ? (doc as JsonDoc) : {};
  } catch {
    return {};
  }
}

const hasNothing = (doc: JsonDoc): boolean => Object.keys(doc).length === 0;

export function uninstallJsonFiles(ctx: AdapterContext, files: Iterable<string>, spec: JsonStrip): { removed: string[]; keep: string[] } {
  const removed: string[] = [];
  const keep: string[] = [];
  for (const file of files) {
    try {
      const outcome = giveBack(
        ctx,
        file,
        (text, priorText) => {
          const { doc, shape } = readJsonObject(file, text);
          spec.strip(doc, originalDoc(priorText));
          return { text: writeJsonText(doc, shape), empty: (spec.isEmpty ?? hasNothing)(doc) };
        },
        false,
      );
      if (outcome === "removed") removed.push(file);
    } catch (e) {
      const text = readBytes(file)?.toString("utf8") ?? "";
      const left = spec.ours.filter((c) => text.includes(JSON.stringify(c).slice(1, -1)));
      const entries = left.length > 0 ? `still in it: ${left.join(" ; ")}` : "no SuperBrain entry could be read in it";
      ctx.err(`superbrain: ${(e as Error).message}, so it was left as it is and the hook scripts it may point at were kept (${entries}). Fix the file or delete those entries, then run uninstall again.\n`);
      const k = keptPaths(ctx, file);
      keep.push(...spec.held, k.record, k.original);
      for (const h of keep) ctx.held?.keep.add(h);
      ctx.held?.files.add(file);
    }
  }
  return { removed, keep };
}

export function stripCommandGroups(doc: JsonDoc, original: JsonDoc, isOurs: (command: string | undefined) => boolean): void {
  const hooks = doc.hooks as Record<string, unknown> | undefined;
  const hadEvents = (original.hooks && typeof original.hooks === "object" ? original.hooks : {}) as Record<string, unknown>;
  if (!hooks || typeof hooks !== "object") return;
  let changed = false;
  for (const [event, groups] of Object.entries(hooks)) {
    if (!Array.isArray(groups)) continue;
    let touched = false;
    const kept: unknown[] = [];
    for (const g of groups as { hooks?: { command?: string }[] }[]) {
      if (g && Array.isArray(g.hooks)) {
        const rest = g.hooks.filter((x) => !isOurs(x?.command));
        if (rest.length !== g.hooks.length) {
          touched = true;
          if (rest.length > 0) kept.push({ ...g, hooks: rest });
          continue;
        }
      }
      kept.push(g);
    }
    if (!touched) continue;
    changed = true;
    if (kept.length === 0 && !(event in hadEvents)) delete hooks[event];
    else hooks[event] = kept;
  }
  if (changed && Object.keys(hooks).length === 0 && !("hooks" in original)) delete doc.hooks;
}

export function readFileList(sidecar: string): string[] {
  try {
    const raw = JSON.parse(fs.readFileSync(sidecar, "utf8")) as { files?: unknown };
    return Array.isArray(raw.files) ? raw.files.map(String) : [];
  } catch {
    return [];
  }
}

export function fileListText(sidecar: string, current: string): string {
  return `${JSON.stringify({ files: [...new Set([...readFileList(sidecar), current])].sort() }, null, 2)}\n`;
}

export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

export function nodeCommand(script: string): string {
  return `node ${shellQuote(script)}`;
}

export function withShim(template: string, shim: string): string {
  return template.replace("__SHIM__", () => JSON.stringify(shim));
}

export const FIT_LINES = `function fitLines(text, cap, measure) {
  const size = measure || ((s) => s.length);
  if (size(text) <= cap) return text;
  const lines = text.split("\\n");
  if (lines.length < 3) return text.slice(0, cap);
  const first = lines[0];
  const rest = lines.slice(1);
  const tail = rest[rest.length - 1].startsWith("weeding due") ? [rest.pop()] : [];
  const pinned = rest.filter((l) => l.includes("closed as ended unclosed"));
  const body = rest.filter((l) => !l.includes("closed as ended unclosed"));
  let used = [first, ...pinned, ...tail].reduce((n, l) => n + size(l) + 1, 120);
  const kept = [];
  for (const line of body) {
    used += size(line) + 1;
    if (used > cap) break;
    kept.push(line);
  }
  const note = "[superbrain: " + (body.length - kept.length) + " digest lines trimmed to fit " + cap + " characters]";
  return [first, ...pinned, ...kept, note, ...tail].join("\\n");
}
`;

export function guardedBody(body: string): string {
  return `\ntry {${body}} catch (e) {\n  process.stderr.write("superbrain: the hook failed (" + String(e && e.message).split("\\n")[0] + ").\\n");\n}\n`;
}

export function removeRecorded(ctx: AdapterContext, harness?: string, opts: { keep?: string[] } = {}): string[] {
  const manifest = readManifest(ctx.paths);
  const keep = new Set(opts.keep ?? []);
  const mine = manifest.entries.filter((e) => harness === undefined || e.harness === harness);
  const sharedWithOthers = (e: ManifestEntry) =>
    manifest.entries.some((o) => !mine.includes(o) && o.kind === e.kind && o.path === e.path);
  const removed: string[] = [];
  const held = new Set<ManifestEntry>();
  const files = mine.filter((x) => x.kind !== "dir");
  for (const e of [...files.filter((x) => !isBackup(ctx, x.path)), ...files.filter((x) => isBackup(ctx, x.path))]) {
    if (keep.has(e.path)) {
      held.add(e);
      continue;
    }
    if (!fs.existsSync(e.path) || sharedWithOthers(e)) continue;
    if (e.kind === "file") {
      if (!ctx.dryRun) fs.rmSync(e.path);
      removed.push(e.path);
      continue;
    }
    if (!ctx.dryRun) {
      try {
        giveBack(ctx, e.path, (text) => {
          const left = removeBlock(text);
          return { text: left, empty: left.trim() === "" };
        }, e.createdFile);
      } catch (err) {
        ctx.err(`superbrain: ${(err as Error).message}; ${e.path} was left as it is.\n`);
        const k = keptPaths(ctx, e.path);
        keep.add(k.record).add(k.original);
        held.add(e);
        continue;
      }
    }
    removed.push(e.path);
  }
  const dirs = mine.filter((x) => x.kind === "dir").sort((a, b) => b.path.length - a.path.length);
  for (const d of dirs) {
    if ([...held].some((h) => h.path.startsWith(d.path + path.sep))) {
      held.add(d);
      continue;
    }
    if (!fs.existsSync(d.path)) continue;
    if (!ctx.dryRun) {
      try {
        fs.rmdirSync(d.path);
      } catch {
        continue;
      }
    }
    removed.push(d.path);
  }
  if (!ctx.dryRun) writeManifest(ctx.paths, { version: 1, entries: manifest.entries.filter((e) => !mine.includes(e) || held.has(e)) });
  return [...new Set(removed)];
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

const PLAIN_PATH = /^[A-Za-z0-9_./~-]*$/;

const shellWord = (value: string): string => (PLAIN_PATH.test(value) ? value : shellQuote(value));

export function fillPlaceholders(text: string, ctx: AdapterContext, values: PlaceholderValues = {}): string {
  const fill = (input: string, token: string, value: string) => input.replaceAll(token, () => value);
  let out = text;
  if (values.howToCallLibrarian !== undefined) out = fill(out, "{{HOW_TO_CALL_LIBRARIAN}}", values.howToCallLibrarian);
  const paths: [string, string][] = [["{{STORE_PATH}}", ctx.paths.store]];
  if (values.charterPath !== undefined) paths.push(["{{CHARTER_PATH}}", values.charterPath]);
  out = out.replace(/`[^`\n]+`/g, (span) => {
    const inner = span.slice(1, -1);
    const command = /\s/.test(inner.trim());
    let filled = fill(inner, "{{SUPERBRAIN_BIN}}", shellWord(ctx.paths.shim));
    for (const [token, value] of paths) filled = fill(filled, token, command ? shellWord(value) : value);
    return `\`${filled}\``;
  });
  out = fill(out, "{{SUPERBRAIN_BIN}}", shellWord(ctx.paths.shim));
  for (const [token, value] of paths) out = fill(out, token, value);
  const left = /\{\{[A-Z_]+\}\}/.exec(out);
  if (left) throw new Error(`placeholder ${left[0]} has no value; pass it to fillPlaceholders`);
  return out;
}

export function neutralCharterPath(ctx: Pick<AdapterContext, "paths">): string {
  return path.join(ctx.paths.home, "librarian", "charter.md");
}

function neutralCharterFile(ctx: AdapterContext): PlannedFile {
  const charterPath = neutralCharterPath(ctx);
  return { path: charterPath, content: fillPlaceholders(readCharter(ctx.env), ctx, { charterPath, howToCallLibrarian: howToCallWithoutSubagents(charterPath) }) };
}

function usesSharedFolder(ctx: AdapterContext, targetRoot: string): boolean {
  const base = ctx.scope === "user" ? ctx.userHome : ctx.projectDir;
  return path.resolve(targetRoot) === path.resolve(base, SHARED_SKILLS);
}

function skillFilesFor(ctx: AdapterContext, targetRoot: string, values: PlaceholderValues, only?: string): PlannedFile[] {
  const shared = usesSharedFolder(ctx, targetRoot);
  const filled = shared ? { ...values, charterPath: neutralCharterPath(ctx) } : values;
  const files: PlannedFile[] = shared ? [neutralCharterFile(ctx)] : [];
  for (const skill of readSkills(ctx.env).filter((x) => only === undefined || x.name === only)) {
    for (const f of skill.files) files.push({ path: path.join(targetRoot, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, filled) });
  }
  return files;
}

export function skillFiles(ctx: AdapterContext, targetRoot: string, values: PlaceholderValues = {}): PlannedFile[] {
  return skillFilesFor(ctx, targetRoot, values);
}

export function installSkillFolder(ctx: AdapterContext, harness: string, skillName: string, targetRoot: string, values: PlaceholderValues = {}): string[] {
  if (!readSkills(ctx.env).some((s) => s.name === skillName)) throw new Error(`no skill named ${skillName} in the packaged content`);
  const written: string[] = [];
  for (const f of skillFilesFor(ctx, targetRoot, values, skillName)) {
    writeManagedFile(ctx, harness, f.path, f.content);
    if (f.path.startsWith(path.join(targetRoot, skillName) + path.sep)) written.push(f.path);
  }
  return written;
}
