---
id: m-1
summary: "Ledger rows live in Postgres, not the document store, because refunds need transactions."
cues: ["where invoices get stored", "database for payments", "why not mongo for money"]
kind: decision
area: work
topics: [billing]
topic_reason: its subject
status: active
created: 2026-10-08
updated: 2026-10-08
session: s-101
---
# Use Postgres for the billing ledger

## In short
Ledger rows live in Postgres, not the document store, because refunds need transactions.

## Why
It was the simplest option that fitted.

## What we turned down
- Doing nothing, which left the problem in place.

## What it changes
The new way applies from now on.
