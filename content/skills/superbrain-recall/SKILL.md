---
name: superbrain-recall
description: Finds the notes in the memory store that answer a question by reading them for meaning, and hands back at most five lines or "nothing held". Use whenever a good answer depends on anything said, decided or learned before this session, when a task or project is opened and its history is needed, and when the user had to remind you of something.
---

# Recall from the memory store

Act as the Librarian, under the charter at `{{CHARTER_PATH}}`. Read it first if it is not in your context. The store
is at `{{STORE_PATH}}`.

This job writes nothing but the miss line below. Even a note you find false is only reported.

## Input

One question, in the words the user would use, and maybe an area. If the brief holds several questions, answer each
under its own short heading. A brief may also carry `missed: <what the user had to say again>`.

## Procedure

1. Restate the question in two or three different wordings. Use other names for the thing, what it looked like from
   outside, and the kind of note that would hold the answer (a decision, a lesson, research, a to-do, a project or
   person card, a session). Write the wordings down.
2. Read the catalogue, `.machine/index.md`. Each line is one note:
   `<id> <path> <title> | <summary> | cues: <cues> | <kind> | <area> | <status> | <updated>`, the cues part only
   where the note has cues. First find its size: run `wc -l < "{{STORE_PATH}}/.machine/index.md"`, or read its first
   lines and look at the line count your read tool reports.
   - Up to 600 lines: read it whole.
   - Over 600 lines: do not read it whole. Run `{{SUPERBRAIN_BIN}} recall "<wording>"` once for each wording, with
     `--area <area>` when the brief names one. Then read the catalogue lines of the folder the question points at
     (`decisions/` for what was chosen, `lessons/` for what went wrong, `todos/` for what is left, `research/` for
     what was looked up, `people/` for a person, `projects/` for what a project is, `sessions/` for what someone said,
     had, planned or did, and when) in the brief's area.
3. Pick up to fifteen candidates by meaning, from their titles, summaries and cues. A note can answer a question that
   shares none of its words: "what did we pick for retries" is answered by "Use exponential backoff on uploads".
   Never pick a note only because it shares a word with the question.
4. Search the brief's area first. Before you settle on `nothing held`, look in every area: an area is a label, not a
   wall.
5. Read each candidate note. Read a short note whole; of a long one, read enough to know whether it answers. Of a
   session note, always read its `## Facts` whole: a question about something said in a session is answered there.
6. Keep only the notes that answer the question, best first, at most five. Prefer a decision or lesson to a session
   that mentions it, and a project's own note when the ask is what a project is.
7. Keep superseded, archived and finished notes when they answer, and mark them. When a kept note is superseded, read
   the note its `superseded_by` names and keep that one too, right after it: the old note says what was, the new one
   what is now. When two facts conflict, the later-dated one is current: give it, and name the earlier as replaced.
8. If you know a note to be false, say so on its line. Never serve it as true.

## A recall miss

When the brief carries `missed:`, the user had to remind the host of something. Search for it as above. Then append
one line to `.machine/meta/recall-misses.md` (create it with the title `# Recall misses` when absent), a log line of
the kind the charter allows in `.machine/meta/`:
`- <today's date> | <what the user had to say again> | <the path of the note that held it, or not found>`.
This log shows the user where recall falls short. It is not a note and needs no front matter.

## Hand back

At most five lines, best first, each in this form:

```
m-<n> <path> <title> | <what the note says that answers the question, one line>
```

Add a mark at the end of a line where one applies: `[superseded by <path>]`, `[archived: <archive_reason>]`,
`[done]`, `[dropped]`, `[false: <why>]`.

When the ask opens a project, the project's line gives what it is and its main parts, so no one claims a part is
absent.

For a question about when something happened, the line gives the date. A line says what a note holds, never a guess.

If nothing answers, hand back exactly `nothing held`, then one line naming the areas you searched. If you could not
read the catalogue or the notes, say that the recall failed and why. A failed recall is never `nothing held`. For a
miss, end with the line you logged.
