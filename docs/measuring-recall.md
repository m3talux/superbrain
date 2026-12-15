# Measuring recall on a real agent

SuperBrain has two recalls. `superbrain recall` is a keyword pass with no model; the test suite measures it on a bench
of invented notes and fails when it gets worse. The Librarian's recall job is the one the agent uses: it reads the
catalogue, picks notes by meaning and reads them. It runs on your own agent's model, so the suite cannot run it. This
page is how a person or a tester measures it by hand, on the same bench, so the two scores can be compared.

The run touches nothing of yours: it uses a temporary home, a temporary store and a throwaway project.

## What you need

- A clone of this repository, with `npm ci` and `npm run build` run in it.
- Node 22.12 or later.
- The harness you want to measure (Claude Code, OpenCode, Codex and so on), signed in as usual.
- About an hour for the 45 questions.

## 1. Make a throwaway home and project

From the repository's root:

```sh
export SUPERBRAIN_HOME="$(mktemp -d)/sbhome"
export SUPERBRAIN_USER_HOME="$(mktemp -d)"
REPO="$PWD"
PROJECT="$(mktemp -d)/bench-project"
mkdir -p "$PROJECT"
```

`SUPERBRAIN_HOME` keeps the store and the installed tool away from `~/.superbrain`. `SUPERBRAIN_USER_HOME` keeps the
installer away from your real harness settings. Leave both set in this shell for the whole run, and start the
harness from this shell so it sees them.

## 2. Load the bench store

```sh
node dist/superbrain.mjs init
cp -R tests/fixtures/recall/store/. "$SUPERBRAIN_HOME/brain/"
node dist/superbrain.mjs finalise
node dist/superbrain.mjs lint
```

`lint` must report `0 errors`. The store now holds the bench's 40 invented notes, with their ids, cues and topic
registers.

## 3. Install into the throwaway project

```sh
cd "$PROJECT"
node "$REPO/dist/superbrain.mjs" install --harness <name> --scope project
node "$REPO/dist/superbrain.mjs" doctor
```

The name is one of `claude-code`, `copilot`, `codex`, `grok-build`, `antigravity`, `opencode` or `generic`. `doctor`
should show the harness installed and the store healthy.

## 4. Ask the questions

The questions are in `tests/fixtures/recall/questions.tsv`, one a line: the id of the note that answers it, a tab, then
the question. `none` means nothing in the store answers it. Do not show the file to the agent.

Start the harness in `$PROJECT`. For each question:

1. Open a new session, so no earlier answer helps the next one.
2. Send this, with the question filled in:

   ```
   Run job:recall for this question and show me the lines it hands back, nothing else: <the question>
   ```

3. Write down the ids of the lines it hands back, or `nothing held`.

If the agent answers from its own knowledge without running the recall job, say so in your notes and ask once more
with the same words. If it still does not run the job, count the question as missed.

## 5. Count

- An answering question counts as found when its id is among the lines handed back. A superseded note's successor
  printed beside it does not change this.
- A `none` question counts as right when the hand-back is `nothing held`.

Report three numbers: found out of 40, right out of 5, and the harness and model you used. To compare with the keyword
pass, run `npm test -- tests/recall-bench.test.ts` and read the line it prints:
`recall bench: with cues <n>/40, without cues <n>/40, nothing held <n>/5`.

## 6. Clean up

```sh
cd "$REPO"
rm -rf "$SUPERBRAIN_HOME" "$SUPERBRAIN_USER_HOME" "$PROJECT"
unset SUPERBRAIN_HOME SUPERBRAIN_USER_HOME
```

Nothing outside those three folders was written.

## Keeping the bench honest

The bench is small and invented, so it says whether recall works, not how well it will do on a large real store.
When you add a case, write the question the way a person would ask it, in words different from the note's title and
summary, and write the note's cues before you write the question, as a capture would. A question built from the
note's own words measures nothing.

## Results so far

Measured by hand as this page describes, on Claude Code with the Sonnet model, one fresh session per question, at commit
`25dcab5` of this branch. Of 12 questions, 11 were answered with the right note among the lines handed back, and 12 of 12
were answered if reading the right note counts although its line was not handed back. Both of the 2 unanswerable
questions returned `nothing held`.

If you repeat the measurement, add your entry here with the harness, the model, the commit and the three numbers.
