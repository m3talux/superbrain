import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "./atomic.js";
import { parseNote, setField } from "./frontmatter.js";
import { withLock } from "./lock.js";
import type { Paths } from "./paths.js";
import { listNotes } from "./store.js";

const markFile = (p: Paths) => path.join(p.machine, "meta", "last-id");
const lockDir = (p: Paths) => path.join(p.machine, "locks", "ids");

function idNumber(value: unknown): number {
  const m = /^m-(\d+)$/.exec(String(value ?? ""));
  return m ? Number(m[1]) : 0;
}

function highWater(p: Paths): number {
  let max = 0;
  try {
    max = Number(fs.readFileSync(markFile(p), "utf8").trim()) || 0;
  } catch {
    max = 0;
  }
  for (const n of listNotes(p.store)) {
    max = Math.max(max, idNumber(parseNote(fs.readFileSync(n.abs, "utf8")).data.id));
  }
  return max;
}

export function mintIds(p: Paths, count: number): string[] {
  return withLock(lockDir(p), () => {
    const start = highWater(p);
    atomicWrite(markFile(p), `${start + count}\n`);
    return Array.from({ length: count }, (_, i) => `m-${start + i + 1}`);
  });
}

export interface AssignedId {
  rel: string;
  id: string;
}

export function assignMissingIds(p: Paths): AssignedId[] {
  return withLock(lockDir(p), () => {
    let next = highWater(p);
    const assigned: AssignedId[] = [];
    for (const n of listNotes(p.store)) {
      const text = fs.readFileSync(n.abs, "utf8");
      const note = parseNote(text);
      if (!note.hasFrontMatter || note.error || note.data.id !== undefined) continue;
      next += 1;
      const id = `m-${next}`;
      atomicWrite(n.abs, setField(text, "id", id, { first: true }));
      assigned.push({ rel: n.rel, id });
    }
    if (assigned.length > 0) atomicWrite(markFile(p), `${next}\n`);
    return assigned;
  });
}
