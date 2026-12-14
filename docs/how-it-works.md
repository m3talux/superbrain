# How SuperBrain 1.0 works

This page explains what SuperBrain 1.0 puts on a machine and what the agent does differently. Installing is covered in one page per harness, such as [the Claude Code install page](harnesses/claude-code.md).

## What is on the machine?

- **The store**: a folder of plain Markdown notes, `~/.superbrain/brain`.
- **The Librarian**: a charter of standing rules and five skills, one per job.
- **An instruction block** in the file the agent always loads (`CLAUDE.md`, `AGENTS.md`). It says when to call the Librarian.
- **A command-line tool**: one bundled file, `~/.superbrain/app/superbrain.mjs`, run through the shim `~/.superbrain/bin/superbrain`. It needs Node 20 or later.

There is no database, no background process and no native dependency, and the tool never calls a model. If git is present, each finished Librarian job is committed to the store. `~/.superbrain/installed.json` lists everything the installer wrote. Only the Claude Code adapter installs hooks today; elsewhere the instruction block tells the agent to run those steps itself. SuperBrain 1.0 is an alpha release.

## What is in the store?

Ten folders, each with a `README.md` that defines its notes.

| folder | holds |
|---|---|
| `sessions` | one note per session: goal, outcome, links to what it produced |
| `daily` | one line per session closed that day |
| `decisions` | what was decided, by whom and why |
| `lessons` | a rule learned the hard way |
| `todos` | something to be done that was not |
| `research` | a question searched online, with everywhere looked |
| `projects` | what a project is; only when the user says so |
| `people` | one small card per person |
| `weekly`, `monthly` | summaries of dailies, then of weeklies |

A hidden `.machine/` folder holds the configuration, topic registers, the catalogue `index.md` (one line per note), the weeding list (defects the tool flags for the Librarian to judge) and the logs. Every note has an area, a label; an area is a recall default, never a wall.

## Who writes to the store?

Only the Librarian. The instruction block tells the host agent never to open, write or edit a note itself. Where the harness has subagents, the Librarian is a `librarian` subagent. Where it has none, the host agent does the job itself under the charter.

The charter bars it from copying a key, token or password into a note, and has it quote the user's rulings word for word.

## What are the five jobs?

| job | what it does |
|---|---|
| `job:recall` | picks notes by meaning from the catalogue; hands back at most five lines, or `nothing held`; writes nothing |
| `job:capture` | files one deduplicated note per memory, or nothing when it misses the bar |
| `job:curate` | corrects, supersedes and archives notes, applies a retirement (the user retiring something) or a new project, works the weeding list |
| `job:close` | the session's closing job: files what the session missed, writes the session note, adds its line to the daily |
| `job:rollup` | writes weekly notes from dailies and monthly notes from weeklies |

## When does the agent call the Librarian?

1. **Session start**: use the digest (pointers to recent notes) that a hook printed, or run `superbrain digest`, `superbrain session open` and `superbrain weeding`. An earlier session that ended unclosed gets a `job:close`; `weeding due` gets a background curate pass.
2. **Before answering**: if a good answer depends on anything from before this session, recall first. `superbrain recall "<question>"` prints up to five notes or `nothing held`. If that does not settle it, `job:recall`.
3. **When a memory forms**: `job:capture` at once, in the background. Triggers: a decision made or reversed, a hard-won lesson, "remember this", an undone to-do, web research.
4. **When the user names a project or retires something**: `job:curate`, with their words.
5. **Before the session ends**: `job:close`, and wait. The session counts as closed only when `superbrain session close-check` passes. If the close reports `rollup due`, `job:rollup` follows.
6. **After every job**: `superbrain finalise`, unless a hook does it.

## What happens to old or wrong notes?

Nothing is deleted. A replaced note is marked as replaced and points at the note that replaced it. A note no longer true is marked archived, with the reason, never for age alone. The note's front matter shows which. A false note is corrected in place under a `CORRECTION` line. The Librarian does this without asking and logs each change in `.machine/meta/curation-log-<YYYY-MM>.md`.

One exception: a note marked as signed, or holding the user's own words about who they are, changes only on a newer ruling. The Librarian reports it instead.

## How can the store be inspected and corrected?

Read the notes, the catalogue and the curation log. To correct a note, tell the agent; that is a curate job and leaves a log line. Leave `.machine/index.md` and `.machine/weeding.md` alone: the tool rebuilds both. `superbrain lint` and `finalise` check form only, not truth.

## What does the command-line tool do?

| command | purpose |
|---|---|
| `init`, `install`, `uninstall` | create the store; add or remove SuperBrain in a harness |
| `digest`, `session open`, `session label`, `session close-check` | start, name and check a session |
| `recall "<question>" [--area a]` | a keyword pass over the catalogue; its last line says so |
| `weeding` | reports whether weeding is due |
| `gate --file <path>` | checks a write before it lands |
| `finalise` | mints ids, checks every note, rebuilds the catalogue, commits |
| `lint`, `doctor`, `index`, `version`, `migrate` | also available; `migrate` imports from an older store |

## What if an orchestrator runs the agents?

Paste [`content/instructions/for-orchestrators.md`](../content/instructions/for-orchestrators.md) into the orchestrator's instructions. The orchestrator decides when the store is read and written; the Librarian decides how.
