import fs from "node:fs";
import { atomicWrite } from "./atomic.js";
import type { Paths } from "./paths.js";

export type Scope = "user" | "project";

export type ManifestEntry =
  | { harness: string; kind: "file"; path: string; scope?: Scope }
  | { harness: string; kind: "block"; path: string; createdFile: boolean; scope?: Scope }
  | { harness: string; kind: "dir"; path: string; scope?: Scope };

export interface Manifest {
  version: 1;
  entries: ManifestEntry[];
}

export function readManifest(p: Paths): Manifest {
  try {
    const raw = JSON.parse(fs.readFileSync(p.installed, "utf8")) as Partial<Manifest>;
    return { version: 1, entries: Array.isArray(raw.entries) ? raw.entries : [] };
  } catch {
    return { version: 1, entries: [] };
  }
}

export function writeManifest(p: Paths, m: Manifest): void {
  atomicWrite(p.installed, `${JSON.stringify(m, null, 2)}\n`);
}

export function recordEntry(p: Paths, entry: ManifestEntry): void {
  const m = readManifest(p);
  const same = (e: ManifestEntry) => e.harness === entry.harness && e.kind === entry.kind && e.path === entry.path;
  const prior = m.entries.find(same);
  const merged =
    prior && prior.kind === "block" && entry.kind === "block" ? { ...entry, createdFile: prior.createdFile || entry.createdFile } : entry;
  const at = m.entries.findIndex(same);
  if (at === -1) m.entries.push(merged);
  else m.entries[at] = merged;
  writeManifest(p, m);
}
