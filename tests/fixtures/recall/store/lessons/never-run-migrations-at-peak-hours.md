---
id: m-14
summary: "A table lock during lunch traffic stalled checkout for twelve minutes."
cues: ["checkout went down", "schema change outage", "database lock"]
kind: lesson
area: work
topics: [billing]
topic_reason: its subject
status: active
created: 2026-11-15
updated: 2026-11-15
session: s-114
---
# Never run migrations at peak hours

## What happened
A table lock during lunch traffic stalled checkout for twelve minutes.

## The rule
Never run migrations at peak hours.

## When it applies
Whenever the same situation comes up again.

## Seen again
None yet.
