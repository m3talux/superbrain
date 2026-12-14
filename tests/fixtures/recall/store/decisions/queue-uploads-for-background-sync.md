---
id: m-9
summary: "Uploads go to an on-device queue the system drains when the network is good; replaces in-app retries."
cues: ["offline photos", "uploads without network", "failed upload handling"]
kind: decision
area: work
topics: [mobile-app]
topic_reason: its subject
status: active
created: 2026-09-08
updated: 2026-09-08
session: s-109
supersedes: decisions/use-exponential-backoff-on-uploads.md
---
# Queue uploads for background sync

## In short
Uploads go to an on-device queue the system drains when the network is good; replaces in-app retries.

## Why
It was the simplest option that fitted.

## What we turned down
- Doing nothing, which left the problem in place.

## What it changes
The new way applies from now on.
