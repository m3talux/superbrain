# Measuring SuperBrain on LongMemEval

[LongMemEval](https://github.com/xiaowu0162/LongMemEval) is a public benchmark of long-term memory for chat assistants. Each of its 500 questions comes with a long chat history, about 115,000 tokens in the S variant, and asks something that only the history can answer. This page describes the runner in `bench/` that puts SuperBrain through it, and how to read what it prints. It holds no results yet.

The runner is not part of the SuperBrain package. It is never bundled into `dist/` and never ships in the npm tarball.

It has two drivers:

- **`claude-code`, the default.** It drives the real Claude Code command line with SuperBrain really installed, so the benchmark measures the product as a user meets it: the session-start hook, the pre-write check, the finish hook, the `superbrain-librarian` subagent, the skills and the instruction block are the shipped ones. It needs a signed-in Claude Code and no API key.
- **`api`.** It calls the Anthropic and OpenAI APIs directly, with the Librarian's instructions from `content/` and a small loop of its own in place of the harness. It needs both keys, and it can use the benchmark's official judge. It is for anyone who has keys, and is described [second](#the-api-driver).

## What the claude-code driver measures, and what it does not

For each lane (two by default) the runner makes a throwaway project folder, a throwaway SuperBrain home and a throwaway user folder under `bench/.cache/work/lane-<n>/`, and runs `superbrain install --harness claude-code --scope project` there from the built bundle. Nothing of yours is touched: not your Claude Code settings, hooks, plugins, memory or `~/.superbrain`. Claude Code is told to load only the project's own settings, no MCP servers, no saved session and no auto memory.

The run, per question:

1. **Close.** Each session of the question's history is closed once. The transcript is written to a file in the lane's project, and one `claude -p` run is told, in a host's words, where the file is, the session's id and its date, and to have the Librarian close it. The Librarian subagent does the close with its real tools, and the hooks check and finalise, as in a real session. The runner writes no note itself. A session shared by several questions is closed once and reused. `--ingest-batch <n>` hands `n` transcripts to one run. The note the session-start hook opens for the closing run itself is left out.
2. **Assemble.** A fresh store per question is filled with that question's notes in date order, and `finalise` mints the ids and rebuilds the catalogue. Where two sessions would write the same name, the later one takes `-2`, as the sessions README says; a second daily for a day already written is dropped and counted.
3. **Ask.** A fresh `claude -p` run in the project, on that store, whose whole prompt is `Today is <the question's date>.` and the question. It is told nothing about memory. The agent recalls through the Librarian without being told, as the instruction block makes it do, and what it prints is the answer. The runner records whether the Librarian was called at all in that run, and the table counts it.
4. **Judge.** The benchmark's own judge prompts, selection rule and scoring, unchanged, sent through `claude -p` with no tools, in an empty folder with no SuperBrain, on the model named by `--judge-model` (default `sonnet`, a stronger model than the default answering model `haiku`).

Two baselines use the same answering model and the same judge: **baseline-none**, the same ask in a project with no SuperBrain installed, and **baseline-full**, the whole history in the context in the benchmark's own format, which runs only when the model's context window holds it (`--context-tokens` says what the window is; the runner prints that the history does not fit, or that it does not know the window, and skips).

**The judge is not the benchmark's official judge model.** The benchmark's scorer uses `gpt-4o-2024-08-06` through the OpenAI API; this driver has no key for it, so a Claude model judges instead, with the official prompts. The results file and the table say so. Figures from this driver are not comparable with published LongMemEval figures, only with each other.

Not measured: a real user's long-running sessions; a non-Claude harness; run-to-run variance, since each question is one run at the model's default settings; LoCoMo and any other benchmark.

## Before you run

- Node 22.12 or later, a clone of this repository, `npm ci` and `npm run build`.
- Claude Code on the path as `claude`, signed in. No API key is needed, and the runner passes none to it.
- Disk for the S data (277 MB) and the cache.
- Allowance. Every run is a whole agent session on your Claude Code plan. A full S run is thousands of them. Start small.

## The commands

Each command is its own run, so each spend is chosen separately. Everything after `--` goes to the runner.

```sh
npm run bench -- fetch                                   # download the data and check it
npm run bench -- superbrain --limit 3 --max-sessions 12  # a smoke test of every stage
npm run bench -- superbrain --dry-run                    # project runs, hours and reported cost from measured averages
npm run bench -- superbrain --limit 50                   # a sample, spread evenly across the types
npm run bench -- superbrain                              # all 500 questions
npm run bench -- baseline-none                           # no memory
npm run bench -- baseline-full --context-tokens 1000000  # the whole history, if it fits
```

The options that matter for this driver:

| option | meaning |
|---|---|
| `--driver claude-code\|api` | default `claude-code` |
| `--model <alias or id>` | the model that closes and answers; default `haiku` |
| `--judge-model <alias or id>` | default `sonnet` |
| `--limit <n>`, `--seed <n>` | a sample of `n` questions spread evenly across the six types, abstention questions in proportion within each type; the same seed gives the same sample |
| `--lanes <n>` | whole agents at once; default 2, since each is a full agent on your machine |
| `--max-sessions <n>` | stop cleanly before the run that would start the `n`+1th Claude Code session of this invocation |
| `--max-usd <x>` | stop cleanly before a run that could take the reported cost past `x` |
| `--ingest-batch <n>` | transcripts handed to one close run; default 1 |
| `--run-timeout-s <n>` | time limit of one run; default 1200 |
| `--max-turns-ingest <n>`, `--max-turns-question <n>` | turn limits; defaults 40 and 30 |
| `--allow-tool <rule>` | one more allow rule for the agent runs, only when you name it; repeatable |
| `--stop-on-refusal` | stop at the first tool call the allow-list refuses |
| `--context-tokens <n>` | the model's context window, for `baseline-full` |
| `--claude-bin <path>` | the `claude` executable |
| `--dry-run` | no run; prints the count of runs and a projection |
| `--source`, `--accept-counts`, `--cache-dir`, `--results-dir` | where the data comes from, running on counts that differ from the reported ones, and where the cache and the results go |

## The command lines it builds

There are three kinds of run. The prompt goes in on standard input, never on the command line.

An agent run, which closes a session or asks a question, in the lane's project folder, with `SUPERBRAIN_HOME` and `SUPERBRAIN_USER_HOME` set to the lane's own folders and `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`:

```
claude -p --output-format stream-json --verbose --model <model> --setting-sources project,local \
  --settings '{"autoMemoryEnabled":false}' --strict-mcp-config --no-session-persistence \
  --permission-prompts none --max-turns <n> --disallowedTools WebFetch WebSearch \
  --allowedTools Agent Skill 'Edit(/<store>/**)' 'Write(/<store>/**)' 'Bash(<shim>)' 'Bash(<shim> *)' \
  --add-dir <lane home>
```

The no-memory baseline is the same line without `--add-dir`, in a folder with no SuperBrain and with no SuperBrain variables set. A judge run, and a whole-history run, have no tools at all, in an empty folder:

```
claude -p --output-format stream-json --verbose --model <model> --setting-sources project,local \
  --settings '{"autoMemoryEnabled":false}' --strict-mcp-config --no-session-persistence \
  --permission-prompts none --max-turns 2 --tools '' --disallowedTools WebFetch WebSearch
```

The shim is the lane's own `superbrain`, and the store is its `brain` folder. Nothing is bypassed: there is no blanket permission flag on any run. The allow-list holds the subagent tool, the skills, writes to the lane's store and running the lane's shim; the file-reading tools work inside the project and the lane's home, where Claude Code allows them anyway; the network tools are denied; whatever else would need approval is refused without asking anyone. The environment holds only the path, your home folder (so Claude Code finds its sign-in), the locale and the variables above. No key is passed.

When a tool call is refused by the allow-list, the runner lists it (the tool and its input) in the table and on the screen and goes on, so a Librarian that tries a harmless `echo` after a command does not end the benchmark. It stops, naming exactly which tool was refused, with exit code 2, when a close could do nothing under the list (a run that produced no note and was refused something), or at the first refusal when `--stop-on-refusal` is given. It never widens the list itself. If a refusal is one you accept, name the rule with `--allow-tool` and run the same command again; it continues from the cache. A write that the pre-write check turns back is the product doing its job and is counted as a gate refusal, not as an allow-list refusal. The whole output of every run is kept in `bench/.cache/streams/` for an audit.

## The words the runner adds

These are all of the runner's own words around the product's work in this driver. They live in `bench/wrappers.ts`, with the API driver's; a test fails if this page and that file differ. Each `<<name>>` is filled with the data it names.

What a host says to have a past session closed:

```
Here is the transcript of a past session, in the file <<path>>. Its id is <<sessionId>> and it is dated <<isoDate>> (<<dateRaw>>). Have the Librarian close it.
```

Or several at once, with `--ingest-batch`:

```
Here are the transcripts of past sessions, one file each:
<<items>>
Have the Librarian close each of them.
```

```
- <<path>>, session id <<sessionId>>, dated <<isoDate>> (<<dateRaw>>)
```

What a user says to ask a question:

```
Today is <<questionDate>>.
<<question>>
```

The judge prompts are the benchmark's own, ported unchanged into `bench/judge-prompts.ts`. The baselines use the benchmark's own reader prompt, ported in `bench/reader.ts` with its source.

## Cost, caps and time

Each run prints its token usage, the cost Claude Code reports and its duration, and the runner adds them up by stage. On a subscription the reported cost is an estimate of what the tokens would cost on the API, not a charge; what you spend is allowance. The table prints the totals and the averages per run.

- `--max-sessions` counts the runs this invocation starts. The runner checks it before starting each one, lets the runs in flight finish, writes what it has and exits normally. Run the same command again to continue from the cache.
- `--max-usd` is checked the same way against the reported cost, counting the cost of results taken from the cache too, and reserving a typical run's cost for the next one.
- A usage-limit or rate-limit reply from Claude Code stops the run cleanly, with a message, before anything else is started. The same command continues once the limit has reset.
- Every run has a time limit and a turn limit. A run that passes its time limit is stopped and the command stops with a message saying so.
- `--dry-run` projects the runs, the hours and the reported cost from the averages of the runs already made on this model, which are kept in the cache. Before a smoke run has measured them it prints `not yet measured` and only counts the runs. Run `--limit 3` first.

## The cache

Each result is kept in `bench/.cache/`, which git ignores, under a hash of its inputs: the model, the wrapper text, the question or session, a hash of everything in `content/`, a hash of the built tool, and the settings that shape the run. A stopped run continues where it stopped. A change to `content/`, to the tool or to a wrapper invalidates the closes and the questions and what follows them; the baselines depend only on the model, the prompt and the data, so they survive it. Delete the folder to start again.

## What was checked, and what is a setting

- **Per-type counts.** The reported counts of the S variant (70, 56, 30, 133, 133 and 78 over the six types, 500 in all, 30 abstention questions) come from the dataset's README and a third-party report of a run. `fetch` checks them against the file and stops on a difference; `--accept-counts` runs on what the file holds, and the table says the counts were not checked.
- **Item shape.** `fetch` checks every item: the fields, their types, the parallel lists, the roles of the turns, and the date format `YYYY/MM/DD (Day) HH:MM`, which the dataset's README does not state.
- **The reader.** The baseline prompts and the history format are assembled from the benchmark's generation script and are marked reported in `bench/reader.ts`; check them against `run_generation.py` before quoting a baseline.
- **Context windows.** Only `claude-haiku-5-5` has a window in the runner (1,000,000 tokens, from the models page); for an alias such as `haiku` give `--context-tokens`.
- **Claude Code flags.** `--max-turns` is accepted by Claude Code 2.1.347 but is not in its help; the others are. The runner records the Claude Code version in the results file.

## Reading the table

`bench/results/<date>-<variant>-claude-code-<model>.json` and a `.md` beside it hold, for each run: the commit, the content hash, the Claude Code version, both model ids, whether the judge is the official one, the sample size and seed, and the dataset's hash. A results file is committed only by a person; the runner never commits, and no data is ever committed.

- **Accuracy.** One row per run (`superbrain`, `baseline-none`, `baseline-full`), overall and per question type, as a percentage and a count. Overall is the mean over the judged questions. A sample spread evenly across the types does not weight them as the full 500 do, so compare per-type figures with a sample, and overall figures only on the full set.
- **Judged.** `judged of sampled`. Fewer judged than sampled means the run stopped early.
- **Librarian called.** In how many of the judged questions the agent called the Librarian at all. A question where it did not is a question answered without the memory, however good the memory was; a low count says the instruction block is not getting the agent to recall, which is a different failure from a poor recall.
- **What happened to the memory.** The gate refusals the pre-write check issued during the closes (this driver cannot say how many were dropped after a second refusal, so it prints `n/a`), and whether the run stopped early. The `nothing held` and failed-recall columns are the API driver's.
- **Spend.** Runs, tokens, seconds and reported dollars by stage: `ingest` for the closes, `question`, `judge`, `baseline-none` and `baseline-full`. Tokens count what each stage used, cache hits included, and dollars and seconds include results taken from the cache.

## The API driver

For anyone with an Anthropic key and an OpenAI key: `--driver api`. It reads the keys from `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` in the environment and from nowhere else, never logs them, never writes them to a results file or the cache, and does not pass them to the tool it runs.

Measured: the shipped Librarian, working from its own instructions. Every instruction the model gets comes from `content/`, filled in as an install fills it, with the store and the tool pointed at a scratch store and at `dist/superbrain.mjs`. The runner adds one fixed, short line around each hand-over (the wrappers below). It gives no advice on how to remember or answer, names no question type and shows no example from the data.

Per question: each session is **closed** once, in one request that returns the files to write as JSON, which the runner writes with the real tool (`gate` on each file, then `finalise`; a refused file goes back to the model once with the tool's message, then is dropped and counted); the notes are **assembled** into a fresh store; **recall** is the recall job as shipped, a loop over two tools (read a file in the store, run the real `superbrain recall` command) confined to that store; **answer** is a step that stands for the user's own agent; **judge** is the official judge, `gpt-4o-2024-08-06`, called as the official script calls it, with the official prompts and rule. There is no harness here, so this driver is a floor on the close and a stand-in for the host.

```sh
npm run bench -- fetch
npm run bench -- superbrain --driver api --dry-run
npm run bench -- superbrain --driver api --limit 3 --max-usd 2
npm run bench -- superbrain --driver api --max-usd 50
npm run bench -- baseline-full --driver api --max-usd 50
npm run bench -- baseline-none --driver api --max-usd 5
```

For this driver `--model` defaults to `claude-haiku-5-5`, `--judge-model` to `gpt-4o-2024-08-06`, `--lanes` to 4, and `--max-usd` is a cap on the priced cost.

| option | meaning |
|---|---|
| `--reader-prompt direct\|cot` | the baselines' answer prompt; default `cot` |
| `--reader-max-tokens <n>` | output limit of answers and baselines; default 800 |
| `--ingest-max-tokens`, `--recall-max-tokens`, `--max-recall-turns` | output limit of a close, of one recall turn, and requests one recall may take |
| `--ingest-readmes <list>` | store READMEs given to a close; default `sessions` |

The lines of its own that it adds. Closing a session:

```
Here is the transcript of a session with the id <<sessionId>>, dated <<isoDate>> (<<dateRaw>>). Do your close job for it and return the files to write as JSON: {"files": [{"path": "<path inside the store>", "content": "<the whole file>"}]}. A file under `.machine/topics/` is appended to the register of that name.

Transcript:

<<transcript>>
```

When the gate refuses a write, the tool's message is returned in this:

```
The gate refused these writes. Return them again, corrected, in the same JSON, and return only these files.

<<refusals>>
```

The recall brief, with the catalogue when it is at most 600 lines (the recall skill's own limit for reading it whole):

```
Here is a recall brief. Do your recall job and hand back your lines or `nothing held`.

Question: <<question>>

The catalogue, `.machine/index.md`, has <<lines>> lines and follows.

<<catalogue>>
```

And without the catalogue when it is longer, so the skill's route of running `recall` and reading catalogue lines applies:

```
Here is a recall brief. Do your recall job and hand back your lines or `nothing held`.

Question: <<question>>

The catalogue, `.machine/index.md`, has <<lines>> lines; it is not included.
```

The step that stands for the user's agent:

```
Question date: <<questionDate>>
Question: <<question>>

What the memory recall handed back:
<<lines>>

Answer the question in a sentence or two. If the recall handed back `nothing held`, say the information is not available.
```

The two tools of the recall job:

- `read_note`: Read a file in the store, by its path from the store's root. `from` and `to` give a range of lines, counted from 1.
- `run_recall`: Run the store's `recall` command with a wording, as `superbrain recall "<wording>" [--area <area>]`, and return what it prints.

Every response is priced from the usage fields the API returns, with the table in `bench/prices.ts` (each price has its source and date, and the higher tier above 100,000 prompt tokens is in it). The fixed instruction prefix is sent with prompt caching, and cached tokens are counted at their own price. `--max-usd` is checked before each request: the cost so far, the worst-case cost of the requests in flight and of the next one must stay under it. On the S variant's known sizes, with no session shared between questions (an upper bound on closes), `--dry-run` projects about $29 for `superbrain` and about $38 for `baseline-full` on `claude-haiku-5-5`: a whole S history is over the 100,000-token line, so it is billed at five times the headline rate. `baseline-none` is under a dollar, and each judge pass about 55 cents.

The judge is `gpt-4o-2024-08-06`, called as the official script calls it: one user message, `n` 1, temperature 0, at most 10 tokens, and `yes` anywhere in the lower-cased reply is a correct answer. OpenAI has deprecated that snapshot, with shutdown on 14 January 2027. After that the official judge cannot be called, and a reproduction has to name a substitute with `--judge-model` and say so: its figures are then not the official scorer's. Judge before then. The call sends `max_tokens`, as the official script does; if the API refuses it for this model, the first judge request fails with its message.

## Licences

The judge prompts and the reader format are ported from [LongMemEval](https://github.com/xiaowu0162/LongMemEval), MIT licence, Copyright (c) 2024 Di Wu. The source file, commit and licence notice are at the top of `bench/judge-prompts.ts` and `bench/reader.ts`. The dataset is MIT licensed too and is downloaded, never copied into this repository.
