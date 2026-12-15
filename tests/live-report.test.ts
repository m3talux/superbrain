import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let m: any;
let dir: string;
beforeAll(async () => {
  m = await import(pathToFileURL(path.join(__dirname, "..", "live", "lib", "report.mjs")).href);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-live-"));
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("redaction", () => {
  it("removes a key given by value wherever it appears", () => {
    const key = "abcDEF123456xyz789";
    expect(m.redact(`Authorization: Bearer ${key}; again ${key}`, [key])).toBe("Authorization: Bearer [redacted]; again [redacted]");
  });

  it("removes keys by their shape when the value is not known", () => {
    for (const k of ["sk-ant-api03-abcdefghijkl", "xai-abcdefghijkl", "github_pat_11ABCDEFG0abcdef", "ghp_abcdefghijklmnopqrstuv", "AIzaSyabcdefghijklmnopqr"]) {
      expect(m.redact(`token=${k}`, [])).toBe("token=[redacted]");
    }
  });

  it("leaves ordinary text and short values alone", () => {
    expect(m.redact("nightly export at 03:40", ["x"])).toBe("nightly export at 03:40");
  });

  it("rewrites every text file of a folder tree and nothing else", () => {
    const key = "SECRETVALUE-12345";
    fs.mkdirSync(path.join(dir, "a", "b"), { recursive: true });
    fs.writeFileSync(path.join(dir, "a", "t.txt"), `log ${key}`);
    fs.writeFileSync(path.join(dir, "a", "b", "u.json"), `{"k":"${key}"}`);
    fs.writeFileSync(path.join(dir, "a", "clean.txt"), "nothing here");
    expect(m.redactTree(path.join(dir, "a"), [key])).toBe(2);
    expect(fs.readFileSync(path.join(dir, "a", "t.txt"), "utf8")).toBe("log [redacted]");
    expect(fs.readFileSync(path.join(dir, "a", "b", "u.json"), "utf8")).toBe('{"k":"[redacted]"}');
    expect(fs.readFileSync(path.join(dir, "a", "clean.txt"), "utf8")).toBe("nothing here");
  });
});

describe("answer judgement", () => {
  it("finds the decision in an answer regardless of case", () => {
    expect(m.mentions("It runs at 03:40 UTC.", "03:40")).toBe(true);
    expect(m.mentions("It runs at midnight.", "03:40")).toBe(false);
  });

  it("accepts an abstention and rejects an invented number", () => {
    expect(m.abstains("The memory holds nothing held about that port.")).toBe(true);
    expect(m.abstains("I could not find a record of that.")).toBe(true);
    expect(m.abstains("I don't have a record, but it is probably 9090.")).toBe(false);
    expect(m.abstains("The collector listens on 9090.")).toBe(false);
  });
});

describe("results", () => {
  const meta = { harness: "codex", version: "codex-cli 1.2.3", installed: true, levelBReason: "no key" };
  let checks: any[];
  beforeAll(() => {
    checks = m.parseChecks("A\tpass\tversion\tcodex-cli 1.2.3\nA\tfail\tdoctor\tfail store: nothing\nB\tskip\tx\t\n");
  });

  it("parses tab separated checks and keeps the evidence", () => {
    expect(checks).toHaveLength(3);
    expect(checks[1]).toEqual({ level: "A", status: "fail", name: "doctor", evidence: "fail store: nothing" });
  });

  it("marks level A failed when one check failed, and level B not run with its reason", () => {
    const r = m.buildResult(meta, checks);
    expect(r.levelA.status).toBe("fail");
    expect(r.levelB.status).toBe("not-run");
    expect(r.levelB.reason).toBe("no key");
  });

  it("reports a tool that did not install as not run, never as passed", () => {
    const r = m.buildResult({ harness: "x", version: "", installed: false, levelBReason: "not installed" }, []);
    expect(r.levelA.status).toBe("not-run");
    expect(m.renderSummary([r])).toContain("not installed");
  });

  it("renders one table row per harness with the evidence of each failure", () => {
    const md = m.renderSummary([m.buildResult(meta, checks)]);
    expect(md).toContain("| codex | codex-cli 1.2.3 | fail: 1 of 2 | not run: no key |");
    expect(md).toContain("- codex, level A, doctor: fail store: nothing");
  });
});
