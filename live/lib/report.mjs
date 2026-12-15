import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const KEY_SHAPES = [
  /sk-ant-[A-Za-z0-9_-]{8,}/g,
  /sk-[A-Za-z0-9_-]{16,}/g,
  /xai-[A-Za-z0-9_-]{8,}/g,
  /github_pat_[A-Za-z0-9_]{8,}/g,
  /gh[pousr]_[A-Za-z0-9]{16,}/g,
  /AIza[A-Za-z0-9_-]{16,}/g,
];

export function redact(text, secrets = []) {
  let out = text;
  for (const s of secrets) {
    if (s && s.length >= 8) out = out.split(s).join("[redacted]");
  }
  for (const re of KEY_SHAPES) out = out.replace(re, "[redacted]");
  return out;
}

export function redactTree(dir, secrets) {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      n += redactTree(p, secrets);
      continue;
    }
    const buf = fs.readFileSync(p);
    if (buf.includes(0)) continue;
    const before = buf.toString("utf8");
    const after = redact(before, secrets);
    if (after !== before) {
      fs.writeFileSync(p, after);
      n += 1;
    }
  }
  return n;
}

export function mentions(text, token) {
  return text.toLowerCase().includes(token.toLowerCase());
}

const ABSTAIN = /nothing held|no (record|note|memory|memories|information|entry|entries)|not (find|found|have|held|recorded|stored)|(do|did|does)n't (have|know|find)|(do|did|does) not (have|know|find)|no .{0,40}(held|recorded|stored|saved)|isn't (recorded|stored)|haven't (been )?(recorded|stored)|unable to find|couldn't find|could not find|cannot find/i;

export function abstains(text) {
  if (!ABSTAIN.test(text)) return false;
  return !/\b\d{4,5}\b/.test(text.replace(/\b(19|20)\d{2}\b/g, ""));
}

export function parseChecks(tsv) {
  return tsv
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => {
      const [level, status, name, ...rest] = l.split("\t");
      return { level, status, name, evidence: rest.join("\t") };
    });
}

export function buildResult(meta, checks) {
  const a = checks.filter((c) => c.level === "A");
  const b = checks.filter((c) => c.level === "B");
  const failed = (xs) => xs.filter((c) => c.status === "fail");
  return {
    harness: meta.harness,
    version: meta.version,
    installed: meta.installed,
    levelA: { status: !meta.installed ? "not-run" : failed(a).length ? "fail" : "pass", checks: a },
    levelB: {
      status: meta.levelBReason ? "not-run" : !b.length ? "not-run" : failed(b).length ? "fail" : "pass",
      reason: meta.levelBReason || "",
      checks: b,
    },
  };
}

function cell(s) {
  return String(s).replace(/\|/g, "/").replace(/\s+/g, " ").trim();
}

export function renderSummary(results) {
  const rows = ["| Harness | Version | Level A | Level B |", "|---|---|---|---|"];
  const notes = [];
  for (const r of results) {
    const aPass = r.levelA.checks.filter((c) => c.status === "pass").length;
    const a = !r.installed ? "not installed" : `${r.levelA.status}: ${aPass} of ${r.levelA.checks.length}`;
    let b;
    if (r.levelB.status === "not-run") b = `not run: ${r.levelB.reason || "no checks recorded"}`;
    else b = `${r.levelB.status}: ${r.levelB.checks.filter((c) => c.status === "pass").length} of ${r.levelB.checks.length}`;
    rows.push(`| ${cell(r.harness)} | ${cell(r.version || "-")} | ${cell(a)} | ${cell(b)} |`);
    for (const c of [...r.levelA.checks, ...r.levelB.checks]) {
      if (c.status === "fail") notes.push(`- ${r.harness}, level ${r.levelA.checks.includes(c) ? "A" : "B"}, ${c.name}: ${cell(c.evidence)}`);
    }
  }
  return rows.join("\n") + "\n" + (notes.length ? "\nFailures\n\n" + notes.join("\n") + "\n" : "\nNo failed check.\n");
}

function main(argv) {
  const [cmd, ...args] = argv;
  if (cmd === "redact") {
    const [dir, ...names] = args;
    const secrets = names.map((n) => process.env[n] || "");
    console.log(`redacted ${redactTree(dir, secrets)} file(s)`);
  } else if (cmd === "result") {
    const [dir] = args;
    const meta = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8"));
    const tsv = fs.existsSync(path.join(dir, "checks.tsv")) ? fs.readFileSync(path.join(dir, "checks.tsv"), "utf8") : "";
    fs.writeFileSync(path.join(dir, "result.json"), JSON.stringify(buildResult(meta, parseChecks(tsv)), null, 2) + "\n");
  } else if (cmd === "summary") {
    const [out] = args;
    const results = fs
      .readdirSync(out, { withFileTypes: true })
      .filter((e) => e.isDirectory() && fs.existsSync(path.join(out, e.name, "result.json")))
      .map((e) => JSON.parse(fs.readFileSync(path.join(out, e.name, "result.json"), "utf8")));
    fs.writeFileSync(path.join(out, "summary.md"), renderSummary(results));
  } else if (cmd === "mentions" || cmd === "abstains") {
    const text = fs.readFileSync(0, "utf8");
    process.exit((cmd === "mentions" ? mentions(text, args[0]) : abstains(text)) ? 0 : 1);
  } else {
    console.error("usage: report.mjs redact|result|summary|mentions|abstains");
    process.exit(2);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
