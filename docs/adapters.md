# Writing an adapter

An adapter teaches one harness (Claude Code, OpenCode, Codex and so on) to use a SuperBrain store. It installs the
Librarian's charter, the skills and the driving contract in the places that harness reads, and wires the harness's hooks
to the CLI where it has hooks. Every adapter is a folder under `src/adapters/<id>/` with an `index.ts` exporting one
`Adapter`, registered in `src/adapters/index.ts`. The seven ids are `claude-code`, `copilot`, `codex`, `grok-build`,
`antigravity`, `opencode` and `generic`. Replace only your own folder; the registry and `shared.ts` are already complete.

## The interface (`src/adapters/types.ts`)

```ts
interface Adapter {
  id: HarnessId;
  name: string;
  implemented: boolean;            // set true when the adapter does real work; false makes install print "not implemented yet"
  detect(ctx): boolean;            // is this harness present for this user or project? Read-only.
  plan(ctx): AdapterPlan;          // the files and marked blocks install would write; writes nothing
  install(ctx): void;              // write them, through the shared helpers, so they are recorded
  uninstall(ctx): string[];        // usually one call: return removeRecorded(ctx, id); returns every path it removed
}
```

`AdapterContext` carries `scope` (`user` or `project`), `paths` (the SuperBrain home, store, app and shim), `userHome`
(where to look for a harness's user-level config), `projectDir`, `env`, `dryRun`, and the command's output channels
`out` and `err`. Resolve a harness's config
folder from `ctx.userHome` or `ctx.projectDir`, never from `os.homedir()`: tests point `SUPERBRAIN_USER_HOME` at a
temporary folder so no test touches a real harness.

`superbrain install --dry-run` calls only `plan()`. `plan()` must return exactly what `install()` writes.

## Output

An adapter prints only through `ctx.out` (what the user should read, such as a block to paste) and `ctx.err`
(warnings), never through `process.stdout` or `process.stderr`. The command owns both channels, so its output and its
tests see everything an adapter says.

## Helpers (`src/adapters/shared.ts`)

- `writeManagedFile(ctx, harness, file, content)` writes a file and records it in `~/.superbrain/installed.json`,
  together with every folder it had to create (a folder that existed before is never recorded). It refuses to overwrite
  a file it did not write, unless the content is identical. Under `dryRun` it does nothing.
- `writeManagedBlock(ctx, harness, file, text)` inserts or replaces the text between `<!-- superbrain:start -->` and
  `<!-- superbrain:end -->` in an instruction file, creating the file when absent, and touches nothing outside the
  markers. Running it twice leaves one block. Broken markers raise an error rather than guess.
- `mergedJson(file, add, fresh?)` returns the text of a JSON file with `add` applied to its parsed object: indent, line
  endings and a final newline are kept, and an unparseable file throws before anything is written. It is what `plan()`
  lists and what `install()` writes. `writeMergedJson(ctx, harness, file, merged)` writes it. `uninstallJsonFiles(ctx,
  files, spec)` undoes it, and `stripCommandGroups` is the strip for the `hooks.<Event>[].hooks[]` shape.
- Both `writeManagedBlock` and `writeMergedJson` keep the original bytes of a file that existed (a copy under
  `<SuperBrain home>/backups`, recorded in the manifest, with the hash of what was written). At uninstall the original
  is put back byte for byte when the file is still as the installer left it, and a file the installer created is
  deleted; if the user changed it since, only the installer's entries are removed and one line says so. A second
  install never replaces the kept original. A file that cannot be parsed is left, together with the scripts it points
  at (`removeRecorded(ctx, harness, { keep })`), and a warning names it.
- `shellQuote(value)` and `nodeCommand(script)` build a hook command that survives any path; `withShim(template, shim)`
  puts the shim path into a wrapper script as text, and `guardedBody(body)` wraps a wrapper's body so a thrown error
  exits 0 with one line. Substitute a path with a replacement function, never a replacement string.
- `installSkillFolder(ctx, harness, name, targetRoot, values)` copies `content/skills/<name>/` into
  `<targetRoot>/<name>/`, with every placeholder filled, and records each file and folder.
  `skillFiles(ctx, targetRoot, values)` returns the same files for `plan()`.
- `removeRecorded(ctx, harness?)` removes the recorded files, marked blocks and empty folders of a harness (or all) and
  returns what it removed. A file or block that another harness also owns stays until the last owner is uninstalled; an
  instruction file is deleted only when the installer created it; a folder that holds anything else stays.
- `readCharter(env)`, `readSkills(env)` and `readInstruction(env, "driving-contract" | "for-orchestrators")` read the
  canonical text out of `content/`. They throw a plain error when the content folder is missing.
- `fillPlaceholders(text, ctx, values)` fills `{{SUPERBRAIN_BIN}}` (the absolute shim path), `{{STORE_PATH}}`,
  `{{CHARTER_PATH}}` and `{{HOW_TO_CALL_LIBRARIAN}}`. Pass `charterPath` and `howToCallLibrarian` in `values`. It throws
  when a placeholder is left unfilled, so nothing ships with a stray `{{...}}`.
  Values go in as text (a replacement function), so `$&` in a path is safe. A path with a character outside letters,
  digits and `_ . / - ~` is filled as a single-quoted shell word for `{{SUPERBRAIN_BIN}}`, and for the other two only
  inside a code span that holds a command; a plain path is filled as it is.
  `howToCallWithoutSubagents(charterPath)` gives the text for a harness with no subagents.

`content/README.md` lists the placeholders and what each is filled with.

## Sharing the skills folder

Several harnesses read the same cross-harness folder: `.agents/skills` in a project, `~/.agents/skills` for a user.
Codex and generic always write there, and OpenCode and Antigravity do in project scope. Two adapters writing the same
file with different text would refuse each other, so the rule is made in `shared.ts`, not in each adapter:

- A skill installed into that folder always points at the one neutral charter, the plain managed file at
  `<SuperBrain home>/librarian/charter.md`, whatever `charterPath` the adapter passed. `installSkillFolder` and
  `skillFiles` install that charter whenever they are given the folder, so the skill text there is identical whichever
  adapter wrote it.
- The manifest records every harness that owns a file (one entry per harness), and `removeRecorded` removes a file or a
  marked block only when no other harness still owns it. Uninstalling one of two harnesses leaves the other complete;
  uninstalling both leaves nothing.
- An adapter's own agent file keeps the charter, for the harness that calls it as a subagent. Only the skills point at
  the neutral file.

A folder that only one adapter reads (`.claude/skills`, `~/.config/opencode/skills`) is not shared; there the skill
points at the adapter's own charter path.

## What an adapter installs

1. The charter: as the harness's agent file (the harness's header above `readCharter()`), or, with no subagents, as a
   plain file the host agent reads.
