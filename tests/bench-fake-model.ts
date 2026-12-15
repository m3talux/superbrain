import { claudeReply, type Handler, type Seen } from "./bench-fake-server.js";

const REGISTER = "## chats\ntopic_type: general\ndescription: things said in chats\nborders: none\naliases: none\nstatus: live\ndecided: 2023-01-01\nreason: needed\n";

export function userText(r: Seen): string {
  const c = r.body.messages[0].content;
  return typeof c === "string" ? c : c[0].text;
}

export const model: Handler = (r) => {
  const text = userText(r);
  const msgs = r.body.messages as { role: string; content: unknown }[];
  if (text.startsWith("Here is the transcript of a session")) {
    const id = /with the id (\S+),/.exec(text)![1];
    const iso = /, dated (\S+) \(/.exec(text)![1];
    const first = /\nuser: ([^\n]*)/.exec(text)![1].slice(0, 120);
    const note = `---\nsummary: ${first}\ncues: [spoken in a chat]\nkind: session\narea: personal\ntopics: [chats]\ntopic_reason: a chat\nstatus: active\ncreated: ${iso}\nupdated: ${iso}\nsession: ${id}\noutcome: met\n---\n# Chat ${id.replace(/\d/g, "x")}\n\n## TLDR\n${first}\n`;
    return claudeReply(JSON.stringify({ files: [{ path: ".machine/topics/personal.md", content: REGISTER }, { path: `sessions/chat-${id.replace(/\W/g, "-")}.md`, content: note }] }), { input_tokens: 800, output_tokens: 300 });
  }
  if (text.startsWith("Here is a recall brief")) {
    const question = /Question: ([^\n]*)/.exec(text)![1];
    const last = msgs[msgs.length - 1].content;
    if (typeof last === "string" || !Array.isArray(last) || (last[0] as { type: string }).type !== "tool_result") {
      return { json: { content: [{ type: "tool_use", id: "u1", name: "run_recall", input: { wording: question } }], stop_reason: "tool_use", usage: { input_tokens: 600, output_tokens: 30 } } };
    }
    const out = (last[0] as { content: string }).content;
    const hits = out.split("\n").filter((l) => l.startsWith("m-")).slice(0, 2);
    return claudeReply(hits.length > 0 ? hits.join("\n") : "nothing held", { input_tokens: 700, output_tokens: 60 });
  }
  if (text.startsWith("Question date:")) {
    return claudeReply(text.includes("nothing held\n\nAnswer") ? "The information is not available." : `From memory: ${text.split("\n\n")[1]}`, { input_tokens: 300, output_tokens: 40 });
  }
  if (text.startsWith("I will give you several history chats")) return claudeReply("Biscuit, green tea, Lisbon", { input_tokens: 2000, output_tokens: 40 });
  throw new Error(`the stand-in model met a prompt it does not know: ${text.slice(0, 80)}`);
};

export const judge: Handler = (r) => {
  const prompt = r.body.messages[0].content as string;
  return { json: { choices: [{ message: { content: prompt.includes("off-by-one") ? "No" : "Yes" } }], usage: { prompt_tokens: 350, completion_tokens: 1 } } };
};

