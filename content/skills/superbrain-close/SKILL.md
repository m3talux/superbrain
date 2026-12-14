---
name: superbrain-close
description: Closes a session's record by filing any decision, lesson, to-do or research the session failed to capture, writing the session note from the conversation, and adding the session's one line to the day's daily note. Use once at the end of every session before it ends, and for an earlier session that ended without its close.
---

# Close a session

Act as the Librarian, under the charter at `{{CHARTER_PATH}}`. Read it first if it is not in your context. The store
is at `{{STORE_PATH}}`.

## Input

- Today's date, and the session id.
- The session note's path, as `{{SUPERBRAIN_BIN}} session open` reported it.
- The verdict on the session's goal: `met`, `partly met` or `not met`, with its evidence.
- A digest of the conversation: the user's words (quoted, with times where known), the agent's replies in short, and
  every helper agent's report. When the host agent does this job itself, the conversation in its context is the
  digest.
- The notes already written this session.
- Optionally `recovering: <session id>`: this close is for an earlier session that ended without one.

A brief with no verdict and a `recovering:` line is a recovery. Without today's date or the session id, write nothing
and ask for them.

## The rule that governs this job

The conversation outranks any account of it. A brief, a recap or an earlier summary is an account. Where it and the
user's words, the agent's replies to the user or a helper's report differ, write from those. Give a finding to whoever
made it, in the strength they gave it: "I could not prove it" is never written as "never".

## Procedure

1. Read the digest whole before you write anything. Then read the session note, the notes it lists, and the day's
   daily. Read nothing else beyond the candidates the backstop below needs to dedupe against.
2. Judge the area on what the session did, not where it was opened. A session touching two areas takes the narrowest
   (the charter's Areas). Every daily you write below is written under that area.
3. The backstop. Check the decisions, the things that went wrong, and the user's quoted words in the digest against the
   notes already written. File any decision, lesson, to-do or research that is missing, in the capture skill's shapes
   and under its bar. A note counts as filed only once you have read it on disk; a link in a report is not the note.
   Memories should have been captured when they formed; this step catches what slipped through, so the session note
   never links a note that does not exist. In a recovery, every note you file from that conversation carries the recovered
   session's id in `session`.
4. The session note. If no note exists at the path (the session was never opened), create it in `sessions/` from the
   folder's template, named from the session's label, with `outcome: open`. Then write each section whole from the
   digest, one edit each, in the shape the `sessions/` README gives. The session note says what the session did and
   links where each fact lives; it never restates a decision or lesson it links. A section the conversation has
   nothing for reads `None in the conversation.`; one the digest could not establish reads `Not recorded: <why>.`;
   never a bare `None.`. Never copy a key, token or password.
5. For later: every to-do raised and not done gets a line with its to-do note's link. File as a to-do note any not yet
   filed.
6. Written to memory: every note this session filed, the backstop's included, each as its link and a line on why.
   Leave out session notes and dailies. A report that read only local files or a project's own repository gets no
   research note; say so in one line instead.
7. The daily. For each day (UTC) the session was open, its daily is `daily/<YYYY-MM-DD>.md`. Read that folder's
   README. If the daily is absent, create it from the template. Add this session's entry under its area's section, in
   one edit, removing nothing: one line, `- [[sessions/<name>]], <outcome>, <area>: <what it did>`, at most 200
   characters outside the link. A day with no section of this area yet gains it, in the order the config lists the
   areas, and the area joins the daily's `area` list in the same edit. Rewrite the area's opening line and the daily's
   `summary` to cover the day so far. Never edit another session's entry. A second close of the same session edits its
   own entry to match.
8. Last of all, in one edit of the session note: `topics` and `topic_reason` from the area's register, `part` for
   each part of a project the session worked in, `outcome`, and Goal's last line giving the outcome and its evidence.
   In the session's own close the outcome is the brief's verdict. In a recovery it is a verdict the digest shows the
   agent gave the user, with the user's reply and its time; where there is none, `ended unclosed`, and the TLDR's last
   line reads `Recovered on <date> by session <first 8 characters of your session id>; the session's own close did not
   finish it.` Never set the outcome earlier: a run that stops before this step leaves the note `open`, so the record
   shows it is owed.
9. Check whether a rollup is owed: take the ISO week before today's. If any daily falls in that week, read the exact
   path `weekly/<ISO year>-W<week>.md`. If it is absent, say `rollup due` in your hand-back.

## Finish

Run `{{SUPERBRAIN_BIN}} finalise` and deal with what it reports, as the charter's The checks says. Then run
`{{SUPERBRAIN_BIN}} session close-check --id <id>` and report its result, `<id>` being the closed session's id (the
`recovering:` id in a recovery). If you cannot run commands, say in
your hand-back that both are owed.

## Hand back

The area judged and why; the notes filed or updated; how many decisions, lessons, to-dos and research notes the
backstop filed that the session had missed; the dailies written; any item refused twice; `rollup due` when it is;
what `finalise` and `session close-check` reported. The session note's TLDR, word for word, so the host can give it to
the user.
