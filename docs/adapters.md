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
  uninstall(ctx): void;            // usually one call: removeRecorded(ctx, id)
}
```

`AdapterContext` carries `scope` (`user` or `project`), `paths` (the SuperBrain home, store, app and shim), `userHome`
(where to look for a harness's user-level config), `projectDir`, `env` and `dryRun`. Resolve a harness's config
folder from `ctx.userHome` or `ctx.projectDir`, never from `os.homedir()`: tests point `SUPERBRAIN_USER_HOME` at a
temporary folder so no test touches a real harness.

`superbrain install --dry-run` calls only `plan()`. `plan()` must return exactly what `install()` writes.

## Helpers (`src/adapters/shared.ts`)

- `writeManagedFile(ctx, harness, file, content)` writes a file and records it in `~/.superbrain/installed.json`. It
  refuses to overwrite a file it did not write, unless the content is identical. Under `dryRun` it does nothing.
- `writeManagedBlock(ctx, harness, file, text)` inserts or replaces the text between `<!-- superbrain:start -->` and
  `<!-- superbrain:end -->` in an instruction file, creating the file when absent, and touches nothing outside the
  markers. Running it twice leaves one block. Broken markers raise an error rather than guess.
- `installSkillFolder(ctx, harness, name, targetRoot, values)` copies `content/skills/<name>/` into
  `<targetRoot>/<name>/`, with every placeholder filled, and records each file and folder.
- `removeRecorded(ctx, harness?)` removes every recorded file, marked block and empty folder for a harness (or all),
  deleting an instruction file only when the installer created it.
- `readCharter(env)`, `readSkills(env)` and `readInstruction(env, "driving-contract" | "for-orchestrators")` read the
  canonical text out of `content/`. They throw a plain error when the content folder is missing.
- `fillPlaceholders(text, ctx, values)` fills `{{SUPERBRAIN_BIN}}` (the absolute shim path), `{{STORE_PATH}}`,
  `{{CHARTER_PATH}}` and `{{HOW_TO_CALL_LIBRARIAN}}`. Pass `charterPath` and `howToCallLibrarian` in `values`. It throws
  when a placeholder is left unfilled, so nothing ships with a stray `{{...}}`.
  `howToCallWithoutSubagents(charterPath)` gives the text for a harness with no subagents.

`content/README.md` lists the placeholders and what each is filled with.

## What an adapter installs

1. The charter: as the harness's agent file (the harness's header above `readCharter()`), or, with no subagents, as a
   plain file the host agent reads.
2. The five skills, with `installSkillFolder`, in the folder the harness reads Agent Skills from. For a harness that
   reads no skills, fold the procedures into the agent file after the charter.
3. The driving contract: `readInstruction(env, "driving-contract")`, placeholders filled, in a marked block in the
   harness's always-loaded instruction file.
4. Hooks, where the harness has them: session start runs `{{SUPERBRAIN_BIN}} digest`, a pre-write hook on the store
   runs `{{SUPERBRAIN_BIN}} gate --file <path>` with the proposed content on stdin (exit 2 refuses the write), and a
   hook after each Librarian job runs `{{SUPERBRAIN_BIN}} finalise`.

Hooks and instructions call the shim by absolute path; never assume `superbrain` is on `PATH`.

## Tests

Use a temporary directory for everything: set `SUPERBRAIN_HOME` and `SUPERBRAIN_USER_HOME` (see `tests/helpers.ts`),
and point `SUPERBRAIN_CONTENT` at a small fixture folder when the real content is not needed. Check the three things
that go wrong: a second install leaves the files and the block as they were, uninstall restores any instruction file
byte for byte (or removes it, if the installer created it), and `--dry-run` writes nothing.
