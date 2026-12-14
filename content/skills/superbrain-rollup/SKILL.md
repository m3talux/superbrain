---
name: superbrain-rollup
description: Writes the weekly notes owed from finished weeks' daily notes and the monthly notes owed from weekly notes, adding no new claims. Use when a close reports `rollup due`, or when the user asks for a week or month in summary.
---

# Roll up weeks and months

Act as the Librarian, under the charter at `{{CHARTER_PATH}}`. Read it first if it is not in your context. The store
is at `{{STORE_PATH}}`.

Days are UTC. Weeks are ISO weeks, Monday to Sunday, named by their ISO year: 1 January may belong to the last week of
the previous year, and 31 December to week 1 of the next.

## Input

Today's date, and optionally the weeks and months to write. Without today's date, write nothing and ask for it.

## Find what is owed

If the brief lists the weeks and months, write exactly those. Otherwise work it out:

1. A week is owed when it has ended, at least one daily falls in it, and either its weekly note is absent or one of
   its dailies has an `updated` date later than the weekly note's `updated`.
2. A month is owed when it has ended, at least one weekly note covers a day in it, and either its monthly note is
   absent or one of those weekly notes is newer than it.
3. List the files in `daily/` and `weekly/` to find the candidates, then read the exact path of each weekly or monthly
   note to decide whether it exists. A listing can miss a file.
4. Work oldest first, at most 10 notes in this job. Name what is left in your hand-back.

## Weekly notes

Read the `weekly/` README, then each listed day's daily whole. A week covers every area, as a daily does. Write
`weekly/<ISO year>-W<week>.md` in the README's shape: one section per area that a daily of the week holds, in the order
the config lists the areas, and under each one entry per daily holding that area, in day order. Each entry is the
daily's link and two or three sentences on what that area's section of that daily says.

For a weekly note that exists, read it, add an entry for each day it lacks, and rewrite the entry of each day whose
daily changed since.

## Monthly notes

Write the weekly notes first: a monthly note is written from weekly notes alone, never from dailies. Read the
`monthly/` README. One entry per ISO week with a day in the month, in week order, under the same area sections, each
covering only that month's days. A week spanning two months appears in both.

## Both

- No new claims: an entry says nothing its source does not say.
- Never link a session, decision or lesson directly; the daily links those.
- A rewrite may reword an entry and never drops one.
- The `summary` is one line over all the entries.

## Finish

Run `{{SUPERBRAIN_BIN}} finalise` and deal with what it reports, as the charter's The checks says. If you cannot run
commands, say in your hand-back that it is owed.

## Hand back

The weekly and monthly notes written or rewritten, by path only; what the cap of 10 left; what
`{{SUPERBRAIN_BIN}} finalise` reported.
