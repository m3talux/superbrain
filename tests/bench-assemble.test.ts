import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assembleStore, type AssembleSession } from "../bench/assemble.js";
import { createContext, DEFAULTS, type RunContext } from "../bench/context.js";
import type { IngestOutput } from "../bench/ingest.js";

const ROOT = path.join(__dirname, "..");

const register = (slug: string, description: string) => `## ${slug}\ntopic_type: general\ndescription: ${description}\nborders: none\naliases: none\nstatus: live\ndecided: 2023-05-20\nreason: needed\n`;

const note = (kind: string, folder: string, title: string, date: string, session: string, extra = ""): string =>
  `---\nid: m-1\nsummary: ${title}\ncues: [something else entirely]\nkind: ${kind}\narea: personal\ntopics: [pets]\ntopic_reason: fits\nstatus: active\ncreated: ${date}\nupdated: ${date}\nsession: ${session}\n${extra}---\n# ${title}\n\n${folder === "sessions" ? "## TLDR\nDone.\n" : "Body.\n"}`;

const daily = (date: string, link: string) =>
  `---\nsummary: What happened on ${date}\nkind: daily\narea: [personal]\nstatus: active\ncreated: ${date}\nupdated: ${date}\n---\n## Personal\n- [[${link}]], met, personal: did a thing\n`;

const out = (notes: { path: string; content: string }[], registers: Record<string, string[]> = {}): IngestOutput => ({
  notes,
  registers,
  refusedFirst: 0,
  dropped: [],
  unparsable: false,
  lintErrors: 0,
  usd: 0,
  requests: 0,
  tokens: {},
});

const session = (id: string, iso: string, time: string, o: IngestOutput): AssembleSession => ({ id, date: { iso, time }, out: o });

let tmp: string;
let rc: RunContext;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sb-bench-"));
  rc = createContext({ root: ROOT, cacheDir: tmp, env: { PATH: process.env.PATH }, settings: { ...DEFAULTS }, maxUsd: null });
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("assemble", () => {
  it("builds one store of the sessions' notes in date order, mints fresh ids, merges registers and passes lint", () => {
    const early = out(
      [
        { path: "sessions/talk-about-pets.md", content: note("session", "sessions", "Talk about pets", "2023-05-20", "s1", "outcome: met\n") },
        { path: "daily/2023-05-20.md", content: daily("2023-05-20", "sessions/talk-about-pets") },
      ],
      { personal: [register("pets", "pets and animals")] },
    );
    const late = out(
      [
        { path: "sessions/talk-about-pets.md", content: note("session", "sessions", "Talk about pets", "2023-05-20", "s2", "outcome: met\n") },
        { path: "decisions/keep-the-puppy.md", content: note("decision", "decisions", "Keep the puppy", "2023-05-20", "s2") + "See [[sessions/talk-about-pets]].\n" },
        { path: "daily/2023-05-20.md", content: daily("2023-05-20", "sessions/talk-about-pets") },
      ],
      { personal: [register("pets", "a different words"), register("travel", "trips")] },
    );
    const r = assembleStore(rc, 0, [session("s2", "2023-05-20", "18:00", late), session("s1", "2023-05-20", "02:21", early)]);

    const store = rc.tool.lane(0).store;
    const files = fs.readdirSync(path.join(store, "sessions")).sort();
    expect(files).toEqual(["README.md", "talk-about-pets-2.md", "talk-about-pets.md"]);
    expect(fs.readFileSync(path.join(store, "sessions", "talk-about-pets.md"), "utf8")).toContain("session: s1");
    expect(fs.readFileSync(path.join(store, "sessions", "talk-about-pets-2.md"), "utf8")).toContain("session: s2");
    expect(fs.readFileSync(path.join(store, "decisions", "keep-the-puppy.md"), "utf8")).toContain("[[sessions/talk-about-pets-2]]");
    expect(fs.readdirSync(path.join(store, "daily")).filter((f) => f !== "README.md")).toEqual(["2023-05-20.md"]);
    expect(r.collisions).toEqual({ renamed: 1, dropped: 1 });
    expect(r.notes).toBe(4);

    const ids = [...r.catalogue.matchAll(/^(m-\d+) /gm)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(4);
    const reg = fs.readFileSync(path.join(store, ".machine", "topics", "personal.md"), "utf8");
    expect(reg.match(/^## pets$/gm)).toHaveLength(1);
    expect(reg).toContain("description: pets and animals");
    expect(reg).not.toContain("a different words");
    expect(reg).toContain("## travel");
    const lint = rc.tool.run(rc.tool.lane(0), ["lint"]);
    expect(lint.stdout).toContain("0 errors");
    expect(lint.status).toBe(0);
  });

  it("returns the catalogue the tool built, one line a note", () => {
    const only = out([{ path: "sessions/talk-about-pets.md", content: note("session", "sessions", "Talk about pets", "2023-05-20", "s1", "outcome: met\n") }], { personal: [register("pets", "pets")] });
    const r = assembleStore(rc, 0, [session("s1", "2023-05-20", "02:21", only)]);
    expect(r.catalogue).toBe(fs.readFileSync(path.join(rc.tool.lane(0).store, ".machine", "index.md"), "utf8"));
    expect(r.catalogue.trim().split("\n")).toHaveLength(2);
  });

  it("builds an empty store for a question with no notes", () => {
    const r = assembleStore(rc, 0, []);
    expect(r.notes).toBe(0);
    expect(r.catalogue.trim().split("\n")).toHaveLength(1);
  });
});
