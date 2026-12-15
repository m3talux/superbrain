# Migrating from SuperBrain 0.x

This page moves a SuperBrain 0.x vault into a SuperBrain 1.0 store. It shows how to read the dry run and what to do with the notes the tool cannot file by rule.

The migration never changes the 0.x vault. It reads it, writes copies and rewrites into the v1 store, and leaves the original exactly as it was.

## Before starting

- A v1 store. The command refuses to run without one; create it with `superbrain init`. The store is `~/.superbrain/brain` unless the `SUPERBRAIN_STORE` environment variable or the SuperBrain config file points elsewhere.
- v1 installed into Claude Code, for the Librarian step at the end. From a clone of the `v1` branch: `node dist/superbrain.mjs install --harness claude-code --scope user`.
- Node 22.12 or later.

Commands below are written `superbrain ...`. If that is not on the path, use the shim at `~/.superbrain/bin/superbrain`, or from a clone of the branch, `node dist/superbrain.mjs`.

## Does it touch the 0.x vault?

No. The source is opened read-only and is never written, moved or deleted. A source that is the store, sits inside it, or contains it is refused. The 0.x plugin's other files under `~/.superbrain` (`vault/`, `index.db`, `sessions/`, `transcripts/` and the rest) stay as they are, and v1 uses the separate folder `~/.superbrain/brain`.

`superbrain doctor` reports the 0.x data it finds and says it is left untouched.

## How to run the dry run

```
superbrain migrate
```

With no `--from`, the command looks for a path in `~/.superbrain/vault-path`, then for `~/.superbrain/vault`. To point at a folder:

```
superbrain migrate --from <path>
```

Without `--apply`, nothing is written. The first line says so: `migrate: dry run (nothing is written; pass --apply to write)`.

Every migrated note takes one area. An area is a label on a note, such as `personal` or `work`, the two a new store starts with. A note gets the store's first area, or the one named with `--area <area>`. The area must be one the store was set up with (`superbrain init --areas a,b`).

## How to read the dry run

The report has these parts, in this order.

| Line starts with | What it tells |
|---|---|
| `source:` | The folder read, and whether it is "a SuperBrain 0.x vault" or "a folder of Markdown". |
| `destination:` and `area:` | The store written to, and the area given to every migrated note. |
| `files read:` | The totals. |
| `other files not read:` | How many files were not Markdown, so were not read. |
| `by earlier type:` | For each 0.x type, how many files were found and where they go. |
| `name changes:` | Each file that gets a new name. |
| `collisions:` | Each name already taken, and the name used instead. |
| `changed since an earlier run:` | Each file whose content differs from what a first run migrated from the same folder. It is migrated again under a new name. |
| `matched by path alone:` | Each file counted as already migrated from a note made before content hashes were kept. |
| `topics to add to the <area> register:` | New topics the migration will register. |
| `left for the Librarian:` | Each file not filed by rule, with the reason. |
| `skipped and counted:` | Each skipped file, with the reason. |
| `fields the earlier notes lacked are filled by these rules:` | How missing fields get their values. |

Hidden folders other than `.trash` are never entered, so the files in them are not counted. The totals add up to the Markdown files read. For the test vault in the tool's own tests, the line reads:

```
files read: 18 = 10 migrated + 7 unfiled + 0 already migrated + 1 skipped
```

"Unfiled" is the count of files left for the Librarian.

### What migrates by rule

Six 0.x types map directly:

| 0.x type | v1 folder |
|---|---|
| project | `projects/` |
| person | `people/` |
| decision | `decisions/` |
| lesson | `lessons/` |
| daily | `daily/` |
| session | `sessions/` |

Each migrated note records where it came from in two front matter fields: `migrated_from: superbrain-0.x` marks it as migrated, and `migrated_path` gives its path in the old vault. `migrated_source` gives the old folder's resolved path and `migrated_hash` the SHA-256 of the file as it was read, so a file counts as already migrated only when the same folder and the same content were migrated before. Search for any of them to find the migrated notes.

### What changes in a migrated note

- **Names.** v1 names carry no date and no id. `decisions/2026-03-10-use-sqlite.md` becomes `decisions/use-sqlite.md`, and the date stays in `created`. If the name is taken, the project's name is added, else `-2`: a second `use-sqlite` becomes `use-sqlite-2`. A session note is named after its first heading.
- **Missing fields** are filled by the rules the report prints. The summary comes from the note's first heading or first sentence, cut to 200 characters. The topic comes from the 0.x `project` field; a note with no project gets the topic `migrated-notes`. A note that never had a session is given one that names the migration.
- **Statuses.** A 0.x status that v1 has no equivalent for is kept in a field named `legacy_status`. Any other field with no v1 equivalent is kept the same way, under its old name with `legacy_` in front. Nothing is dropped. `superbrain lint` reports these fields as warnings, not errors.
- **Links.** `[[folder/slug]]` is rewritten to the new name where its target migrated. A bare `[[slug]]` is rewritten only when exactly one source file has that name. Other links are left as written.
- **Dailies.** A daily's own headings become bold labels under a heading for the area, such as `## Personal`.

