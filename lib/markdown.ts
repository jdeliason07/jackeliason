import { imageSize } from "image-size";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import type { Element, Root } from "hast";

/**
 * remark-rehype already prefixes footnote ids with "user-content-". The
 * sanitizer's default schema would prefix the ids a second time but leave the
 * matching href fragments alone, breaking footnote links and back-links.
 * Raw HTML is never rendered, so footnotes are the only source of ids.
 */
const schema = { ...defaultSchema, clobberPrefix: "" };

export type RenderOptions = {
  /** Where the Markdown came from, for error messages. */
  source: string;
  /** Public folder that relative image paths resolve to, e.g. "/essays/on-simplicity". */
  assetBase?: string;
  /** Rewrite root-relative URLs as absolute ones (for RSS readers). */
  baseUrl?: string;
  /**
   * Reads a file under public/, given its path there (e.g. "/essays/on-simplicity/photo.jpg"),
   * or null if it doesn't exist. The build reads the disk; the studio's server reads the
   * repository, and its preview, which runs in the browser, asks the site.
   */
  readImage: (pathname: string) => Promise<Uint8Array | null>;
};

/** Images that are missing or unreadable. The build fails on these; the editor refuses to publish them. */
export class ImageError extends Error {
  constructor(
    source: string,
    readonly problems: string[],
  ) {
    super(`${source}: ${problems.join("\n")}`);
  }
}

/**
 * Markdown to sanitized HTML: GFM (footnotes, tables, strikethrough), no raw
 * HTML. Local images are checked and given their intrinsic size so they never
 * shift the layout, and an image with a title becomes a figure with a caption:
 * ![What it shows](photo.jpg "The caption").
 *
 * Runs on the server and in the browser, so the studio can preview a private
 * draft without sending it anywhere.
 */
export async function renderMarkdown(
  markdown: string,
  options: RenderOptions,
): Promise<string> {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { footnoteBackContent: "↩︎" }) // ↩ as text, not emoji
    .use(rehypeSanitize, schema)
    .use(rehypeLocalImages, options)
    .use(rehypeCaptions)
    .use(rehypeAbsoluteUrls, options.baseUrl)
    .use(rehypeStringify)
    .process(markdown);
  return String(file);
}

function visitElements(node: Root | Element, fn: (el: Element) => void) {
  for (const child of node.children) {
    if (child.type === "element") {
      fn(child);
      visitElements(child, fn);
    }
  }
}

const hasScheme = /^[a-z][a-z\d+.-]*:/i;

function rehypeLocalImages({ source, assetBase, readImage }: RenderOptions) {
  return async (tree: Root) => {
    const images: Element[] = [];
    visitElements(tree, (el) => {
      if (el.tagName === "img") images.push(el);
    });
    const problems: string[] = [];
    for (const el of images) {
      let src = el.properties.src;
      if (typeof src !== "string" || hasScheme.test(src) || src.startsWith("//")) {
        continue;
      }
      if (!src.startsWith("/")) {
        if (!assetBase) {
          problems.push(`use an absolute image path, e.g. "/images/${src}".`);
          continue;
        }
        src = `${assetBase}/${src.replace(/^\.\//, "")}`;
        el.properties.src = src;
      }
      const pathname = decodeURIComponent(src.split(/[?#]/)[0]);
      // Resolved from the root, so "../" can never climb out of public/.
      const image = await readImage(decodeURIComponent(new URL(src.split(/[?#]/)[0], "https://site.invalid").pathname));
      if (!image) {
        problems.push(`image "${src}" not found. Expected it at public${pathname}`);
        continue;
      }
      try {
        const { width, height } = imageSize(image);
        el.properties.width = width;
        el.properties.height = height;
      } catch {
        problems.push(`image "${src}" can't be read as an image (public${pathname})`);
        continue;
      }
      el.properties.loading = "lazy";
      el.properties.decoding = "async";
    }
    if (problems.length) throw new ImageError(source, problems);
  };
}

/** A paragraph that is one image with a title becomes a <figure>, with the title beneath it. */
function rehypeCaptions() {
  return (tree: Root) => {
    visitElements(tree, (el) => {
      if (el.tagName !== "p") return;
      const inside = el.children.filter((child) => child.type !== "text" || child.value.trim());
      const [image] = inside;
      if (inside.length !== 1 || image.type !== "element" || image.tagName !== "img") return;
      const caption = image.properties.title;
      if (typeof caption !== "string" || !caption.trim()) return;
      delete image.properties.title;
      el.tagName = "figure";
      el.children = [
        image,
        { type: "element", tagName: "figcaption", properties: {}, children: [{ type: "text", value: caption }] },
      ];
    });
  };
}

/** The opening words of a piece, as plain paragraphs, cut at a word once there are enough. */
export function openingOf(markdown: string, words = 70): string[] {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown);
  const out: string[] = [];
  let left = words;
  for (const node of tree.children) {
    if (node.type !== "paragraph" || left <= 0) continue;
    const text = textOf(node).replace(/\s+/g, " ").trim();
    if (!text) continue;
    const all = text.split(" ");
    out.push(all.length > left ? `${all.slice(0, left).join(" ").replace(/[,;:.…—-]+$/, "")}…` : text);
    left -= all.length;
  }
  return out;
}

function textOf(node: { type: string; value?: string; children?: unknown[] }): string {
  if (node.type === "image" || node.type === "footnoteReference" || node.type === "html") return "";
  if (node.type === "break") return " ";
  return node.value ?? (node.children ?? []).map((child) => textOf(child as Parameters<typeof textOf>[0])).join("");
}

function rehypeAbsoluteUrls(baseUrl?: string) {
  return (tree: Root) => {
    if (!baseUrl) return;
    visitElements(tree, (el) => {
      for (const key of ["href", "src"] as const) {
        const value = el.properties[key];
        if (typeof value === "string" && value.startsWith("/") && !value.startsWith("//")) {
          el.properties[key] = baseUrl + value;
        }
      }
    });
  };
}
