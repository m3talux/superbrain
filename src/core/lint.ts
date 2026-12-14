import fs from "node:fs";
import path from "node:path";
import { parseNote } from "./frontmatter.js";
import type { Paths } from "./paths.js";
import { readStoreConfig } from "./paths.js";
import { validateNote, type Issue } from "./schema.js";
import { loadRegisters, parseRegister, registerFile, validateRegister } from "./topics.js";
import { isKindFolder, listNotes, type NoteFile } from "./store.js";

export interface LintEntry {
  rel: string;
  issues: Issue[];
}

export interface LintReport {
  entries: LintEntry[];
  errors: number;
  warnings: number;
  notes: number;
}

function walk(dir: string, out: string[]): void {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walk(abs, out);
    else if (e.isFile() && e.name.endsWith(".md") && e.name !== "README.md") out.push(abs);
  }
}

export function resolveTargets(p: Paths, args: string[], cwd: string): { files: NoteFile[]; problems: LintEntry[] } {
  if (args.length === 0) return { files: listNotes(p.store), problems: [] };
  const files: NoteFile[] = [];
  const problems: LintEntry[] = [];
  for (const arg of args) {
    const abs = path.resolve(cwd, arg);
    const rel = path.relative(p.store, abs).split(path.sep).join("/");
    if (rel === ".machine" || rel.startsWith(".machine/")) continue;
    if (rel.startsWith("..") || path.isAbsolute(rel)) {
      problems.push({ rel: arg, issues: [{ level: "error", message: "path is outside the store" }] });
      continue;
    }
    let stat: fs.Stats;
    try {
      stat = fs.statSync(abs);
    } catch {
      problems.push({ rel: arg, issues: [{ level: "error", message: "path does not exist" }] });
      continue;
    }
    if (stat.isDirectory()) {
      const found: string[] = [];
      walk(abs, found);
      for (const f of found) {
        const r = path.relative(p.store, f).split(path.sep).join("/");
        if (isKindFolder(r.split("/")[0])) files.push({ rel: r, abs: f });
      }
    } else {
      files.push({ rel, abs });
    }
  }
  return { files, problems };
}

export function lintFiles(p: Paths, files: NoteFile[], opts: { checkDuplicates: boolean }): LintReport {
  const areas = readStoreConfig(p)?.areas;
  const registers = areas ? loadRegisters(p, areas) : undefined;
  const entries: LintEntry[] = [];
  const seen = new Map<string, string>();
  for (const f of files) {
    const text = fs.readFileSync(f.abs, "utf8");
    const issues = validateNote({ rel: f.rel, text, areas, registers, requireId: false });
    const id = parseNote(text).data.id;
    if (opts.checkDuplicates && id !== undefined) {
      const key = String(id);
      const first = seen.get(key);
      if (first) issues.push({ level: "error", message: `duplicate id ${key}, also used by ${first}` });
      else seen.set(key, f.rel);
    }
    entries.push({ rel: f.rel, issues });
  }
  return summarise(entries, files.length);
}

export function summarise(entries: LintEntry[], notes: number): LintReport {
  let errors = 0;
  let warnings = 0;
  for (const e of entries) {
    for (const i of e.issues) {
      if (i.level === "error") errors++;
      else warnings++;
    }
  }
  return { entries, errors, warnings, notes };
}

export function formatReport(r: LintReport): string {
  const lines: string[] = [];
  for (const e of r.entries) for (const i of e.issues) lines.push(`${e.rel}: ${i.level}: ${i.message}`);
  lines.push(`${r.errors} errors, ${r.warnings} warnings in ${r.notes} notes`);
  return `${lines.join("\n")}\n`;
}

export function lintRegisters(p: Paths): LintEntry[] {
  const entries: LintEntry[] = [];
  for (const area of readStoreConfig(p)?.areas ?? []) {
    let text: string;
    try {
      text = fs.readFileSync(registerFile(p, area), "utf8");
    } catch {
      continue;
    }
    const issues: Issue[] = validateRegister(parseRegister(text)).map((message) => ({ level: "error", message }));
    if (issues.length > 0) entries.push({ rel: `.machine/topics/${area}.md`, issues });
  }
  return entries;
}

export function lintStore(p: Paths): LintReport {
  const notes = lintFiles(p, listNotes(p.store), { checkDuplicates: true });
  return summarise([...lintRegisters(p), ...notes.entries], notes.notes);
}
