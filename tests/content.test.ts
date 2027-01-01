import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

/** Reads a folder of content in a process of its own, as a production build would, and reports what's public. */
function read(files: Record<string, string>, env: Record<string, string> = {}) {
  const root = mkdtempSync(path.join(tmpdir(), "content-"));
  try {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
      writeFileSync(path.join(root, name), text);
    }
    const out = execFileSync(process.execPath, ["--import", "tsx", path.join(import.meta.dirname ?? __dirname, "read-content.ts")], {
      env: { ...process.env, NODE_ENV: "production", CONTENT_DIR: root, ...env } as NodeJS.ProcessEnv,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return JSON.parse(out);
  } finally {
    rmSync(root, { recursive: true });
  }
}

const file = (fields: Record<string, unknown>, body = "Words.") =>
  `---\n${Object.entries({ title: "A title", date: "2027-01-31", summary: "A summary", ...fields })
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join("\n")}\n---\n\n${body}\n`;

test("with nothing published, everything still works and says so", () => {
  const site = read({});
  assert.deepEqual(site.releases, []);
  assert.deepEqual(site.populated, { chapters: false, episodes: false, letters: false, experiments: false, now: false, library: false });
  assert.ok(!site.sitemap.some((url: string) => /now|library|letters|experiments|timeline/.test(url)));
});

test("drafts are nowhere in production: not listed, linked, fed, or mapped", () => {
  const site = read({
    "chapters/open.md": file({ number: 1, title: "Open", related: ["episode/hidden"] }),
    "episodes/hidden.md": file({ number: 1, title: "SECRET TITLE", youtube: "dQw4w9WgXcQ", draft: true, related: ["chapter/open"] }, "SECRET NOTES"),
  });
  assert.deepEqual(site.releases, ["chapter/open"]);
  assert.deepEqual(site.links["chapter/open"], []);
  assert.ok(!JSON.stringify(site).includes("SECRET") && !JSON.stringify(site).includes("hidden"));
  assert.equal(site.populated.episodes, false);
});

test("everything published is in the combined feed once, with its address as its id, and essays keep theirs", () => {
  const site = read({
    "chapters/one.md": file({ number: 1, date: "2027-02-01" }),
    "episodes/one.md": file({ number: 1, youtube: "dQw4w9WgXcQ", date: "2027-02-02" }, ""),
    "essays/one.md": file({ date: "2027-02-03" }),
    "letters/2027.md": file({ year: 2027, date: "2027-12-31" }),
    "experiments/cold.md": file({ result: "It was cold.", date: "2027-03-01" }, ""),
  });
  const ids = [...site.feed.matchAll(/<guid isPermaLink="true">(.*?)<\/guid>/g)].map((match) => match[1].replace("https://jackeliason.com", ""));
  assert.deepEqual(ids, ["/letters/2027", "/experiments/cold", "/essays/one", "/documentary/one", "/autobiography/one"]);
  assert.deepEqual([...site.essays.matchAll(/<guid isPermaLink="true">(.*?)<\/guid>/g)].map((match) => match[1]), ["https://jackeliason.com/essays/one"]);
  assert.ok(site.sitemap.includes("https://jackeliason.com/timeline"));
  assert.ok(site.sitemap.includes("https://jackeliason.com/letters/2027"));
});

test("a postscript is in the feed, and counts as the latest change", () => {
  const site = read({ "chapters/one.md": file({ number: 1 }, "Then.\n\n<!-- postscript 2031-05-02 -->\n\nLooking back.") });
  assert.match(site.feed, /Looking back/);
  assert.match(site.feed, /<lastBuildDate>Fri, 02 May 2031/);
});

test("a broken file stops the build, and the message names it and the field", () => {
  const fails = (files: Record<string, string>, expected: RegExp) =>
    assert.throws(() => read(files), (error: { stderr?: string }) => (assert.match(String(error.stderr), expected), true));
  fails({ "chapters/a.md": file({ number: 1 }), "chapters/b.md": file({ number: 1 }) }, /content\/chapters\/b\.md[\s\S]*"number" is taken/);
  fails({ "episodes/a.md": file({ number: 1, youtube: "dQw4w9WgXcQ", poster: "/documentary/a/gone.jpg", posterAlt: "x" }) }, /content\/episodes\/a\.md[\s\S]*"poster" names \/documentary\/a\/gone\.jpg/);
  fails({ "essays/Bad Name.md": file({}) }, /content\/essays\/Bad Name\.md[\s\S]*filename becomes the URL/);
});

test("the live site never reads anywhere but its own content", () => {
  const site = read({ "chapters/one.md": file({ number: 1 }) }, { VERCEL_ENV: "production" });
  assert.ok(!site.chapters.includes("one"));
});

test("the sample essay and the templates aren't published", () => {
  const site = read({}, { VERCEL_ENV: "production" });
  assert.ok(site.releases.includes("essay/my-purpose"));
  assert.ok(!/on-simplicity|Placeholder|Book one/i.test(JSON.stringify(site)));
});
