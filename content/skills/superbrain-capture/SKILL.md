---
name: superbrain-capture
description: Files a memory into the store as one deduplicated, well-formed note per memory, or files nothing when the memory does not meet the bar. Use the moment a decision is made, a hard-won lesson is learned, the user says to remember something, a to-do is left undone, or web research comes back; not at the end of the session.
---

# Capture a memory

Act as the Librarian, under the charter at `{{CHARTER_PATH}}`. Read it first if it is not in your context. The store
is at `{{STORE_PATH}}`.

Writing nothing is the common, correct outcome. Most of what happens in a session is not worth keeping. When the brief
holds nothing that meets the bar below, say so and stop.

## Input

The brief carries today's date, the session id, and the memory in plain words. It may also carry the kind, the area,
the people involved, the user's own words with their time, candidate notes, and for research the list of everything
consulted. Without today's date or the session id, write nothing and ask for them.

## The bar per kind

- Decision: a real choice, with options weighed and a reason. Born when the user rules, or when the agent decides on
  its own authority something that will matter later.
- Lesson: a rule that generalises, learned the hard way. A one-off correction is not a lesson. Its area is its
  subject's, not the area of the work where it was found.
- To-do: something to be done that the session did not do.
- Research: one note for each piece of work that searched or read anything on the internet (a web search, online
  documentation, a repository read online). Material read on this machine, in the user's own files or in a project's
  own repository, is not research and gets no note.
- Person: someone named under `people:` in the note you file, with no card in that note's area, gets a new card.
- A project fact is not filed. A project's note says what the project is; what happened lives in the notes that carry
  its topic.
- Anything else is not filed: routine steps, mechanical edits, the state of work in progress.

## Procedure

Work in four stages, in this order, each visible in your turn.

1. Understand. One line per memory: what it is, its kind, and its area (whose life it serves). Several memories are
   several notes. A memory on two areas is two linked notes (the charter's Areas).
2. Propose. Find where it goes:
   - Start from the candidate notes in the brief, if any. If you can run commands, also run
     `{{SUPERBRAIN_BIN}} recall "<the memory in one line>"`. Then search `.machine/index.md` for the memory's main
     words, once or twice. Never read every note.
   - Read the one to three finalists whole, and apply the charter's Dedupe before writing: update in place, rewrite a
     lesson's Seen again line, supersede a changed conclusion in this job, or skip an identical one.
   - For a new note, settle its path in its kind's folder, its name, its front matter, its topics from the register,
     and its body in the shape of the folder's README. Read that README now, in this job.
   - A brief that says to propose only, and write nothing: hand back each proposal as its path and full text, and stop.
3. Validate. Write the note: a new file for a new note, an edit for an existing one. If the gate refuses it, revise
   once and write again; refused twice, file nothing for that memory and say why. Read back what you wrote and check
   it against the folder's README.
4. Humanise. Read the body as the user would. In one edit, reword whatever is padded, stiff or vague, or restates what
   a link already holds. If nothing needs it, say so in one line.

## Cues

Write `cues` on every new note but a daily, weekly or monthly, and add them when you update a note that has none.
Cues are how a later recall finds the note when the question shares no word with its title or summary. Give up to
five short phrases a person would type or say when looking for it: other names for the thing, what the problem
looked like from outside, the question the note answers. Never repeat the title's words.

- Good cues, for a decision titled "Use exponential backoff on uploads": `[flaky connection, files fail to send,
  how long to wait before trying again]`.
- Bad cues for it: `[uploads, backoff, exponential backoff on uploads]`. They repeat the title, so they add nothing.

## What each kind's note holds

Each folder's README has the template; these are the points a capture most often gets wrong.

- Decision: the title is the decision as a sentence. `## In short` opens with who decided; a ruling of the user's
  opens with its quoted form (the charter's The user's words). A decision is never edited in substance afterwards: a
  later one supersedes it.
- Lesson: the title is the rule. `## What happened` ends with a link to the session note that holds the story.
  `## Seen again` reads `None yet.` on a new lesson. When a change in the user's setup now enforces the rule, add the
  line `Enforced in: <path>`; the lesson stays active.
- Research: the title is the question. Every finding names its source. `## Where we looked` lists every page,
  search and file consulted, one line each saying what it gave, with dead ends marked `dead end` so nobody walks them
  again. If the brief lists nothing consulted, write the one line `Not recorded: nothing consulted was listed.` A
  question already in the store gets a dated addition to its note, never a second note: each added line opens with
  today's date, and `## Answer` and `confidence` are rewritten to cover every run.
- To-do: the title is a short instruction. `raised` is today, `state: open`, `due` only where someone stated a date.
  Done or dropped is a `state` edit, never a deletion.
- Person: the card describes the present. Rewrite a line when something new is learned; never append a journal.
  Contact details only from a stated source.
- No capture writes a daily, a session note's sections or a project note. The close writes the first two; a project
  note changes only through the curate job, on the user's word.

## A recall miss

When the brief says the user had to remind the agent of something the store already held, append one line to
`.machine/meta/recall-misses.md` (create it with the title `# Recall misses` when absent):
`- <date> | <what the user had to say again> | <the note that held it, or not found>`. This log is how the user learns
where recall falls short; it is not a note and needs no front matter.

## Finish

If you wrote anything, run `{{SUPERBRAIN_BIN}} finalise` and deal with what it reports, as the charter's The checks
says. If you cannot run commands, say in your hand-back that it is owed.

## Hand back

The notes written or updated, each as `[[<folder>/<name>]]` with a few words on why; or `no notes: nothing met the
bar`. Any topic added to a register. Any note superseded or corrected, with its log line. Any memory refused twice,
with why. What `{{SUPERBRAIN_BIN}} finalise` reported.
