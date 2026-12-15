/** Rendered, sanitized Markdown. See lib/markdown.ts. */
export default function Prose({ html, className = "entry" }: { html: string; className?: string }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
