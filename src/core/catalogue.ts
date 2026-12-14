import fs from "node:fs";
import { atomicWrite } from "./atomic.js";
import { parseNote } from "./frontmatter.js";
import type { Paths } from "./paths.js";
import { listNotes } from "./store.js";

export const CATALOGUE_HEADER = "# Catalogue: id path title | summary | cues | kind | area | status | updated (derived from the notes; rebuilt by `superbrain index`, never edit by hand)";

const oneLine = (v: unknown): string => {
  const s = Array.isArray(v) ? v.join(",") : v === undefined || v === null ? "" : String(v);
  return s.replace(/\s+/g, " ").trim();
};

export function buildCatalogue(store: string): string {
  const rows = listNotes(store).map((n) => {
    const note = parseNote(fs.readFileSync(n.abs, "utf8"));
    const heading = /^#\s+(.+?)\s*$/m.exec(note.body);
    const title = oneLine(heading?.[1]) || n.rel.replace(/^.*\//, "").replace(/\.md$/, "");
    const d = note.data;
    const cues = Array.isArray(d.cues) ? d.cues.map(oneLine).filter((c) => c !== "") : [];
    const cueSegment = cues.length > 0 ? ` | cues: ${cues.join("; ")}` : "";
    return `${oneLine(d.id) || "-"} ${n.rel} ${title} | ${oneLine(d.summary)}${cueSegment} | ${oneLine(d.kind)} | ${oneLine(d.area)} | ${oneLine(d.status)} | ${oneLine(d.updated)}`;
  });
  return `${CATALOGUE_HEADER}\n${rows.join("\n")}${rows.length > 0 ? "\n" : ""}`;
}

export function writeCatalogue(p: Paths): number {
  const text = buildCatalogue(p.store);
  atomicWrite(p.catalogue, text);
  return text.split("\n").length - 2;
}
