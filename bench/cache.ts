import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, canonical(v)]));
  }
  return value;
}

export function sha256(data: string | Uint8Array): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

export function stableHash(value: unknown): string {
  return sha256(JSON.stringify(canonical(value)));
}

export class DiskCache {
  constructor(readonly dir: string) {}

  private file(stage: string, key: string): string {
    return path.join(this.dir, stage, `${key}.json`);
  }

  get<T>(stage: string, key: string): T | undefined {
    try {
      return JSON.parse(fs.readFileSync(this.file(stage, key), "utf8")) as T;
    } catch {
      return undefined;
    }
  }

  put(stage: string, key: string, value: unknown): void {
    const file = this.file(stage, key);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value));
    fs.renameSync(tmp, file);
  }
}
