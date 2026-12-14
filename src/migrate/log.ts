import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../core/atomic.js";
import type { Paths } from "../core/paths.js";

export interface LogRow {
  source: string;
  label: string;
  src: string;
  dest: string;
}

const ROW = /^- `(.+?)` -> (?:`(.+)`|(skipped.*))$/;

export function metaDir(p: Paths): string {
  return path.join(p.machine, "meta");
}

export function readLogs(p: Paths): { rows: LogRow[] } {
  const rows: LogRow[] = [];
  let names: string[] = [];
  try {
    names = fs.readdirSync(metaDir(p)).filter((n) => /^migration-.*\.md$/.test(n));
  } catch {
    return { rows };
  }
  for (const n of names) {
    let source = "";
    let label = "";
    for (const line of fs.readFileSync(path.join(metaDir(p), n), "utf8").split("\n")) {
      if (line.startsWith("source: ")) source = line.slice(8);
      else if (line.startsWith("label: ")) label = line.slice(7);
      else {
        const m = ROW.exec(line);
        if (m) rows.push({ source, label, src: m[1], dest: m[2] ?? m[3] });
      }
    }
  }
  return { rows };
}

export function writeLog(p: Paths, today: string, text: string): string {
  let name = `migration-${today}.md`;
  for (let n = 2; fs.existsSync(path.join(metaDir(p), name)); n++) name = `migration-${today}-${n}.md`;
  atomicWrite(path.join(metaDir(p), name), text);
  return `.machine/meta/${name}`;
}
