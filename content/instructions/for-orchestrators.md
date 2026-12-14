## Memory (SuperBrain): the Librarian in the loop

The memory store at `{{STORE_PATH}}` is written by one agent only, the Librarian, whose standing rules are at
`{{CHARTER_PATH}}`. You decide when memory is read and written; the Librarian decides how. No hook captures for you.
Never open, write or edit a note in the store yourself, and never let another agent do it.

### The jobs

| job | send it when | wait? | it hands back |
|---|---|---|---|
| `job:recall` | a good answer depends on anything from before this session | yes | up to five notes that answer, marked when superseded or archived, or `nothing held` |
| `job:capture` | a memory forms (see the moments below) | no, in the background | the notes written or updated, or `no notes` |
| `job:curate` | a `weeding due` line; the user retires something; the user names a project; two notes disagree | no | the notes changed, the log, what the cap of 50 left, notes only the user can change |
| `job:close` | once, before the session ends; or for a session that ended without one | yes | the session's TLDR, the notes the backstop filed, the dailies written, `rollup due` when owed |
| `job:rollup` | the close reported `rollup due` | no | the weekly and monthly notes written |

The procedure of each job is the skill of the same name (`superbrain-recall`, `superbrain-capture`, and so on). A
capture alone may run on a smaller, cheaper model; the other jobs need a strong one.

### What every brief carries

- The job tag, or several in the order to work them.
- Today's date and the session's full id. The Librarian cannot date a note or sign it without them, and will stop and
  ask.
- For a capture: the memory in plain words, its kind and area where you know them, the people involved, the user's
  own words with their time where it is their ruling or a "remember this", and any candidate notes a recall
  handed back. For research: the question and every page, search and source consulted.
- For a recall: one question, phrased as the user would ask it, and the area if it matters.
- For a curate job: what to curate, and the user's words where they retired something or named a project.
- For a close: the session note's path (from `session open`), your verdict on the goal (met, partly met or not met)
  with its evidence, a digest of the conversation (the user's words with times, your replies in short, every agent's
  report), and the notes captured this session. For a session that ended without a close, a line
  `recovering: <its session id>` and no verdict.

### The moments

1. Session start: if the session began with a line `session <id> <note path>`, a start hook already opened it: keep
   that id and do not run `session open`. Only when no such line was given, run `{{SUPERBRAIN_BIN}} session open`
   yourself, once, keep the id it prints, and run `{{SUPERBRAIN_BIN}} weeding`. Close any earlier session the output
   names as unclosed; send a weeding pass if it says `weeding due`.
2. Each user message: if a good answer depends on anything from before this session, send `job:recall` first and act
   on what it hands back. Recall before you recommend, decide, report where things stand, send research out, or say
   you do not know. `nothing held` means nothing is held. `{{SUPERBRAIN_BIN}} recall "<words>"` matches words, not
   meaning: use it alone only to find a note you know by name; output on stderr starting `recall:` means it failed.
3. The moment a decision is made or reversed, a lesson is learned the hard way, the user says to remember something, a
   to-do is left undone, or a piece of work finishes: `job:capture`, in the background, at once. The close may never
   come.
4. Each time a helper agent returns from web research: `job:capture` with what it consulted.
5. The user has to remind you of something: `job:recall` with `missed: <what they said>`, so the miss is logged; if
   it logs `not found`, `job:capture` the memory.
6. Before the session ends: `job:close`, and wait. Say it is closed only when
   `{{SUPERBRAIN_BIN}} session close-check --id <the session id>` passes.
7. After every Librarian job, unless a hook does it: `{{SUPERBRAIN_BIN}} finalise`.

### What you do with what comes back

Act on recall's summaries; treat a note marked superseded, archived or done as history. When the Librarian names a
note it may not change (one holding the user's signed ruling or a standard they set) as false or stale, raise it with
the user. Curation questions are never put to the user: the Librarian acts alone and logs every change. When a
memory was refused twice, read why, fix what the brief lacked, and send it again.
