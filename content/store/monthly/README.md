# monthly

## What this folder is for

One note per calendar month, written from that month's weekly notes, saying in a few sentences per week what each area's
weekly entries say.

## What does not belong here

Anything taken from a daily directly (a monthly note is written from weekly notes alone); any claim its weekly notes do
not make; a direct link to a daily, session, decision or lesson; a month not yet finished.

## How a note is named

`<year>-<month>.md`, the month two digits: `2026-03.md`.

## The template

```
---
summary: <one line over all its entries>
kind: monthly
area: [personal, work]
status: active
created: <date>
updated: <date>
---
# <Month> <year>

## Personal
- [[weekly/<ISO year>-W<week>]], <the days of this month it covers>: <two or three sentences on what that weekly note's Personal entries for those days say>

## Work
- [[weekly/<ISO year>-W<week>]], <the days of this month it covers>: <two or three sentences>
```

The same area sections as a weekly note. Under each, one entry per ISO week with a day in the month, in week order. A
week spanning two months appears in both, each entry covering only its own month's days.

## The fields

- `id`: `m-<n>`, minted by `superbrain finalise`, never changed or reused.
- `summary`: one line over all its entries.
- `kind`: `monthly`.
- `owner`: only when the store's config names one.
- `area`: a list of the areas of its sections, in the order they open.
- `status`: `active`.
- `created`, `updated`: ISO dates.

No `topics`, no `cues` and no `session`.

## Who writes it, and when

The Librarian, in the rollup job, after the month ends and its weekly notes are written. A rewrite adds or rewrites the
entry of each listed week and never drops one. A monthly note is never archived.
