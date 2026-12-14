import { MAX_NAME, MAX_SUMMARY } from "../core/schema.js";

export function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\.md$/, "")
    .replace(/\d{4}-\d{2}-\d{2}/g, " ")
    .replace(/(^|[^a-z0-9])m-\d+(?![a-z0-9])/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function cutAtHyphen(slug: string, max = MAX_NAME): string {
  if (slug.length <= max) return slug;
  const cut = slug.slice(0, max);
  const at = cut.lastIndexOf("-");
  return (at > 0 ? cut.slice(0, at) : cut).replace(/-+$/, "");
}

export function cutAtWord(text: string, max = MAX_SUMMARY): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return (at > 0 ? cut.slice(0, at) : cut).trimEnd();
}

export function isoDate(value: unknown): string | undefined {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(value ?? ""));
  return m ? m[1] : undefined;
}

function* bodyLines(body: string): Generator<{ line: string; fenced: boolean }> {
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) {
      yield { line, fenced: true };
      fenced = !fenced;
      continue;
    }
    yield { line, fenced };
  }
}

export function firstHeading(body: string): string | undefined {
  for (const { line, fenced } of bodyLines(body)) {
    if (fenced) continue;
    const m = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) return m[1];
  }
  return undefined;
}

export function deriveSummary(body: string): string | undefined {
  const heading = firstHeading(body);
  if (heading) return cutAtWord(heading);
  const paragraph: string[] = [];
  for (const { line, fenced } of bodyLines(body)) {
    if (fenced) continue;
    const t = line.trim();
    if (t === "") {
      if (paragraph.length > 0) break;
      continue;
    }
    if (/^(---|\|)/.test(t)) continue;
    paragraph.push(t.replace(/^(>|[-*+]|\d+\.)\s+/, ""));
  }
  const text = paragraph.join(" ");
  if (text === "") return undefined;
  const end = /[.!?](\s|$)/.exec(text);
  return cutAtWord(end ? text.slice(0, end.index + 1) : text);
}

export function demoteHeadings(body: string): string {
  return [...bodyLines(body)].map(({ line, fenced }) => {
    if (fenced) return line;
    const m = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    return m ? `**${m[1]}**` : line;
  }).join("\n");
}

const WIKILINK = /\[\[([^\]|#\n]+)(#[^\]|\n]*)?(\|[^\]\n]*)?\]\]/g;

export function rewriteLinks(text: string, resolve: (target: string) => string | undefined): string {
  return text.replace(WIKILINK, (whole, target: string, anchor = "", alias = "") => {
    const to = resolve(target.trim());
    return to === undefined ? whole : `[[${to}${anchor}${alias}]]`;
  });
}
