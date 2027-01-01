import matter from "gray-matter";
import type { Kind } from "./kinds";
import { type Fields, fieldsOf, validateNow, validateWork } from "./rules";

/**
 * A work's file: YAML frontmatter, then the Markdown body. Values are written as JSON, which
 * is valid YAML, so quotes, colons, and line breaks can never break the frontmatter.
 */

const empty = (value: unknown) =>
  value === undefined || value === null || value === "" || value === false || (Array.isArray(value) && !value.length);

const write = (lines: string[], body: string) => `---\n${lines.join("\n")}\n---\n\n${body.replace(/\r\n?/g, "\n").trim()}\n`;

export function toFile(kind: Kind, fields: Fields, body: string): string {
  const lines = Object.keys(fieldsOf[kind])
    .map((key) => [key, fields[key as keyof Fields]] as const)
    .filter(([, value]) => !empty(value))
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  return write(lines, body);
}

export const toNowFile = (updated: string, body: string) => write([`updated: ${JSON.stringify(updated)}`], body);

export type Parsed = { data: Record<string, unknown>; body: string; error?: string };

/** Frontmatter and body, unchecked. */
export function parseFile(text: string): Parsed {
  try {
    // The empty options keep gray-matter from caching, and so from sharing one object between reads.
    const { data, content } = matter(text, {});
    return { data: { ...(data as Record<string, unknown>) }, body: content.replace(/^\n+/, "") };
  } catch (error) {
    return { data: {}, body: "", error: `the frontmatter is not valid YAML. ${(error as Error).message}` };
  }
}

/** Reads a work's file back, checked by the same rules the build applies. */
export function fromFile(kind: Kind, text: string, slug?: string): { fields?: Fields; body: string; problems: string[] } {
  const { data, body, error } = parseFile(text);
  if (error) return { body, problems: [error] };
  return { body, ...validateWork(kind, data, body, slug) };
}

export function fromNowFile(text: string): { fields?: { updated: string }; body: string; problems: string[] } {
  const { data, body, error } = parseFile(text);
  if (error) return { body, problems: [error] };
  return { body, ...validateNow(data, body) };
}
