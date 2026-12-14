import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Paths } from "../core/paths.js";

export interface SourceFile {
  rel: string;
  abs: string;
  trash: boolean;
  text: string | null;
  hash: string | null;
}

export interface Source {
  root: string;
  display: string;
  legacy: boolean;
  files: SourceFile[];
  ignored: number;
}

export type SourceResult = { ok: true; source: Source } | { ok: false; error: string };

const LEGACY_FOLDERS = ["projects", "people", "decisions", "lessons", "capture", "daily", "sessions", "meta"];

function expand(p: string, userHome: string): string {
  if (p === "~") return userHome;
  if (p.startsWith("~/")) return path.join(userHome, p.slice(2));
  return p;
}

function isDir(p: string): boolean {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function readTrimmed(file: string): string {
  try {
    return fs.readFileSync(file, "utf8").trim();
  } catch {
    return "";
  }
}

export function defaultSource(paths: Paths): string | null {
  const raw = readTrimmed(path.join(paths.home, "vault-path"));
  if (raw !== "") {
    const chosen = path.resolve(paths.home, expand(raw, paths.userHome));
    if (isDir(chosen)) return chosen;
  }
  const vault = path.join(paths.home, "vault");
  return isDir(vault) ? vault : null;
}

function inside(child: string, parent: string): boolean {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function real(p: string): string {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

export function hashOf(bytes: Buffer): string {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function walk(root: string, dir: string, out: SourceFile[], counters: { ignored: number }): void {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const abs = path.join(dir, e.name);
    const rel = path.relative(root, abs).split(path.sep).join("/");
    if (e.isDirectory()) {
      if (e.name.startsWith(".") && e.name !== ".trash") continue;
      walk(root, abs, out, counters);
    } else if (e.isFile() && e.name.endsWith(".md")) {
      let text: string | null = null;
      let hash: string | null = null;
      try {
        const bytes = fs.readFileSync(abs);
        text = bytes.toString("utf8");
        hash = hashOf(bytes);
      } catch {
        text = null;
      }
      out.push({ rel, abs, trash: rel.startsWith(".trash/"), text, hash });
    } else {
      counters.ignored++;
    }
  }
}

export function openSource(from: string, storeDir: string): SourceResult {
  if (!isDir(from)) return { ok: false, error: `superbrain migrate: ${from} is not a folder.\n` };
  const root = real(from);
  const store = real(storeDir);
  if (inside(root, store)) return { ok: false, error: `superbrain migrate: ${from} is the store or inside it; the store cannot be its own source.\n` };
  if (inside(store, root)) return { ok: false, error: `superbrain migrate: ${from} contains the store at ${storeDir}; choose the folder of notes itself.\n` };
  const files: SourceFile[] = [];
  const counters = { ignored: 0 };
  walk(root, root, files, counters);
  const layout = LEGACY_FOLDERS.filter((f) => isDir(path.join(root, f))).length;
  const legacy = fs.existsSync(path.join(root, ".superbrain")) || layout >= 3;
  return { ok: true, source: { root, display: path.resolve(from), legacy, files, ignored: counters.ignored } };
}
