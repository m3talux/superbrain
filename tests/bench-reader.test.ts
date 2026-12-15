import { describe, expect, it } from "vitest";
import type { Item } from "../bench/dataset.js";
import { historyString, pyJson, readerPrompt } from "../bench/reader.js";

const item = {
  question: "What is it?",
  question_date: "2023/06/20 (Tue) 08:00",
  haystack_dates: ["2023/06/10 (Sat) 09:00", "2023/05/20 (Sat) 02:21"],
  haystack_sessions: [
    [{ role: "user", content: "later one" }],
    [
      { role: "user", content: "café \"quoted\"", has_answer: true },
      { role: "assistant", content: "ok" },
    ],
  ],
} as unknown as Item;

describe("official reader format", () => {
  it("writes JSON the way Python's json.dumps does: spaces after separators and ASCII escapes", () => {
    expect(pyJson([{ role: "user", content: "café \"q\" 😀\n" }, { a: [], b: {} }])).toBe('[{"role": "user", "content": "caf\\u00e9 \\"q\\" \\ud83d\\ude00\\n"}, {"a": [], "b": {}}]');
  });

  it("lists the sessions oldest first by their date string, numbered from 1, without the has_answer flag", () => {
    expect(historyString(item)).toBe(
      "\n### Session 1:\nSession Date: 2023/05/20 (Sat) 02:21\nSession Content:\n" +
        '\n[{"role": "user", "content": "caf\\u00e9 \\"quoted\\""}, {"role": "assistant", "content": "ok"}]\n' +
        "\n### Session 2:\nSession Date: 2023/06/10 (Sat) 09:00\nSession Content:\n" +
        '\n[{"role": "user", "content": "later one"}]\n',
    );
  });

  it("fills the chain-of-note template with the history, the question date and the question", () => {
    expect(readerPrompt("H", item, "cot")).toBe(
      "I will give you several history chats between you and a user. Please answer the question based on the relevant chat history. Answer the question step by step: first extract all the relevant information, and then reason over the information to get the answer.\n\n\nHistory Chats:\n\nH\n\nCurrent Date: 2023/06/20 (Tue) 08:00\nQuestion: What is it?\nAnswer (step by step):",
    );
  });

  it("fills the direct template", () => {
    expect(readerPrompt("H", item, "direct")).toBe(
      "I will give you several history chats between you and a user. Please answer the question based on the relevant chat history.\n\n\nHistory Chats:\n\nH\n\nCurrent Date: 2023/06/20 (Tue) 08:00\nQuestion: What is it?\nAnswer:",
    );
  });

  it("does not expand dollar sequences in the history", () => {
    expect(readerPrompt("cost $& $1", item, "direct")).toContain("History Chats:\n\ncost $& $1\n\nCurrent Date");
  });
});
