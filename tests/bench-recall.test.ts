import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assembleStore } from "../bench/assemble.js";
import { createContext, DEFAULTS, type RunContext } from "../bench/context.js";
import { recallLoop } from "../bench/recall.js";
import { WRAPPERS } from "../bench/wrappers.js";
import { claudeReply, fakeApis, openaiReply, type FakeApis, type Handler, type Reply } from "./bench-fake-server.js";

const ROOT = path.join(__dirname, "..");

const register = "## pets\ntopic_type: general\ndescription: pets and animals\nborders: none\naliases: none\nstatus: live\ndecided: 2023-05-20\nreason: needed\n";
const sessionNote = `---\nid: m-9\nsummary: Adopted a beagle puppy named Biscuit\ncues: [new dog, slipper chewing]\nkind: session\narea: personal\ntopics: [pets]\ntopic_reason: fits\nstatus: active\ncreated: 2023-05-20\nupdated: 2023-05-20\nsession: s1\noutcome: met\n---\n# Adopting a puppy\n\n## TLDR\nThe user adopted a beagle puppy named Biscuit.\n`;

const toolUse = (id: string, name: string, input: Record<string, unknown>): Reply => ({
  json: { content: [{ type: "tool_use", id, name, input }], stop_reason: "tool_use", usage: { input_tokens: 500, output_tokens: 20 } },
});

let tmp: string;
let fake: FakeApis | undefined;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sb-bench-"));
});
afterEach(async () => {
  await fake?.close();
  fake = undefined;
  fs.rmSync(tmp, { recursive: true, force: true });
});

async function setup(handler: Handler, settings = {}): Promise<{ rc: RunContext; fake: FakeApis; assembled: ReturnType<typeof assembleStore> }> {
  fake = await fakeApis(handler, () => openaiReply("yes"));
  const rc = createContext({
    root: ROOT,
    cacheDir: tmp,
    env: { PATH: process.env.PATH, ANTHROPIC_API_KEY: "test-anthropic-key" },
    settings: { ...DEFAULTS, ...settings },
    maxUsd: null,
    anthropicUrl: fake.url,
    openaiUrl: fake.url,
    backoffMs: 1,
  });
  const assembled = assembleStore(rc, 0, [
    { id: "s1", date: { iso: "2023-05-20", time: "02:21" }, out: { notes: [{ path: "sessions/adopting-a-puppy.md", content: sessionNote }], registers: { personal: [register] }, refusedFirst: 0, dropped: [], unparsable: false, lintErrors: 0, usd: 0, requests: 0, tokens: {} } },
  ]);
  return { rc, fake, assembled };
}

