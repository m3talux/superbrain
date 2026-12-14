# content/

The words SuperBrain installs. Everything here is plain Markdown that an adapter copies into a harness, filling the
placeholders below. The CLI and the adapters live in `src/`; nothing in this folder is code.

## How the files fit together

- `librarian/charter.md`: who the Librarian is and the rules every job obeys. It has no front matter: each adapter adds
  its harness's agent header (name, description, tools, model) above it. On a harness with subagents it becomes the
  `librarian` agent. On a harness without, the host agent reads it before doing a job itself.
- `skills/superbrain-<job>/SKILL.md`: one skill per job (recall, capture, curate, close, rollup), in the Agent Skills
  form: front matter with `name` (equal to the folder name) and `description` (what the job does and when it is due,
  the only line a host sees until the skill loads), then the procedure. Each skill tells its reader to act under the
  charter. On a harness that reads no skills, the adapter folds the procedures into the agent file after the charter.
- `store/<kind>/README.md`: the schema of each of the ten kinds of note: what belongs, naming, template, fields, who
  writes it. `superbrain init` copies them into the store. The Librarian reads a folder's README before writing in it.
  They contain no placeholders and are copied as they are.
- `instructions/driving-contract.md`: the block installed between markers into the host's always-loaded instruction
  file (`CLAUDE.md`, `AGENTS.md` and the like) when there is no orchestrator. It is read on every turn, so keep it short;
  every line added costs every user on every turn.
- `instructions/for-orchestrators.md`: the same contract as a section for a user's own orchestrator. The file here is
  a template: `superbrain install` writes it with every placeholder filled to `<SuperBrain home>/instructions/for-orchestrators.md`
  (and the charter it names to `<SuperBrain home>/instructions/librarian-charter.md`), and the user pastes that installed file.

The charter holds rules that apply to every job; a skill holds one job's procedure; a README holds one kind's shape. A
rule belongs in exactly one of them. When a skill needs a charter rule, it names the charter's section instead of
repeating it.

## Placeholders

Adapters replace each of these everywhere it appears, `{{HOW_TO_CALL_LIBRARIAN}}` first, since one of its texts
holds `{{CHARTER_PATH}}`. No other `{{...}}` may appear in this folder; a new placeholder
is added to this list in the same change.

| placeholder | filled with | used in |
|---|---|---|
| `{{SUPERBRAIN_BIN}}` | the absolute path of the installed shim, `~/.superbrain/bin/superbrain` expanded | charter, skills, instructions |
| `{{STORE_PATH}}` | the absolute path of the store | charter, skills, instructions |
| `{{CHARTER_PATH}}` | the absolute path where the adapter installed the charter (the agent file, or the charter file itself); for the orchestrator text, the charter file `install` writes | skills, for-orchestrators |
| `{{HOW_TO_CALL_LIBRARIAN}}` | one of the two texts below, chosen by the adapter | driving-contract |

### Filling `{{HOW_TO_CALL_LIBRARIAN}}`

On a harness with subagents, the adapter writes one or two sentences in that harness's terms, keeping this meaning:

> Send the `librarian` subagent a brief naming the job, and in the background for a capture, a curate or a rollup
> where the harness allows it. <How this harness starts a subagent, in one sentence.>

On a harness without subagents, the adapter writes this text, with `{{CHARTER_PATH}}` filled:

> Do the job yourself: read the Librarian's charter at `{{CHARTER_PATH}}`, load the skill named for the job
> (`superbrain-capture` for `job:capture`, and so on), and follow it as the Librarian would. While you do, you are the
> Librarian: you may read and write the store, under the charter's rules. When the job is done, go back to the user's
> work and keep out of the store again.

## Writing rules for this folder

- Write for a model weaker than the one reading this, which has never seen the system: plain imperative sentences,
  the reason beside a rule where the reason helps it obey.
- No em dashes, no filler, no internal shorthand.
- A command the reader is told to run appears as `{{SUPERBRAIN_BIN}} <command>`, and only a command the CLI has. The
  store READMEs take no placeholders and name a command as `superbrain <command>`. Paths in the store are relative to
  its root.
- No harness-specific wording outside what an adapter fills in.
