# Grok Build (formerly Cursor)

Adapter id `grok-build`. Cursor's documentation now redirects to Grok Build's, and the product reads both the older
`.cursor/` paths and the newer `.grok/` ones. The date of the rename rests on a secondary news report, so the adapter
treats both names as the same harness.

## Detection

`detect()` is true when a `.cursor` or a `.grok` folder exists in the user's home folder or in the project folder.

## Which folder is used

Each scope picks one configuration folder, `<root>`, in the base folder of that scope (the user's home folder for
`--scope user`, the project folder for `--scope project`):

| what exists in the base folder | `<root>` | why |
|---|---|---|
| only `.grok` | `.grok` | the user has moved to the newer layout, and the terminal agent reads `.grok/skills` and `.grok/agents` |
| only `.cursor` | `.cursor` | the older layout, which the documentation says the product still reads |
| both | `.cursor` | the skills folder `.cursor/skills` is listed as read by the editor agent and the terminal agent alike, so one path serves both |
| neither (`--harness grok-build` named explicitly) | `.cursor` | same reason as above |

The documentation also lists `.agents/skills` and `.claude/skills` as read folders. The adapter does not use them,
because other harnesses install there and a shared folder would be written by two adapters.

## What it installs

| file | scope | content |
|---|---|---|
| `<root>/agents/librarian.md` | user and project | the Librarian as a subagent: Markdown with front matter holding a `description` (which drives delegation), then the charter |
| `<root>/skills/superbrain-{capture,close,curate,recall,rollup}/` | user and project | the five Agent Skills, every file of each skill folder |
| a marked block in `AGENTS.md` at the project root | project only | the driving contract, with the host told to delegate to the `librarian` subagent by name |

The agent file carries only `description` in its front matter. `name` comes from the file name, and the documented
optional keys (`model`, `readonly`) are left unset so the Librarian can write to the store and uses the user's model.

Uninstall removes exactly the files, the marked block and the empty folders the adapter created. A file the user wrote
is never overwritten: a `librarian.md` that SuperBrain did not write stops the install with an error.

## What it leaves out, and the fact needed to add it

- **The driving contract at user scope.** The documentation gives `AGENTS.md` "in any directory" and `.grok/rules` or
  `.cursor/rules/*.mdc` for rules, but no always-loaded user-level instruction file. Needed: the path of the file the
  product loads in every session for a user, and, if it is a rules file, its front matter (for the `.mdc` format, the
  key that makes a rule always apply). `install --dry-run` prints a note about this.
- **Hooks.** The documentation lists `sessionStart`, `stop`, `preToolUse` and others, `additional_context` on
  `sessionStart`, and `.cursor/hooks.json`, and says the terminal agent's format differs. Needed: the exact JSON shape
  of one hook entry in `.cursor/hooks.json` (event key, command key, how the command receives its input and how it
  returns context or a refusal), and the corresponding shape for the terminal agent. Until then the driving contract
  tells the host to run `superbrain session open` and `superbrain finalise` itself.
- **Custom slash commands.** The standalone command format is unresolved in the documentation; the plugin `commands/`
  form needs a plugin install, which has no documented command-line install either. Left out.
- **MCP.** SuperBrain has no MCP server in this release.
