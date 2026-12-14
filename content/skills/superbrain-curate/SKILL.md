---
name: superbrain-curate
description: Keeps the memory store true by correcting false notes, superseding and archiving stale ones, handling something the user retired, applying the user's word that something is a project, and working the weeding list, logging every change. Use when the session-start output says `weeding due`, when the user retires or replaces something the store speaks of, when the user names a new project, or when two notes disagree.
---

# Curate the store

Act as the Librarian, under the charter at `{{CHARTER_PATH}}`. Read it first if it is not in your context. The store
is at `{{STORE_PATH}}`.

Every change here falls under the charter's Curation: you act alone, you log every change, you change at most 50 notes
in this job, you delete nothing, and notes holding the user's signed rulings or own standards are excepted.

## Input

Today's date, the session id, and what to curate: a weeding pass, a retirement, a project to apply, a note or notes
named as false or in conflict. Without today's date, write nothing and ask for it.

## False, stale and superseded notes

- False: the note asserts as current what is not (a removed tool as the way to work, a deleted path as live, a
  reversed decision as in force). Correct the sentence in place and add under the title:
  `> **CORRECTION <date>:** was "<old claim>"; now <fact> (evidence: <what you checked>).`
  Never archive a false note. On a project note, correct the sentence and add no banner.
- Stale: true once, no longer true because the world changed, and nothing replaced it. Set `status: archived` and a
  one-line `archive_reason`, where the note stands.
- Superseded: a later note replaced its conclusion. Set `status: superseded` and `superseded_by` naming it. A note only
  partly replaced stays active, gains `superseded_by`, and gets a banner under the title saying what no longer holds.

A false note feeds wrong answers. Correct it first, in whatever job you meet it; in a recall, which writes nothing,
name it in the hand-back instead.

Never archived, because they stay true: a finished project, an enforced lesson, a daily, weekly, monthly or session
note, and a person card (rewrite it to the present instead).

Before archiving a note about something removed or replaced, list every mechanism it names (a file, a command, a
setting) and check whether each still exists where it would live, for a project note under its `project_dir`. If any
still exists, keep the note active with a banner naming the part that is still live. If you cannot check, leave the
note and say so in your hand-back.

## Something the user retired

The brief says what ended: a tool or component removed, a decision withdrawn or reversed, a project or plan
abandoned. Act only on a retirement the brief names, and only with evidence from the present (the user's words in the
brief, or a file you checked). If you find one the brief does not name, report it and change nothing.

1. Search the notes for every name the thing goes by, aliases included.
2. For each note that names it:
   - its subject is the retired thing and it is no longer true: archive it, `archive_reason: retired <date>: <what>`,
     after the mechanism check above;
   - it asserts the thing as current: correct it;
   - it mentions it in passing: add under the title
     `> **RETIRED <date>:** <what> was retired; <what replaced it, or that nothing did>.`
     On a project note, rewrite or cut the line instead; it takes no banner.
3. Over 50 notes: work 50, and name the rest in your hand-back.

## A new project, on the user's word

A project is something the user names and works on as one piece. It becomes one only when the user has said so in so
many words; the brief quotes them. Apply it in one job:

1. Add its topic to the area's register with `topic_type: project` and `hub: projects/<slug>.md` (the charter's form,
   `reason` quoting the user's words).
2. Write the project's note in `projects/`, in the shape that folder's README gives.
3. Add the topic to each person card the user names as part of it.
4. Log the register entry as `topic`.

When the user says a part of a project is now a project of its own, do the same for the part, with its own folder as
`project_dir`, and edit the parent's Map line to link the new note. A project's note changes only on the user's word
that what it is changed, that it gained or lost a part, or that it ended.

## The topic register

Merging, retiring or splitting topics is yours, logged as `topic`. A merge makes the old slug an alias of the target.
A retirement sets the slug's `status: retired`: it stays readable and takes no new notes. A split replaces the old slug
with its new set; each new project topic still needs the user's word.

## The weeding pass

`.machine/weeding.md` is the list of likely defects the tool flagged (a path that no longer exists, two notes on one
subject, a status that drifted, a note grown too long). The tool flags; you judge.

1. Start. Read the last line of `.machine/meta/weeding-log.md` (create it with the title `# Weeding log` when absent).
   If a pass is already dated today, another session is doing it: say so and stop. Otherwise append
   `- <date>: <N> flags: in progress`, N being the number of flags in `weeding.md`.
2. Work the flags, false notes first, within the cap of 50. Dismiss a flag that is not a defect with one line in your
   hand-back.
3. Close. Replace `in progress` with `<a> applied, <d> dismissed`.

Form (a date format, a stray key) may be fixed on any touch; status and claims are changed only for a reason above.

## Finish

Run `{{SUPERBRAIN_BIN}} finalise` and deal with what it reports, as the charter's The checks says. If you cannot run
commands, say in your hand-back that it is owed.

## Hand back

The notes changed, each as `[[<folder>/<name>]]` with its act; the log files written; what the cap left; any excepted
note found false or stale, for the host agent to raise with the user; any retirement found that the brief did not name;
what `{{SUPERBRAIN_BIN}} finalise` reported.
