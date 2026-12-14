import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function packageRoot(): string | null {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (;;) {
    if (fs.existsSync(path.join(dir, "package.json"))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

export function contentDir(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.SUPERBRAIN_CONTENT) return fs.existsSync(env.SUPERBRAIN_CONTENT) ? env.SUPERBRAIN_CONTENT : null;
  const root = packageRoot();
  if (!root) return null;
  const c = path.join(root, "content");
  return fs.existsSync(c) ? c : null;
}
