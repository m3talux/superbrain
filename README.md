<div align="center">

# 🧠 SuperBrain

**A memory for coding agents: plain Markdown notes, kept by a Librarian.**

SuperBrain gives a coding agent a memory: a folder of plain Markdown notes, and a Librarian that is the only thing allowed to write to it. The agent asks the Librarian what it knows before answering, hands over decisions and lessons as they form, and has the Librarian close the session.

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A522.12-black.svg)](package.json)
[![CI](https://github.com/m3talux/superbrain/actions/workflows/ci.yml/badge.svg?branch=v1)](https://github.com/m3talux/superbrain/actions/workflows/ci.yml)
[![Storage](https://img.shields.io/badge/storage-plain%20Markdown-blueviolet.svg)](#what-the-store-looks-like)
[![No API key](https://img.shields.io/badge/API%20key-none%20needed-black.svg)](#why)

</div>

---

> **Status:** alpha. This is SuperBrain 1.0, version `1.0.0-alpha.0`, on branch `v1`. Branch `main` still holds SuperBrain 0.x.

## Why

A coding agent forgets everything when a session ends. A rules file such as `CLAUDE.md` or `AGENTS.md` holds rules, but not what was decided last week, what was tried and failed, or what the agent learned the hard way.

SuperBrain keeps that history as notes you can open:

- **Notes you can read.** Every memory is a Markdown file in a folder on your machine. Open it in any editor. To correct one, tell the agent.
- **One writer.** Only the Librarian writes to the store. The agent is told never to open, write or edit a note itself, and every job ends with `superbrain finalise`, which checks the form of every note. The store stays consistent.
- **The agent calls it unprompted.** A short block in the file the agent always loads says when to recall, capture and close. In real Claude Code sessions, capture happened without being asked.
- **Nothing to run.** There is no database and no background process. The tool never calls a model, so it needs no API key; the Librarian runs on the agent you already use. It is one bundled file that needs Node 22.12 or later.
- **Seven harnesses, not one.** A harness is the coding-agent tool you work in. SuperBrain installs into Claude Code, GitHub Copilot, Codex CLI, OpenCode, Grok Build, Antigravity, and any other that reads `AGENTS.md` and Agent Skills.

## Quick start

```sh
npx -y github:m3talux/superbrain#v1 install
```

1. `install` copies the tool to `~/.superbrain/app/`, puts a shim at `~/.superbrain/bin/superbrain`, creates the store at `~/.superbrain/brain` if there is none, and installs into every harness it detects, printing which.
2. Start a session in the harness. Where a hook runs, it opens the session and the agent is shown the digest, a short list of pointers to recent notes.
3. Work as usual. Before an answer that depends on earlier sessions, the agent asks the Librarian to recall. When a decision or a lesson appears, or you say "remember this", it has the Librarian capture it. Before the session ends, it has the Librarian close it.
4. Read what was kept in `~/.superbrain/brain`. If git is present, each finished Librarian job is committed there.

The package is not on npm. The `superbrain` package there is an unrelated project.

Options:

- `--harness <name>` picks one harness: `claude-code`, `copilot`, `codex`, `grok-build`, `antigravity`, `opencode` or `generic`.
- `--scope project` installs into the current project instead of your home folders.
- `--dry-run` lists every path without writing.

## Which harnesses are supported?

Every harness gets the Librarian's five jobs (recall, capture, curate, close, rollup), each shipped as an Agent Skill. Where there are no hooks, the agent is told to run those steps itself.

| Harness | What it gets | Tested in a live session |
|---|---|---|
| [Claude Code](docs/harnesses/claude-code.md) | A `superbrain-librarian` subagent and three hooks: session start, a check before a new note is written, and `finalise` when the Librarian finishes | Yes |
| [OpenCode](docs/harnesses/opencode.md) | A `librarian` subagent and a plugin that loads the digest on the first turn | Yes |
| [GitHub Copilot](docs/harnesses/copilot.md) | A `librarian` custom agent and a session-start hook | Supported, not yet tested live |
| [Codex CLI](docs/harnesses/codex.md) | A session-start hook; no subagent, so the agent does each job itself | Supported, not yet tested live |
| [Grok Build](docs/harnesses/grok-build.md) | A `librarian` subagent and a session-start hook | Supported, not yet tested live |
| [Antigravity](docs/harnesses/antigravity.md) | A `librarian` subagent and a session-start hook | Supported, not yet tested live |
| [Any other](docs/harnesses/generic.md) | For a harness that reads `AGENTS.md` and Agent Skills; no hooks, no subagent, installed by name | Not applicable |

For a multi-agent orchestrator, paste the installed file, `~/.superbrain/instructions/for-orchestrators.md`, into its instructions. `install` writes it with this machine's paths filled in. The orchestrator decides when the store is read and written; the Librarian decides how.

## How it works

```mermaid
flowchart TD
  S[Session starts] --> D[Digest of recent notes shown to the agent]
  D --> Q{What comes up?}
  Q -->|A question needing earlier sessions| R[Recall job]
  R --> RC[Reads the catalogue, then the notes it picks]
  RC --> RH[Hands back five lines at most, or nothing held]
  Q -->|A decision or a lesson| K[Capture job]
  K --> G[Check before writing]
  G --> N[Note written]
  N --> F[finalise: mint id, lint, rebuild catalogue, commit]
  Q -->|Session ends| E[Close job]
  E --> F
```

1. **Session start.** A hook, or `superbrain session open`, opens the session and prints the digest. A session that ended without a close is closed by the tool itself, as ended unclosed, with nothing recorded for it.
2. **A question.** If a good answer depends on anything from before, the agent runs the recall job. It picks notes from the catalogue by meaning, reads them, and keeps the ones that answer.
3. **A memory forms.** The capture job files one deduplicated note per memory, in the background. On Claude Code a hook checks the note before it is written. `finalise` then mints its id, lints every note, rebuilds the catalogue and commits.
4. **A project is named or something is retired.** The curate job corrects, supersedes and archives notes.
5. **The session ends.** The close job files what the session missed, writes the session note and adds its line to the daily note. When a rollup is due, the rollup job writes the weekly and monthly summaries.

## Features

- **Five jobs as Agent Skills.** Recall, capture, curate, close and rollup, each a skill any harness that reads them can load.
- **Recall that needs no key.** The Librarian's recall job runs on your own agent. `superbrain recall "<question>"` is a keyword pass with no model. On the repository's own bench (in `tests/`, described in [docs/measuring-recall.md](docs/measuring-recall.md)), 40 invented notes and 40 questions worded differently from their notes, the answer is in the five lines returned for 36 of 40 with cues and 30 of 40 without. Cues are short phrases the Librarian adds to a note so a question in other words still finds it.
- **Recall measured on a real agent.** The recall job was measured once by hand on Claude Code with Sonnet: 11 of 12 reworded questions answered, and 2 of 2 unanswerable ones returned `nothing held`. That is one small measurement on an earlier commit of this branch. [The results and the method](docs/measuring-recall.md#results-so-far) are in the docs.
- **Ten kinds of note, each with a schema.** Every folder carries a `README.md` that defines its notes: what belongs, how it is named, its template and its fields.
- **Old notes stay.** Nothing is deleted. A replaced note points at its successor, a note that is no longer true is archived with the reason, and a false one is corrected in place under a `CORRECTION` line. Each change is logged in the store.
- **Weeding.** The tool flags defects in a list; the Librarian judges them. When a pass is owed, the digest ends with `weeding due`.
- **A clean uninstall.** See [Removing it](#removing-it).

## What the store looks like

```
~/.superbrain/brain/
├── sessions/    one note per session: goal, outcome, links to what it produced
├── daily/       one line per session closed that day
├── decisions/   what was decided, by whom and why
├── lessons/     a rule learned the hard way
├── todos/       something to be done that was not
├── research/    a question searched online, with everywhere looked
├── projects/    what a project is; only when the user says so
├── people/      one small card per person
├── weekly/      summaries of dailies
├── monthly/     summaries of weeklies
└── .machine/    configuration, topic registers, the catalogue, the weeding list, logs
```

Here is an example of a note's front matter, a decision, abridged:

```
---
id: m-14
summary: Keep one store for all areas
cues: [one brain or several, separate stores]
kind: decision
area: work
topics: [memory]
status: active
created: 2026-12-01
session: <session id>
---
# Keep one store for all areas
```

The `id` is minted by `finalise`. Every note has an area, a label that is a recall default and never a wall, and up to five cues.

## Coming from 0.x?

```sh
superbrain migrate
```

It reads a 0.x vault, which it never changes, and writes notes into the new store. It is a dry run until you add `--apply`. Switch the 0.x plugin off in Claude Code first, or both sets of hooks run. See [docs/migrating-from-0.x.md](docs/migrating-from-0.x.md).

## Commands

| Command | What it does |
|---|---|
| `init` | Create the store |
| `install` | Install the app and wire it into a harness |
| `uninstall` | Remove everything `install` wrote |
| `doctor` | Check the store and what is installed |
| `lint` | Check notes against the schema |
| `gate` | Check a proposed write before it lands |
| `finalise` | Finish a Librarian job: mint ids, lint, rebuild the catalogue, commit |
| `index` | Rebuild the catalogue |
| `recall` | Answer a question from the catalogue, by keyword and with no model |
| `digest` | Print the digest |
| `session` | Open a session and print its id, name it, or check that it is closed |
| `weeding` | List notes due for review |
| `migrate` | Import a 0.x vault |
| `version` | Print the version |

## If something goes wrong

- **Both the 0.x and 1.0 hooks run.** The 0.x plugin is still enabled in Claude Code. The installer prints a warning when it finds it; switch it off with `/plugin`.
- **`install` refuses extra words.** Name a harness with `--harness`.
- **`migrate` says there is no store.** Run `superbrain init`, then migrate again.
- **Errors after `migrate --apply`.** The notes are already written. Fix the errors the command lists, then run `superbrain lint` until it passes.
- **Anything else.** `superbrain doctor` checks the store and what is installed.

## Design principles

- **Never block the agent.** A failure inside a Claude Code hook script exits 0 and prints one line, so SuperBrain cannot stop Claude Code.
- **Form is checked, truth is not.** `lint` and `finalise` check the shape of a note, not whether it is true.

## Removing it

```sh
superbrain uninstall --harness <name>
```

Add `--scope project` for a project install. Before `install` first changes one of your files, it keeps the original bytes. Uninstall puts the file back exactly as it was when it is still as the installer left it. If you edited it since, only SuperBrain's entries come out. Uninstall never touches the store. With no `--harness`, it also removes the installed tool and its shim.

## Status and what is tested

Alpha. The harness table says which harnesses have been tested in a live session. Claude Code has been run end to end: capture without being asked, a malformed note refused, recall from a fresh session in other words, and the close. OpenCode has been run on a small free model: the plugin loaded, and capture and recall worked. The other four are built to each product's documented formats. Each harness page records what a real run confirmed and what it still has to confirm.

CI runs the typecheck, the build and the tests on Linux and macOS, with Node 22, 24 and 26, and checks that the committed bundle matches the source.

## Development

```sh
git clone --branch v1 https://github.com/m3talux/superbrain.git
cd superbrain
npm ci
npm test
```

To run from source, use the committed bundle in place of the shim:

```sh
node dist/superbrain.mjs install --harness claude-code
```

`npm run typecheck`, `npm run build` and `npm run release:check` complete the gate. Contributions are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md), and [docs/how-it-works.md](docs/how-it-works.md) for the longer account of the design.

## License

[MIT](LICENSE)
