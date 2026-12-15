/*
 * The reader format of the LongMemEval baselines, as its generation script builds it.
 *
 * Source: https://raw.githubusercontent.com/xiaowu0162/LongMemEval/main/src/generation/run_generation.py (prepare_prompt),
 * main at 9e0b455f4ef0e2ab8f2e582289761153549043fc, MIT licence, Copyright (c) 2024 Di Wu.
 * The strings below were assembled from line-by-line quotations of that file, not from a copy of the whole file, so
 * they are REPORTED and have not been checked against a download. Check them against the source before relying on a
 * baseline figure.
 *
 * The history is the session list in `json` format, which the README recommends: sessions sorted by their date
 * string, numbered from 1, each as `### Session N:` with its raw date and its turns written by Python's json.dumps.
 * The reader gets one user message, no system message.
 */

import type { Item } from "./dataset.js";

export const READER_TEMPLATES = {
  direct: "I will give you several history chats between you and a user. Please answer the question based on the relevant chat history.\n\n\nHistory Chats:\n\n<<history>>\n\nCurrent Date: <<date>>\nQuestion: <<question>>\nAnswer:",
  cot: "I will give you several history chats between you and a user. Please answer the question based on the relevant chat history. Answer the question step by step: first extract all the relevant information, and then reason over the information to get the answer.\n\n\nHistory Chats:\n\n<<history>>\n\nCurrent Date: <<date>>\nQuestion: <<question>>\nAnswer (step by step):",
};

const ascii = (s: string): string => JSON.stringify(s).replace(/[\u007f-￿]/g, (c) => (c === "\u007f" ? c : `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`));

export function pyJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(pyJson).join(", ")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value).map(([k, v]) => `${ascii(k)}: ${pyJson(v)}`).join(", ")}}`;
  return typeof value === "string" ? ascii(value) : JSON.stringify(value);
}

export function historyString(item: Item): string {
  const chunks = item.haystack_dates.map((date, i) => ({ date, turns: item.haystack_sessions[i].map(({ role, content }) => ({ role, content })) }));
  chunks.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return chunks.map((c, i) => `\n### Session ${i + 1}:\nSession Date: ${c.date}\nSession Content:\n\n${pyJson(c.turns)}\n`).join("");
}

export function readerPrompt(history: string, item: Pick<Item, "question" | "question_date">, mode: "direct" | "cot"): string {
  const parts = READER_TEMPLATES[mode].split(/<<(?:history|date|question)>>/);
  return `${parts[0]}${history}${parts[1]}${item.question_date}${parts[2]}${item.question}${parts[3]}`;
}
