import fs from "node:fs";
import path from "node:path";
import { isKindFolder, listNotes } from "../src/core/store.js";
import type { Message, TextBlock } from "./api.js";
import type { Tokens } from "./budget.js";
import type { RunContext } from "./context.js";
import { parseDate, type Turn } from "./dataset.js";
import type { Lane } from "./tool.js";
import { WRAPPERS, render } from "./wrappers.js";

export interface SessionInput {
  id: string;
  dateRaw: string;
  turns: Turn[];
}

export interface FileOut {
  path: string;
  content: string;
}

export interface Dropped {
  path: string;
  message: string;
}

export interface IngestOutput {
  notes: FileOut[];
  registers: Record<string, string[]>;
  refusedFirst: number;
  dropped: Dropped[];
  unparsable: boolean;
  lintErrors: number;
  usd: number;
  requests: number;
  tokens: Tokens;
}

export function transcript(turns: Turn[]): string {
  return turns.map((t) => `${t.role}: ${t.content.trim()}`).join("\n\n");
}

function readFiles(text: string): FileOut[] | null {
  const candidates = [text.trim(), /```(?:json)?\s*([\s\S]*?)```/.exec(text)?.[1] ?? "", text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)];
  for (const c of candidates) {
    try {
      const parsed = JSON.parse(c) as { files?: unknown };
      if (Array.isArray(parsed.files) && parsed.files.every((f) => f && typeof f.path === "string" && typeof f.content === "string")) return parsed.files as FileOut[];
    } catch {
      continue;
    }
  }
  return null;
}

interface Applied {
  refused: Dropped[];
}

class Writer {
  registers: Record<string, string[]> = {};
  dropped: Dropped[] = [];
  refusedFirst = 0;

  constructor(
    private rc: RunContext,
    private lane: Lane,
  ) {}

  apply(files: FileOut[]): Applied {
    const refused: Dropped[] = [];
    for (const f of files) {
      const rel = f.path;
      const parts = rel.split("/");
      if (rel.startsWith(".machine/")) {
        const reg = /^\.machine\/topics\/([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/.exec(rel);
        if (reg) {
          const file = path.join(this.lane.store, rel);
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.appendFileSync(file, `\n${f.content.trim()}\n`);
          (this.registers[reg[1]] ??= []).push(`${f.content.trim()}\n`);
        } else if (!/^\.machine\/meta\/[^/]+$/.test(rel)) {
          this.dropped.push({ path: rel, message: "only topic registers and log lines are written under .machine/" });
        }
        continue;
      }
      const name = parts[parts.length - 1];
      if (rel.includes("\\") || path.isAbsolute(rel) || parts.length !== 2 || !isKindFolder(parts[0]) || !name.endsWith(".md") || name === "README.md" || name.startsWith(".")) {
        this.dropped.push({ path: rel, message: "a note goes directly in one of the store's kind folders" });
        continue;
      }
      const abs = path.join(this.lane.store, rel);
      const gate = this.rc.tool.run(this.lane, ["gate", "--file", abs], f.content);
      if (gate.status === 2) {
        refused.push({ path: rel, message: gate.stderr.trim() });
        continue;
      }
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, f.content, { flag: "wx" });
    }
    return { refused };
  }
}

export async function ingestSession(rc: RunContext, laneIndex: number, session: SessionInput): Promise<IngestOutput> {
  const lane = rc.tool.lane(laneIndex);
  rc.tool.reset(lane);
  const init = rc.tool.run(lane, ["init"]);
  if (init.status !== 0) throw new Error(`superbrain init failed: ${init.stderr.trim()}`);

  const ins = rc.instructions(laneIndex);
  const blocks = [ins.charter, ins.closeSkill, ...rc.settings.ingestReadmes.map((f) => ins.readme(f))];
  const system: TextBlock[] = blocks.map((text, i) => ({ type: "text", text, ...(i === blocks.length - 1 ? { cache_control: { type: "ephemeral" as const } } : {}) }));
  const messages: Message[] = [
    { role: "user", content: render(WRAPPERS.ingest, { sessionId: session.id, dateRaw: session.dateRaw, isoDate: parseDate(session.dateRaw).iso, transcript: transcript(session.turns) }) },
  ];

  const tokens: Tokens = { requests: 0, inputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 0 };
  let usd = 0;
  const call = async (): Promise<string> => {
    const r = await rc.api.claude("ingest", { model: rc.settings.model, max_tokens: rc.settings.ingestMaxTokens, system, messages });
    usd += r.usd;
    tokens.requests! += 1;
    tokens.inputTokens! += r.usage.input_tokens;
    tokens.cacheWriteTokens! += r.usage.cache_creation_input_tokens ?? 0;
    tokens.cacheReadTokens! += r.usage.cache_read_input_tokens ?? 0;
    tokens.outputTokens! += r.usage.output_tokens;
    return r.text;
  };

  const writer = new Writer(rc, lane);
  let unparsable = false;
  const first = await call();
  const files = readFiles(first);
  if (!files) {
    unparsable = true;
  } else {
    const { refused } = writer.apply(files);
    writer.refusedFirst = refused.length;
    if (refused.length > 0) {
      messages.push({ role: "assistant", content: first }, { role: "user", content: render(WRAPPERS.ingestRefused, { refusals: refused.map((r) => r.message).join("\n\n") }) });
      const again = readFiles(await call());
      const second = again ? writer.apply(again.filter((f) => refused.some((r) => r.path === f.path))).refused : refused;
      const settled = new Set((again ?? []).map((f) => f.path));
      for (const r of refused) if (!settled.has(r.path) || second.some((s) => s.path === r.path)) writer.dropped.push(second.find((s) => s.path === r.path) ?? r);
    }
  }

  const fin = rc.tool.run(lane, ["finalise"]);
  const lintErrors = Number(/(\d+) errors?, \d+ warnings?/.exec(fin.stdout)?.[1] ?? 0);
  const notes = listNotes(lane.store).map((n) => ({ path: n.rel, content: fs.readFileSync(n.abs, "utf8") }));
  return { notes, registers: writer.registers, refusedFirst: writer.refusedFirst, dropped: writer.dropped, unparsable, lintErrors, usd, requests: tokens.requests!, tokens };
}
