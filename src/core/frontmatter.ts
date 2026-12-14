import YAML from "yaml";

export interface ParsedNote {
  hasFrontMatter: boolean;
  data: Record<string, unknown>;
  keys: string[];
  frontMatter: string;
  body: string;
  eol: "\n" | "\r\n";
  error?: string;
}

interface Split {
  frontMatter: string;
  body: string;
  eol: "\n" | "\r\n";
}

function split(text: string): Split | null {
  const eol = text.startsWith("---\r\n") ? "\r\n" : text.startsWith("---\n") ? "\n" : null;
  if (!eol) return null;
  let pos = 3 + eol.length;
  const start = pos;
  while (pos <= text.length) {
    let end = text.indexOf("\n", pos);
    if (end === -1) end = text.length;
    const line = text.slice(pos, end).replace(/\r$/, "");
    if (line.trimEnd() === "---") {
      const fmEnd = Math.max(start, pos - eol.length);
      return {
        frontMatter: pos === start ? "" : text.slice(start, fmEnd),
        body: text.slice(Math.min(end + 1, text.length)),
        eol,
      };
    }
    if (end >= text.length) break;
    pos = end + 1;
  }
  return null;
}

export function parseNote(text: string): ParsedNote {
  const s = split(text);
  if (!s) return { hasFrontMatter: false, data: {}, keys: [], frontMatter: "", body: text, eol: "\n" };
  const base = { hasFrontMatter: true, frontMatter: s.frontMatter, body: s.body, eol: s.eol };
  try {
    const doc = YAML.parseDocument(s.frontMatter);
    if (doc.errors.length > 0) return { ...base, data: {}, keys: [], error: doc.errors[0].message };
    const value = doc.toJS() as unknown;
    if (value === null || value === undefined) return { ...base, data: {}, keys: [] };
    if (typeof value !== "object" || Array.isArray(value)) {
      return { ...base, data: {}, keys: [], error: "front matter is not a mapping" };
    }
    const data = value as Record<string, unknown>;
    return { ...base, data, keys: Object.keys(data) };
  } catch (e) {
    return { ...base, data: {}, keys: [], error: (e as Error).message };
  }
}

export function setField(text: string, key: string, value: unknown, opts: { first?: boolean } = {}): string {
  const s = split(text);
  if (!s) throw new Error("note has no front matter");
  const doc = YAML.parseDocument(s.frontMatter);
  if (doc.errors.length > 0) throw new Error(`front matter is malformed: ${doc.errors[0].message}`);
  if (doc.contents === null) doc.contents = doc.createNode({}) as unknown as typeof doc.contents;
  if (doc.has(key)) {
    doc.set(key, value);
  } else if (opts.first) {
    const map = doc.contents as YAML.YAMLMap;
    map.items.unshift(doc.createPair(key, value));
  } else {
    doc.set(key, value);
  }
  const rendered = doc.toString({ lineWidth: 0, flowCollectionPadding: false }).replace(/\n$/, "");
  const fm = s.eol === "\r\n" ? rendered.replace(/\n/g, "\r\n") : rendered;
  const bodyStart = text.length - s.body.length;
  const closing = text.slice(text.lastIndexOf("---", bodyStart - 1), bodyStart);
  return `---${s.eol}${fm}${s.eol}${closing}${s.body}`;
}

export function stringifyNote(fields: Record<string, unknown>, body: string): string {
  const doc = new YAML.Document(fields);
  YAML.visit(doc, {
    Seq(_, node) {
      node.flow = true;
    },
  });
  const fm = doc.toString({ lineWidth: 0, flowCollectionPadding: false }).replace(/\n$/, "");
  return `---\n${fm}\n---\n${body}`;
}