describe("recall loop", () => {
  it("gives the model the charter, the recall skill, the catalogue and two tools, then serves its reads and its recall command", async () => {
    const lines = "m-1 sessions/adopting-a-puppy.md Adopting a puppy | the user named the puppy Biscuit";
    const { rc, fake, assembled } = await setup((_r, n) =>
      n === 0 ? toolUse("t1", "read_note", { path: "sessions/adopting-a-puppy.md" }) : n === 1 ? toolUse("t2", "run_recall", { wording: "what is the puppy called" }) : claudeReply(lines),
    );
    const out = await recallLoop(rc, 0, "What did I name my puppy?", assembled);
    expect(out.lines).toBe(lines);
    expect(out.nothingHeld).toBe(false);
    expect(out.turns).toBe(3);

    const first = fake.anthropic[0].body;
    const ins = rc.instructions(0);
    expect(first.system.map((b: { text: string }) => b.text)).toEqual([ins.charter, ins.recallSkill]);
    expect(first.system[1].cache_control).toEqual({ type: "ephemeral" });
    expect(first.tools).toEqual(WRAPPERS.tools);
    const user = first.messages[0].content as { type: string; text: string; cache_control?: unknown }[];
    expect(user[0].text).toContain("Question: What did I name my puppy?");
    expect(user[0].text).toContain(assembled.catalogue.trimEnd());
    expect(user[0].cache_control).toEqual({ type: "ephemeral" });

    const afterRead = fake.anthropic[1].body.messages;
    expect(afterRead[2].content[0]).toMatchObject({ type: "tool_result", tool_use_id: "t1" });
    expect(afterRead[2].content[0].content).toBe(sessionNote.replace(/^id: m-9\n/m, "id: m-1\n"));

    const afterRecall = fake.anthropic[2].body.messages;
    const recalled = afterRecall[4].content[0].content as string;
    expect(recalled).toContain("sessions/adopting-a-puppy.md");
    expect(recalled).toContain("a keyword pass over titles, cues and summaries");
  });

  it("passes an area to the real recall command and a wording that begins with a dash", async () => {
    const { rc, fake, assembled } = await setup((_r, n) => (n === 0 ? toolUse("t1", "run_recall", { wording: "-puppy Biscuit", area: "personal" }) : claudeReply("nothing held\nsearched personal")));
    const out = await recallLoop(rc, 0, "Q?", assembled);
    expect(out.nothingHeld).toBe(true);
    const result = fake.anthropic[1].body.messages[2].content[0];
    expect(result.is_error).toBeUndefined();
    expect(result.content).toContain("sessions/adopting-a-puppy.md");
  });

  it("keeps both tools inside the store", async () => {
    const outside = path.join(tmp, "secret.txt");
    fs.writeFileSync(outside, "outside");
    const { rc, fake, assembled } = await setup((_r, n) =>
      n === 0
        ? { json: { content: [
            { type: "tool_use", id: "a", name: "read_note", input: { path: "../../../../secret.txt" } },
            { type: "tool_use", id: "b", name: "read_note", input: { path: outside } },
            { type: "tool_use", id: "c", name: "read_note", input: { path: "sessions/missing.md" } },
            { type: "tool_use", id: "d", name: "shell", input: { command: "ls" } },
          ], stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } } }
        : claudeReply("nothing held"),
    );
    await recallLoop(rc, 0, "Q?", assembled);
    const results = fake.anthropic[1].body.messages[2].content as { tool_use_id: string; content: string; is_error?: boolean }[];
    expect(results.map((r) => r.tool_use_id)).toEqual(["a", "b", "c", "d"]);
    for (const r of results) {
      expect(r.is_error).toBe(true);
      expect(r.content).not.toContain("outside");
    }
    expect(results[0].content).toMatch(/inside the store/);
    expect(results[2].content).toMatch(/no such file/);
    expect(results[3].content).toMatch(/no tool named shell/);
  });

  it("reads a range of lines", async () => {
    const { rc, fake, assembled } = await setup((_r, n) => (n === 0 ? toolUse("t1", "read_note", { path: ".machine/index.md", from: 2, to: 2 }) : claudeReply("nothing held")));
    await recallLoop(rc, 0, "Q?", assembled);
    const text = fake.anthropic[1].body.messages[2].content[0].content as string;
    expect(text).toBe(assembled.catalogue.split("\n")[1]);
  });

  it("does not include a catalogue past the line limit and says how long it is", async () => {
    const { rc, fake, assembled } = await setup(() => claudeReply("nothing held"));
    const long = { ...assembled, catalogue: Array.from({ length: 700 }, (_, i) => `m-${i} x/y.md t | s`).join("\n") + "\n" };
    await recallLoop(rc, 0, "Q?", long);
    const text = fake.anthropic[0].body.messages[0].content[0].text as string;
    expect(text).toContain("has 700 lines; it is not included.");
    expect(text).not.toContain("m-5 x/y.md");
  });

  it("gives up after the turn limit and reports a failed recall, never a miss", async () => {
    const { rc, assembled } = await setup(() => toolUse("t", "run_recall", { wording: "again" }), { maxRecallTurns: 3 });
    const out = await recallLoop(rc, 0, "Q?", assembled);
    expect(out.failed).toBe(true);
    expect(out.nothingHeld).toBe(false);
    expect(out.turns).toBe(3);
    expect(out.lines).toMatch(/^recall failed/);
  });

  it("adds up what every turn cost", async () => {
    const { rc, assembled } = await setup((_r, n) => (n === 0 ? toolUse("t1", "run_recall", { wording: "x" }) : claudeReply("nothing held")));
    const out = await recallLoop(rc, 0, "Q?", assembled);
    expect(out.requests).toBe(2);
    expect(out.usd).toBeCloseTo((500 * 0.1 + 20 * 0.5 + 1000 * 0.1 + 100 * 0.5) / 1e6, 12);
  });
});
