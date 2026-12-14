import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../core/atomic.js";
import { parseNote } from "../core/frontmatter.js";
import type { Paths } from "../core/paths.js";
import { readLogs } from "./log.js";
import { UNFILED_DIR } from "./plan.js";

function listUnfiled(root: string, dir: string, out: string[]): void {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) listUnfiled(root, abs, out);
    else if (e.isFile()) out.push(path.relative(root, abs).split(path.sep).join("/"));
  }
}

export function writeBrief(paths: Paths, currentLabel: string): void {
  const root = path.join(paths.store, UNFILED_DIR);
  const files: string[] = [];
  listUnfiled(root, root, files);
  const labels = new Map(readLogs(paths).rows.map((r) => [r.dest, r.label]));
  const lines = files.map((rel) => {
    let type = "none";
    if (rel.endsWith(".md")) {
      const data = parseNote(fs.readFileSync(path.join(root, rel), "utf8")).data;
      if (data.type !== undefined) type = String(data.type);
    }
    const label = labels.get(`${UNFILED_DIR}/${rel}`) ?? currentLabel;
    return `- \`${rel}\` (earlier type: ${type}; migrated_from: ${label})`;
  });
  const text = `# Filing brief: notes brought in from an earlier store

job:curate

\`superbrain migrate\` filed the notes it could file by rule. The files listed below it could not file by rule. They
are copies in \`.machine/migration/unfiled/\`, under the folders they had before. Each one needs your judgement:
which kind it is, which area, which topic, or that it is not worth keeping as a note.

Hand this page to the Librarian as the brief, with today's date and the session id added.

## What to do

1. Read your charter, then the README of every kind folder you are about to write in, and the register of the area
   you file into.
2. Take the files below in order, at most 50 in one job. Name the rest in your hand-back.
3. For each file, first look for a note in the store whose \`migrated_path\` is the file's path below. If there is
   one, the file is already filed: go on to the next.
4. Read the whole file. Decide what it is: a decision, a lesson, a project, a person, research, a to-do, or none of
   these.
   - A preference, a capture or a map is rarely one note. Split it into one note per memory, as the charter says.
   - A file that holds nothing a later session would need (an index, an empty stub, a list of links) is not filed.
   - A file that is not Markdown notes at all is not filed.
5. For a memory worth keeping, follow the charter: dedupe against the catalogue first, then write the note in its
   kind's folder, with the fields and the name that folder's README gives. Take its topic from the area's register.
   The general topic \`migrated-notes\` is for a note that fits no other topic; do not add topics of your own to file
   these notes.
6. Every note you write from one of these files carries two extra fields after the base fields: \`migrated_from\`,
   with the value given beside the file below, and \`migrated_path\`, with the file's path below. Copy both exactly.
7. Do not edit, move or delete anything under \`.machine/migration/\`. The copies stay until the user is content.
8. In your hand-back list each file you filed with the notes it became, and each file you did not file with one
   line on why.

## Files to file (${files.length})

${lines.join("\n")}
`;
  atomicWrite(path.join(paths.machine, "migration", "filing-brief.md"), text);
}
