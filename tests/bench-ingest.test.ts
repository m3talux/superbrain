import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createContext, DEFAULTS, type RunContext } from "../bench/context.js";
import { ingestSession, type SessionInput } from "../bench/ingest.js";
import { claudeReply, fakeApis, openaiReply, type FakeApis } from "./bench-fake-server.js";

const ROOT = path.join(__dirname, "..");

const REGISTER = "\n## pets\ntopic_type: general\ndescription: pets and animals\nborders: none\naliases: none\nstatus: live\ndecided: 2023-05-20\nreason: the first pet note\n";

const sessionNote = (over: Record<string, string> = {}): string => {
  const f: Record<string, string> = {
    summary: "Adopted a beagle puppy named Biscuit",
    cues: "[new dog, slipper chewing]",
    kind: "session",
    area: "personal",
    topics: "[pets]",
    topic_reason: "the session is about a new pet",
    status: "active",
    created: "2023-05-20",
    updated: "2023-05-20",
    session: "s1",
    outcome: "met",
    ...over,
  };
  const head = Object.entries(f).filter(([, v]) => v !== "").map(([k, v]) => `${k}: ${v}`).join("\n");
  return `---\n${head}\n---\n# Adopting a puppy\n\n## TLDR\nThe user adopted a beagle puppy named Biscuit.\n`;
};

const reply = (files: { path: string; content: string }[]) => claudeReply(JSON.stringify({ files }));

const SESSION: SessionInput = {
  id: "s1",
  dateRaw: "2023/05/20 (Sat) 02:21",
  turns: [
    { role: "user", content: "I just adopted a beagle puppy and named him Biscuit." },
    { role: "assistant", content: "Congratulations on Biscuit!" },
  ],
};

let tmp: string;
let apis: FakeApis | undefined;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sb-bench-"));
});
afterEach(async () => {
  await apis?.close();
  apis = undefined;
  fs.rmSync(tmp, { recursive: true, force: true });
});

async function setup(handler: Parameters<typeof fakeApis>[0]): Promise<{ rc: RunContext; fake: FakeApis }> {
  const fake = await fakeApis(handler, () => openaiReply("yes"));
  apis = fake;
  const rc = createContext({
    root: ROOT,
    cacheDir: tmp,
    env: { PATH: process.env.PATH, ANTHROPIC_API_KEY: "test-anthropic-key", OPENAI_API_KEY: "test-openai-key" },
    settings: { ...DEFAULTS },
    maxUsd: null,
    anthropicUrl: fake.url,
    openaiUrl: fake.url,
    backoffMs: 1,
  });
  return { rc, fake };
}

