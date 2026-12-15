/** The small line drawings beside links: into the index, out to another site, on to a page. */

export function GlyphIn() {
  return (
    <svg className="glyph glyph-in" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M3 3l10 10M5 13h8V5" />
    </svg>
  );
}

export function GlyphOut() {
  return (
    <svg className="glyph glyph-out" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M3 13L13 3M5 3h8v8" />
    </svg>
  );
}

export function GlyphOn() {
  return (
    <svg className="glyph glyph-on" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M1.5 8h13M9 2.5L14.5 8 9 13.5" />
    </svg>
  );
}

/**
 * A link to another site, in a new tab, as a ruled row. `enter` and `at` say how and when it
 * arrives as a panel opens (data-in and data-at, read by components/stage/controller.ts).
 */
export function OutAction({
  href,
  children,
  me = false,
  enter,
  at,
}: {
  href: string;
  children: React.ReactNode;
  me?: boolean;
  enter?: string;
  at?: number;
}) {
  return (
    <a className="action" href={href} target="_blank" rel={me ? "noopener me" : "noopener"} data-in={enter} data-at={at}>
      <span>{children}</span>
      <GlyphOut />
      <span className="sr"> (opens in a new tab)</span>
    </a>
  );
}
