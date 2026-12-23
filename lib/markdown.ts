import path from "node:path";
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
   * or null if it doesn't exist. The build reads the disk; the editor reads the repository.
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
 * shift the layout.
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
      // Normalized from the root, so "../" can never climb out of public/.
      const image = await readImage(path.posix.normalize(pathname));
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
