import http from "node:http";

export interface Seen {
  path: string;
  headers: http.IncomingHttpHeaders;
  body: Record<string, any>;
}

export type Reply = { status?: number; headers?: Record<string, string>; json: unknown };
export type Handler = (req: Seen, nth: number) => Reply;

export interface FakeApis {
  url: string;
  seen: Seen[];
  anthropic: Seen[];
  openai: Seen[];
  close(): Promise<void>;
}

export async function fakeApis(onAnthropic: Handler, onOpenAI: Handler): Promise<FakeApis> {
  const seen: Seen[] = [];
  let a = 0;
  let o = 0;
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const s: Seen = { path: req.url ?? "", headers: req.headers, body: JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") };
      seen.push(s);
      const reply = s.path === "/v1/messages" ? onAnthropic(s, a++) : s.path === "/v1/chat/completions" ? onOpenAI(s, o++) : { status: 404, json: { error: { message: "no such route" } } };
      res.writeHead(reply.status ?? 200, { "content-type": "application/json", ...(reply.headers ?? {}) });
      res.end(JSON.stringify(reply.json));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as { port: number }).port;
  return {
    url: `http://127.0.0.1:${port}`,
    seen,
    get anthropic() {
      return seen.filter((s) => s.path === "/v1/messages");
    },
    get openai() {
      return seen.filter((s) => s.path === "/v1/chat/completions");
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

export const claudeReply = (text: string, usage: Record<string, number | null> = {}): Reply => ({
  json: {
    id: "msg_fake",
    type: "message",
    role: "assistant",
    content: [{ type: "text", text }],
    stop_reason: "end_turn",
    usage: { input_tokens: 1000, output_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, ...usage },
  },
});

export const openaiReply = (text: string): Reply => ({
  json: { id: "chatcmpl-fake", choices: [{ index: 0, message: { role: "assistant", content: text }, finish_reason: "stop" }], usage: { prompt_tokens: 300, completion_tokens: 1, total_tokens: 301 } },
});
