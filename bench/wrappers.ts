/*
 * WHY: every line of its own that the runner puts around the product's instructions. Each says only what is being handed
 * over and in what form the result is wanted. Nothing here advises the model on how to remember, search or answer,
 * and nothing mentions the benchmark, a question type or an example. The instructions themselves come from content/.
 */

import { stableHash } from "./cache.js";

export const WRAPPERS = {
  ingest:
    "Here is the transcript of a session with the id <<sessionId>>, dated <<isoDate>> (<<dateRaw>>). Do your close job for it and return the files to write as JSON: " +
    '{"files": [{"path": "<path inside the store>", "content": "<the whole file>"}]}. A file under `.machine/topics/` is appended to the register of that name.\n\nTranscript:\n\n<<transcript>>',

  ingestRefused: "The gate refused these writes. Return them again, corrected, in the same JSON, and return only these files.\n\n<<refusals>>",

  recall: "Here is a recall brief. Do your recall job and hand back your lines or `nothing held`.\n\nQuestion: <<question>>\n\nThe catalogue, `.machine/index.md`, has <<lines>> lines and follows.\n\n<<catalogue>>",

  recallLongCatalogue: "Here is a recall brief. Do your recall job and hand back your lines or `nothing held`.\n\nQuestion: <<question>>\n\nThe catalogue, `.machine/index.md`, has <<lines>> lines; it is not included.",

  answer:
    "Question date: <<questionDate>>\nQuestion: <<question>>\n\nWhat the memory recall handed back:\n<<lines>>\n\nAnswer the question in a sentence or two. If the recall handed back `nothing held`, say the information is not available.",

  hostClose: "Here is the transcript of a past session, in the file <<path>>. Its id is <<sessionId>> and it is dated <<isoDate>> (<<dateRaw>>). Have the Librarian close it.",

  hostCloseMany: "Here are the transcripts of past sessions, one file each:\n<<items>>\nHave the Librarian close each of them.",

  hostCloseItem: "- <<path>>, session id <<sessionId>>, dated <<isoDate>> (<<dateRaw>>)",

  hostQuestion: "Today is <<questionDate>>.\n<<question>>",

  tools: [
    {
      name: "read_note",
      description: "Read a file in the store, by its path from the store's root. `from` and `to` give a range of lines, counted from 1.",
      input_schema: {
        type: "object",
        properties: { path: { type: "string" }, from: { type: "integer" }, to: { type: "integer" } },
        required: ["path"],
      },
    },
    {
      name: "run_recall",
      description: "Run the store's `recall` command with a wording, as `superbrain recall \"<wording>\" [--area <area>]`, and return what it prints.",
      input_schema: {
        type: "object",
        properties: { wording: { type: "string" }, area: { type: "string" } },
        required: ["wording"],
      },
    },
  ],
};

export function render(template: string, values: Record<string, string | number>): string {
  return template.replace(/<<(\w+)>>/g, (_m, name: string) => {
    if (!(name in values)) throw new Error(`the wrapper needs a value for <<${name}>>`);
    return String(values[name]);
  });
}

export const wrapperHash = (...names: (keyof typeof WRAPPERS)[]): string => stableHash(names.map((n) => WRAPPERS[n]));
