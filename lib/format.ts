import { formatWhen } from "./works/when";

/** "2026-11-23" → "November 23, 2026". Pure string work, so no timezone can shift the day. */
export const formatDate = (iso: string): string => formatWhen(iso);

/** Minutes to read a Markdown body, at 230 words a minute; never less than one. */
export function readingMinutes(markdown: string): number {
  const words = markdown
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\[\^[^\]]*\]:?/g, " ")
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  return Math.max(1, Math.round(words / 230));
}

export const twoDigits = (n: number) => String(n).padStart(2, "0");