### What is left for the Librarian

Any note that does not fit the six types above is left for the Librarian. That means `capture`, `preference`, `map` and `summary` notes, notes with no type or an unknown type, notes whose front matter cannot be read, and any note that would fail the store's lint. These are copied unchanged to `.machine/migration/unfiled/`, under the folders they had before. The dry run gives the reason beside each, for example `no type`.

### What is skipped

Files in the vault's `.trash/` are skipped and counted. The report names each one.

## How to apply it

When the dry run reads right:

```
superbrain migrate --apply
```

It prints the same report, then:

```
wrote <n> notes and copied <n> to .machine/migration/unfiled/
log: .machine/meta/migration-<date>.md
brief for the Librarian: .machine/migration/filing-brief.md
lint: <n> errors, <n> warnings in <n> notes
run `superbrain finalise` to rebuild the catalogue and commit
```

The brief line appears only when some files were left for the Librarian. The command then lints the store and exits 1 if there are errors, listing them.

It does not run `finalise`. Run it next:

```
superbrain finalise
```

This rebuilds the catalogue and, where the store is a git repository, commits.

Running `--apply` again migrates nothing twice. It prints `nothing to migrate` and changes nothing. A file added to the 0.x vault later migrates on the next run.

## How to hand the leftovers to the Librarian

`.machine/migration/filing-brief.md` is a ready brief for the Librarian's curate job. It lists each leftover file with its earlier type.

The brief tells the Librarian to read each file and decide what it is: a decision, a lesson, a project, a person, research, a to-do, or none of these. A note is written for each memory worth keeping. A preference, a capture or a map is rarely one note, so it is split into one note per memory. A file with nothing a later session would need is not filed.

The brief says to add today's date and the session id. In a Claude Code session with v1 installed, ask for it by name, along these lines:

```
Use the superbrain-librarian subagent to run job:curate with the brief in
~/.superbrain/brain/.machine/migration/filing-brief.md. Today's date is <date>
and the session id is <id>.
```

Two limits apply.

- The Librarian changes at most 50 notes in one job. It names what is left in its hand-back. Run the same brief again for the rest: it skips any file whose old path already matches a note in the store.
- It never edits, moves or deletes anything under `.machine/migration/`. The unfiled copies stay until the user removes them.

Each note the Librarian writes from a leftover carries the same two origin fields, so the source stays traceable. Its hand-back lists each file it filed, with the notes it became. Each file it did not file gets one line on why. Run `superbrain finalise` after the job, unless the Claude Code hook that runs it when the Librarian finishes already did.

## How to see what happened to every file

The log is `.machine/meta/migration-<date>.md` (`migration-<date>-2.md` if one with that date exists). It records the source, the area, the totals line, the rules, and one line per file:

```
- `decisions/2026-03-10-use-sqlite.md` -> `decisions/use-sqlite.md`
- `capture/broken.md` -> `.machine/migration/unfiled/capture/broken.md` (<reason>)
- `.trash/old-idea.md` -> skipped (<reason>)
```

Files already migrated in an earlier run are in that run's log.

To spot-check the result:

```
superbrain lint
superbrain recall "<a project name>"
```

`recall` is a keyword pass over the catalogue; it says so in its last line.

## What if the source is a plain folder of Markdown?

`--from` accepts any folder of Markdown. The report then says "a folder of Markdown", every note is left for the Librarian, and none migrates by rule. A folder is read as a 0.x vault only if it holds a `.superbrain` file or at least three of the folders `projects`, `people`, `decisions`, `lessons`, `capture`, `daily`, `sessions` and `meta`.

## What if it fails?

| Message | Fix |
|---|---|
| `superbrain: no store at <path>. Run `superbrain init` first.` | Run `superbrain init`, then migrate again. |
| `superbrain migrate: no source. Pass --from <path>; no vault was found through ...` | Pass `--from` with the vault folder. |
| `superbrain migrate: unknown area "<area>"; configured areas are ...` | Use one of the configured areas. |
| `... is the store or inside it; the store cannot be its own source.` | Point `--from` at the 0.x notes, not the v1 store. |
| `... contains the store at ...; choose the folder of notes itself.` | Point `--from` at the folder of notes, one level down. |
| `... is not a folder.` | Check the path. |

If `--apply` ends with lint errors, the notes are already written. Fix the errors the command lists, then run `superbrain lint` until it passes.

## Is the 0.x plugin still on?

If the 0.x plugin (`superbrain@m3talux`) is still enabled in Claude Code beside v1, both sets of hooks run. The Claude Code installer prints a warning when it finds it. Disable it with `/plugin`. Or turn it off in the Claude Code settings file for that scope, the one the warning names: in the list of enabled plugins (`enabledPlugins`), set `"superbrain@m3talux": false`.
