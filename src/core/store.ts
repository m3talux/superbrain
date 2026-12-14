import fs from "node:fs";
import path from "node:path";

export const KIND_FOLDERS = [
  "daily",
  "sessions",
  "decisions",
  "lessons",
  "projects",
  "people",
  "todos",
  "research",
  "weekly",
  "monthly",
] as const;

export type KindFolder = (typeof KIND_FOLDERS)[number];

export const FOLDER_KIND: Record<KindFolder, string> = {
  daily: "daily",
  sessions: "session",
  decisions: "decision",
  lessons: "lesson",
  projects: "project",
  people: "person",
  todos: "todo",
  research: "research",
  weekly: "weekly",
  monthly: "monthly",
};

export interface NoteFile {
  rel: string;
  abs: string;
}

export function isKindFolder(name: string): name is KindFolder {
  return (KIND_FOLDERS as readonly string[]).includes(name);
}

export function listNotes(store: string): NoteFile[] {
  const out: NoteFile[] = [];
  for (const folder of KIND_FOLDERS) {
    const dir = path.join(store, folder);
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (!e.isFile() || !e.name.endsWith(".md") || e.name === "README.md" || e.name.startsWith(".")) continue;
      out.push({ rel: `${folder}/${e.name}`, abs: path.join(dir, e.name) });
    }
  }
  return out;
}