2. The five skills, with `installSkillFolder`, in the folder the harness reads Agent Skills from. For a harness that
   reads no skills, fold the procedures into the agent file after the charter.
3. The driving contract: `readInstruction(env, "driving-contract")`, placeholders filled, in a marked block in the
   harness's always-loaded instruction file.
4. Hooks, where the harness has them: session start runs `{{SUPERBRAIN_BIN}} session open`, which prints the session
   line, at most one line saying how many earlier sessions were closed as ended unclosed, the digest, and a last
   `weeding due` line when weeding is due; a pre-write hook on the store
   runs `{{SUPERBRAIN_BIN}} gate --file <path>` with the proposed content on stdin (exit 2 refuses the write), and a
   hook after each Librarian job runs `{{SUPERBRAIN_BIN}} finalise`.

Hooks and instructions call the shim by absolute path; never assume `superbrain` is on `PATH`.

## Tests

Use a temporary directory for everything: set `SUPERBRAIN_HOME` and `SUPERBRAIN_USER_HOME` (see `tests/helpers.ts`),
and point `SUPERBRAIN_CONTENT` at a small fixture folder when the real content is not needed. Check the three things
that go wrong: a second install leaves the files and the block as they were, uninstall restores any instruction or
JSON file byte for byte (or removes it, if the installer created it), and `--dry-run` writes nothing. Test a file with no
final newline, one that is empty or `{}`, and one with its own indentation and key order.
