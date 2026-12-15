import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../core/atomic.js";
import { buildCatalogue } from "../core/catalogue.js";
import { readStdinIfPiped, sessionIdFromJson, str, todayUtc } from "../session/args.js";
import { buildDigest } from "../session/digest.js";
import { findWeeding, WEEDING_DUE_LINE, writeWeeding } from "../session/weeding.js";
import { closeProblems, closeStaleSessions, findSession, listSessions, openSession, relabelSession, type SessionNote } from "../session/notes.js";
import { requireStore } from "./shared.js";
import type { Command, CommandContext } from "./types.js";

const USAGE = "superbrain session open [--id <id>] [--label <text>] | label <text> [--id <id>] | close-check [--id <id>]";

async function resolveId(ctx: CommandContext, generate: boolean): Promise<string | undefined> {
  const given = str(ctx.values.id);
  if (given) return given;
  const fromStdin = sessionIdFromJson(await readStdinIfPiped(ctx));
  if (fromStdin) return fromStdin;
  return generate ? randomUUID() : undefined;
}

function refreshCatalogue(ctx: CommandContext): void {
  const text = buildCatalogue(ctx.paths.store);
  const current = fs.existsSync(ctx.paths.catalogue) ? fs.readFileSync(ctx.paths.catalogue, "utf8") : null;
  if (current !== text) atomicWrite(ctx.paths.catalogue, text);
}

const where = (s: SessionNote, ctx: CommandContext) => path.join(ctx.paths.store, s.rel);

async function open(ctx: CommandContext): Promise<number> {
  const id = (await resolveId(ctx, true))!;
  const isNew = !findSession(ctx.paths, id);
  const note = openSession(ctx.paths, id, str(ctx.values.label), todayUtc());
  ctx.out(`session ${id} ${where(note, ctx)}\n`);
  const closed = isNew ? closeStaleSessions(ctx.paths, id, todayUtc()) : 0;
  refreshCatalogue(ctx);
  if (closed > 0) ctx.out(`${closed} earlier ${closed === 1 ? "session was" : "sessions were"} closed as ended unclosed\n`);
  ctx.out(`${buildDigest(ctx.paths, { days: 7 })}\n`);
  const weeding = findWeeding(ctx.paths, todayUtc());
  if (weeding.due) {
    writeWeeding(ctx.paths, weeding);
    ctx.out(`${WEEDING_DUE_LINE}\n`);
  }
  return 0;
}

async function label(ctx: CommandContext): Promise<number> {
  const text = ctx.positionals.slice(1).join(" ");
  const id = await resolveId(ctx, false);
  if (!id) throw new Error("no session id: pass --id <id>");
  const note = relabelSession(ctx.paths, id, text, todayUtc());
  refreshCatalogue(ctx);
  ctx.out(`session ${id} ${where(note, ctx)}\n`);
  return 0;
}

async function closeCheck(ctx: CommandContext): Promise<number> {
  const id = await resolveId(ctx, false);
  if (!id) throw new Error("no session id: pass --id <id>");
  const note = findSession(ctx.paths, id);
  if (!note) throw new Error(`no session note for "${id}"`);
  const problems = closeProblems(ctx.paths, note);
  if (problems.length > 0) {
    ctx.err(`${problems.map((m) => `session close-check: ${m}`).join("\n")}\n`);
    return 1;
  }
  ctx.out(`session ${id} is closed: ${note.rel}\n`);
  return 0;
}

export const session: Command = {
  name: "session",
  summary: "open a session or check it can close",
  usage: USAGE,
  options: { id: { type: "string" }, label: { type: "string" } },
  lenient: true,
  async run(ctx) {
    const sub = ctx.positionals[0];
    const handler = new Map([["open", open], ["label", label], ["close-check", closeCheck]]).get(sub);
    if (!handler) {
      ctx.err(`superbrain session: expected open, label or close-check.\n${USAGE}\n`);
      return 1;
    }
    const err = requireStore(ctx);
    if (err) return err;
    try {
      return await handler(ctx);
    } catch (e) {
      ctx.err(`superbrain session ${sub}: ${(e as Error).message}\n`);
      return 1;
    }
  },
};
