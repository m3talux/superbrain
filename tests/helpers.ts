import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface Sandbox {
  root: string;
  home: string;
  store: string;
  userHome: string;
  env: NodeJS.ProcessEnv;
  cleanup(): void;
}

export function sandbox(): Sandbox {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sb-test-"));
  const userHome = path.join(root, "user");
  const home = path.join(root, "sbhome");
  fs.mkdirSync(userHome, { recursive: true });
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    SUPERBRAIN_USER_HOME: userHome,
    SUPERBRAIN_HOME: home,
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_SYSTEM: "/dev/null",
  };
  return {
    root,
    home,
    store: path.join(home, "brain"),
    userHome,
    env,
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

export const NOTE = (over: Record<string, string> = {}, body = "# A decision\n\nWe chose X.\n"): string => {
  const f: Record<string, string> = {
    summary: "We chose X over Y for speed",
    kind: "decision",
    area: "work",
    topics: "[tooling]",
    status: "active",
    created: "2026-12-01",
    updated: "2026-12-01",
    session: "s-1",
    ...over,
  };
  const lines = Object.entries(f)
    .filter(([, v]) => v !== "")
    .map(([k, v]) => `${k}: ${v}`);
  return `---\n${lines.join("\n")}\n---\n${body}`;
};

export function registerTopic(sb: Sandbox, area: string, slug: string, extra: Record<string, string> = {}): void {
  const file = path.join(sb.store, ".machine", "topics", `${area}.md`);
  const fields = { topic_type: "general", description: "a topic", borders: "none", aliases: "none", status: "live", decided: "2026-12-01", reason: "needed", ...extra };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const prior = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : `# Topics: ${area}\n`;
  const entry = `\n## ${slug}\n${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join("\n")}\n`;
  fs.writeFileSync(file, prior + entry);
}
