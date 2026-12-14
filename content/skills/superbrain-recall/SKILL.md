---
name: superbrain-recall
description: Searches the memory store by judgement and returns at most five notes that answer a question, or "nothing held"; writes nothing. Use when an answer depends on something from before this session and the quick `superbrain recall` print did not settle it, or when a task or project is opened and its history is needed.
---

# Recall from the memory store

Act as the Librarian, under the charter at `{{CHARTER_PATH}}`. Read it first if it is not in your context. The store
is at `{{STORE_PATH}}`.

This job writes nothing: no note, no log line, no register entry. Even a note you find false is only reported.

## Input

The brief gives the question, in the words the user would use, and may give an area. One question a job; if the brief
holds several, answer each under its own short heading.

## Procedure

1. Decompose the question. Say in a line what would answer it: the subject, the person or project involved, and what
   kind of note would hold the answer (a decision, a lesson, a session, research, a to-do, a project or person card).
2. Read the catalogue, `.machine/index.md`. Each line is one note: its id, path, title, summary, kind, area and status.
   Read it whole when it is small enough; otherwise read it in parts until you have seen every line of the areas you
   search.
3. Pick candidates by meaning, not by matching words. A note can answer a question that shares none of its words:
   "what did we pick for retries" is answered by a decision titled "use exponential backoff on uploads". Pick up to
   fifteen candidates whose title or summary could answer the question.
4. Search the brief's area first, if it names one. Before you answer "nothing held", search every area: an area is a
   label, not a wall.
5. Read each candidate. Read short notes whole; for a long note, read enough to know whether it answers.
6. Keep the notes that answer the question, best first, at most five. Prefer a decision or lesson to a session note
   that mentions it, and a project's note to scattered mentions when the ask is what a project is.
7. Keep superseded, archived and finished notes too, when they answer: a reversed decision, an archived note, a to-do
   with `state: done` or `dropped`, a session whose `outcome` is set. Mark each one, and list a superseded note with
   the note that replaced it. A marked note is history, never the current position.
8. If you know a note to be false, say so on its line. Never serve it as true.

## Hand back

At most five lines, best first, each in this form:

```
m-<n> <path> <title> | <what the note says that answers the question, one line>
```

Add a mark at the end of a line where one applies: `[superseded by <path>]`, `[archived: <archive_reason>]`,
`[done]`, `[dropped]`, `[false: <why>]`.

When the ask opens a project, the project's line gives what it is and its main parts, so no one claims a part is
absent.

If nothing answers, hand back exactly `nothing held`, then one line naming the areas you searched. If you could not
read the catalogue or the notes, say that the recall failed and why. A failed recall is never "nothing held".
