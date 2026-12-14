---
id: m-8
summary: "Photo uploads retry with a doubling wait, up to five tries."
cues: ["flaky connection", "files fail to send", "how long to wait before trying again"]
kind: decision
area: work
topics: [mobile-app]
topic_reason: its subject
status: superseded
superseded_by: decisions/queue-uploads-for-background-sync.md
created: 2026-11-01
updated: 2026-11-01
session: s-108
---
# Use exponential backoff on uploads

## In short
Photo uploads retry with a doubling wait, up to five tries.

## Why
It was the simplest option that fitted.

## What we turned down
- Doing nothing, which left the problem in place.

## What it changes
The new way applies from now on.
