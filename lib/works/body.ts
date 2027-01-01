/**
 * Two things can follow the main text of a work, each after a marker on a line of its own:
 *
 *   <!-- postscript 2031-05-02 -->   a dated note added later; the original stays as it was
 *   <!-- transcript -->              an episode's transcript, to the end of the file
 *
 * Markers are Markdown comments, so the file still reads normally on GitHub.
 */

export type Postscript = { date: string; text: string };
export type Parts = { text: string; postscripts: Postscript[]; transcript: string };

const MARKER = /^<!--\s*(transcript|postscript(?:\s+(\S+))?)\s*-->\s*$/;
const FENCE = /^\s{0,3}(`{3,}|~{3,})/;

export function splitBody(body: string): Parts {
  const parts: Parts = { text: "", postscripts: [], transcript: "" };
  let lines: string[] = [];
  let close = (text: string) => void (parts.text = text);
  let fence = "";
  for (const line of body.replace(/\r\n?/g, "\n").split("\n")) {
    const fenced = FENCE.exec(line)?.[1];
    if (fenced && !fence) fence = fenced;
    else if (fenced && fenced[0] === fence[0] && fenced.length >= fence.length) fence = "";
    const marker = fence ? null : MARKER.exec(line.trim());
    if (!marker) {
      lines.push(line);
      continue;
    }
    close(lines.join("\n").trim());
    lines = [];
    if (marker[1] === "transcript") close = (text) => void (parts.transcript = text);
    else {
      const postscript: Postscript = { date: marker[2] ?? "", text: "" };
      parts.postscripts.push(postscript);
      close = (text) => void (postscript.text = text);
    }
  }
  close(lines.join("\n").trim());
  return parts;
}

export function joinBody({ text, postscripts, transcript }: Parts): string {
  return [
    text.trim(),
    ...postscripts.map((postscript) => `<!-- postscript ${postscript.date} -->\n\n${postscript.text.trim()}`),
    ...(transcript.trim() ? [`<!-- transcript -->\n\n${transcript.trim()}`] : []),
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Leaves out any "## Section" with nothing under it, so a form can offer headings nobody has to fill. */
export function dropEmptySections(text: string): string {
  return text
    .split(/^(?=## )/m)
    .filter((section) => section.replace(/^## .*$/m, "").trim())
    .map((section) => section.trim())
    .join("\n\n");
}
