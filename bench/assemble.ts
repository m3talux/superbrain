import fs from "node:fs";
import path from "node:path";
import { MAX_NAME } from "../src/core/schema.js";
import { parseRegister } from "../src/core/topics.js";
import type { RunContext } from "./context.js";
import type { IngestOutput } from "./ingest.js";

export interface AssembleSession {
  id: string;
  date: { iso: string; time: string };
  out: IngestOutput;
}

export interface Assembled {
  catalogue: string;
  notes: number;
  collisions: { renamed: number; dropped: number };
  lintErrors: number;
}

const DAY_NOTES = ["daily", "weekly", "monthly"];

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function rename(text: string, from: string, to: string): string {
  return text.replace(new RegExp(`${escape(from)}(?![a-z0-9-])`, "g"), () => to);
}

export function assembleStore(rc: RunContext, laneIndex: number, sessions: AssembleSession[]): Assembled {
  const lane = rc.tool.lane(laneIndex);
  rc.tool.reset(lane);
  const init = rc.tool.run(lane, ["init"]);
  if (init.status !== 0) throw new Error(`superbrain init failed: ${init.stderr.trim()}`);

  const ordered = sessions
    .map((s, i) => ({ s, i }))
    .sort((a, b) => `${a.s.date.iso} ${a.s.date.time}`.localeCompare(`${b.s.date.iso} ${b.s.date.time}`) || a.i - b.i)
    .map((x) => x.s);

  const collisions = { renamed: 0, dropped: 0 };
  const registers = new Map<string, Set<string>>();
  let written = 0;

  for (const s of ordered) {
    const names = new Map<string, string>();
    const kept: { path: string; content: string }[] = [];
    for (const n of s.out.notes) {
      const [folder, file] = n.path.split("/");
      let base = file.replace(/\.md$/, "");
      let target = n.path;
      if (fs.existsSync(path.join(lane.store, target))) {
        if (DAY_NOTES.includes(folder)) {
          collisions.dropped++;
          continue;
        }
        for (let k = 2; fs.existsSync(path.join(lane.store, target)) || kept.some((x) => x.path === target); k++) {
          const suffix = `-${k}`;
          base = `${file.replace(/\.md$/, "").slice(0, MAX_NAME - suffix.length)}${suffix}`;
          target = `${folder}/${base}.md`;
        }
        collisions.renamed++;
        names.set(`${folder}/${file.replace(/\.md$/, "")}`, `${folder}/${base}`);
      }
      kept.push({ path: target, content: n.content.replace(/^(---\r?\n)id: [^\n]*\n/, "$1") });
    }
    for (const k of kept) {
      let text = k.content;
      for (const [from, to] of names) text = rename(text, from, to);
      fs.writeFileSync(path.join(lane.store, k.path), text, { flag: "wx" });
      written++;
    }
    for (const [area, blocks] of Object.entries(s.out.registers)) {
      const file = path.join(lane.store, ".machine", "topics", `${area}.md`);
      const seen = registers.get(area) ?? new Set(fs.existsSync(file) ? parseRegister(fs.readFileSync(file, "utf8")).map((e) => e.slug) : []);
      registers.set(area, seen);
      for (const block of blocks.flatMap((b) => b.split(/^(?=## )/m)).filter((b) => b.startsWith("## "))) {
        const slug = /^##\s+(\S+)/.exec(block)![1];
        if (seen.has(slug)) continue;
        seen.add(slug);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.appendFileSync(file, `\n${block.trim()}\n`);
      }
    }
  }

  const fin = rc.tool.run(lane, ["finalise"]);
  const lintErrors = Number(/(\d+) errors?, \d+ warnings?/.exec(fin.stdout)?.[1] ?? 0);
  return { catalogue: fs.readFileSync(path.join(lane.store, ".machine", "index.md"), "utf8"), notes: written, collisions, lintErrors };
}
