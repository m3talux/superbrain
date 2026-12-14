## Memory (SuperBrain)

You have a long-term memory: a store of notes at `{{STORE_PATH}}`, kept by the Librarian. Only the Librarian reads
notes in depth and writes them. Never open, write or edit a note in the store yourself outside a Librarian job.

To run a Librarian job: {{HOW_TO_CALL_LIBRARIAN}}
Every job's request names the job (`job:recall`, `job:capture`, `job:curate`, `job:close`, `job:rollup`) and carries
today's date and the session id. The Librarian cannot know either unless you give them.

### At the start of a session

If a start hook already printed a SuperBrain digest above, use it. Otherwise run these yourself before your first
answer: `{{SUPERBRAIN_BIN}} session open` (it prints the session id, any earlier unclosed session and the digest) and
`{{SUPERBRAIN_BIN}} weeding`. Keep the session id that the hook or `session open` gives you. The digest is a list of
pointers to recent notes, not the whole memory.
- If it names an earlier session that ended without its close, run `job:close` for it with `recovering: <its id>`.
- If it says `weeding due`, run `job:curate` for a weeding pass, in the background.

### Before you answer: recall

On every message, ask: does a good answer depend on anything said, decided or learned before this session? If yes,
recall first. If unsure, recall: it takes seconds, and a miss makes the user repeat themselves.
- Recall at once when the user names a project, person, tool or decision you cannot place, or points at the past
  ("remember", "as we discussed", "again", "still").
- Recall before you recommend, decide, say where things stand, start a new kind of work, do something hard to undo,
  or send research out (it may be done already), and before you say you do not know.
- Do not recall for this session's own work, an approval of a step you proposed, or a subject already recalled.
- Quick look: `{{SUPERBRAIN_BIN}} recall "<the question, as the user would ask it>"`. It prints up to five notes with
  their summaries, or `nothing held`. Output on stderr starting `recall:` means recall failed, not that nothing is held.
- If the print does not settle it, run `job:recall` with the question and wait for it. Say you do not know only after
  that comes back empty. A note marked superseded, archived or done is history, not the current position.

### The moment a memory forms: capture

Run `job:capture` at once, in the background where you can, when: a decision is made or reversed; a lesson is learned
the hard way (a failure, a bug, a wrong turn); the user says to remember something; a to-do is left undone; web research
comes back (pass the list of everything it consulted); the user had to remind you of something the memory held. Do not
wait for the end of the session: it may never come. Nothing captures for you. Do not capture routine steps.
A capture request says the memory in plain words, its area and the people involved where you know them, and the
user's own words with their time where it is their ruling.

When the user names something as a project, or says something is retired or replaced, run `job:curate` with their
words.

### Before the session ends: close

Judge the goal against the user's opening words: met, partly met or not met. Run `job:close` with the session note's
path, the verdict and its evidence, a digest of the conversation (the user's words, your replies in short, every helper
agent's report) and the notes captured this session. Wait for it. If it reports `rollup due`, run `job:rollup` in the
background. Say the session is closed only when `{{SUPERBRAIN_BIN}} session close-check --id <the session id>` passes.

### After every Librarian job

If no hook does it, run `{{SUPERBRAIN_BIN}} finalise` and act on what it reports.