describe("ingest", () => {
  it("hands the model the charter, the close skill and the sessions README, then the wrapper with the session's own date", async () => {
    const { rc, fake } = await setup(() => reply([]));
    await ingestSession(rc, 0, SESSION);
    const sent = fake.anthropic[0].body;
    const ins = rc.instructions(0);
    expect(sent.system.map((b: { text: string }) => b.text)).toEqual([ins.charter, ins.closeSkill, ins.readme("sessions")]);
    expect(sent.system[sent.system.length - 1].cache_control).toEqual({ type: "ephemeral" });
    const user = sent.messages[0].content as string;
    expect(user).toContain("session with the id s1, dated 2023-05-20 (2023/05/20 (Sat) 02:21).");
    expect(user).toContain("user: I just adopted a beagle puppy and named him Biscuit.\n\nassistant: Congratulations on Biscuit!");
    expect(user).not.toContain(new Date().toISOString().slice(0, 10));
  });

  it("writes each note through the gate, mints ids with finalise and leaves a store that passes lint", async () => {
    const { rc } = await setup(() =>
      reply([
        { path: ".machine/topics/personal.md", content: REGISTER },
        { path: "sessions/adopting-a-puppy.md", content: sessionNote() },
      ]),
    );
    const out = await ingestSession(rc, 0, SESSION);
    expect(out.notes.map((n) => n.path)).toEqual(["sessions/adopting-a-puppy.md"]);
    expect(out.notes[0].content).toMatch(/^---\nid: m-1\n/);
    expect(out.registers.personal).toEqual([REGISTER.trim() + "\n"]);
    expect(out.refusedFirst).toBe(0);
    expect(out.dropped).toEqual([]);
    const lane = rc.tool.lane(0);
    const lint = rc.tool.run(lane, ["lint"]);
    expect(lint.status).toBe(0);
    expect(lint.stdout).toContain("0 errors");
  });

  it("returns a refused write to the model once, with the tool's own message, and keeps the corrected note", async () => {
    const { rc, fake } = await setup((_r, n) =>
      n === 0
        ? reply([
            { path: ".machine/topics/personal.md", content: REGISTER },
            { path: "sessions/adopting-a-puppy.md", content: sessionNote({ summary: "" }) },
          ])
        : reply([{ path: "sessions/adopting-a-puppy.md", content: sessionNote() }]),
    );
    const out = await ingestSession(rc, 0, SESSION);
    expect(fake.anthropic).toHaveLength(2);
    const second = fake.anthropic[1].body.messages;
    expect(second).toHaveLength(3);
    expect(second[1].role).toBe("assistant");
    expect(second[2].content).toContain("The gate refused these writes.");
    expect(second[2].content).toContain("superbrain gate: refused. sessions/adopting-a-puppy.md is not a well-formed note:");
    expect(second[2].content).toContain('missing field "summary"');
    expect(out.notes.map((n) => n.path)).toEqual(["sessions/adopting-a-puppy.md"]);
    expect(out.refusedFirst).toBe(1);
    expect(out.dropped).toEqual([]);
  });

  it("drops a write refused a second time and counts it, keeping the notes that passed", async () => {
    const { rc, fake } = await setup(() =>
      reply([
        { path: ".machine/topics/personal.md", content: REGISTER },
        { path: "sessions/adopting-a-puppy.md", content: sessionNote() },
        { path: "decisions/bad-note.md", content: "no front matter at all" },
      ]),
    );
    const out = await ingestSession(rc, 0, SESSION);
    expect(fake.anthropic).toHaveLength(2);
    expect(out.notes.map((n) => n.path)).toEqual(["sessions/adopting-a-puppy.md"]);
    expect(out.refusedFirst).toBe(1);
    expect(out.dropped.map((d) => d.path)).toContain("decisions/bad-note.md");
  });

  it("refuses a path outside the kind folders and a README without asking the model again", async () => {
    const { rc, fake } = await setup(() =>
      reply([
        { path: "../escape.md", content: "x" },
        { path: "/tmp/absolute.md", content: "x" },
        { path: "decisions/README.md", content: "x" },
        { path: "misc/note.md", content: "x" },
        { path: ".machine/config/store.json", content: "{}" },
      ]),
    );
    const out = await ingestSession(rc, 0, SESSION);
    expect(fake.anthropic).toHaveLength(1);
    expect(out.notes).toEqual([]);
    expect(out.dropped).toHaveLength(5);
    expect(fs.existsSync(path.join(tmp, "work", "escape.md"))).toBe(false);
  });

  it("counts a reply that is not the JSON asked for, and writes nothing", async () => {
    const { rc } = await setup(() => claudeReply("I cannot do that."));
    const out = await ingestSession(rc, 0, SESSION);
    expect(out.unparsable).toBe(true);
    expect(out.notes).toEqual([]);
  });

  it("finds the JSON when the model wraps it in a fence or a sentence", async () => {
    const body = JSON.stringify({ files: [{ path: ".machine/topics/personal.md", content: REGISTER }, { path: "sessions/adopting-a-puppy.md", content: sessionNote() }] });
    const { rc } = await setup(() => claudeReply(`Here you go:\n\`\`\`json\n${body}\n\`\`\``));
    const out = await ingestSession(rc, 0, SESSION);
    expect(out.notes).toHaveLength(1);
    expect(out.unparsable).toBe(false);
  });

  it("never opens a session, so no ingested session is closed by the tool as ended unclosed", async () => {
    const open = sessionNote({ outcome: "open", topics: "[pets]" });
    const { rc } = await setup(() =>
      reply([
        { path: ".machine/topics/personal.md", content: REGISTER },
        { path: "sessions/adopting-a-puppy.md", content: open },
      ]),
    );
    const out = await ingestSession(rc, 0, SESSION);
    expect(rc.tool.calls.filter((c) => c[0] === "session")).toEqual([]);
    expect(out.notes).toHaveLength(1);
    for (const n of out.notes) expect(n.content).not.toContain("ended unclosed");
    expect(out.notes[0].content).toContain("outcome: open");
  });

  it("records what the calls cost, retry included", async () => {
    const { rc } = await setup((_r, n) => (n === 0 ? reply([{ path: "decisions/bad-note.md", content: "x" }]) : reply([])));
    const out = await ingestSession(rc, 0, SESSION);
    expect(out.usd).toBeGreaterThan(0);
    expect(out.requests).toBe(2);
  });
});
