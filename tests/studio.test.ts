import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { blank, check, finalText, stillMissing, toFields, toValues } from "@/components/studio/forms";
import { deleteDraft, exportDrafts, listDrafts, restoreDrafts, saveDraft, type LocalDraft } from "@/lib/drafts";
import { compose, isJpeg, open, photoFile, placeOf, readInput, type Input } from "@/lib/editor/works";
import { standIn } from "./github";

const place = placeOf("episode", "first")!;
const published = `---
title: "First"
date: "2027-01-31"
summary: "S"
number: 1
youtube: "dQw4w9WgXcQ"
filmed: "July"
credits: ["Camera: A"]
related: ["chapter/one"]
---

Notes.

<!-- postscript 2030-01-01 -->

Later.

<!-- transcript -->

Hello.
`;
const sent = (fields: Record<string, unknown>, more: Partial<Input> = {}): Input => ({ fields, text: "Notes.", postscripts: [], transcript: "", ...more });

test("opening a work, and saving it untouched, changes nothing", () => {
  const opened = open(place, published);
  assert.deepEqual(opened.problems, []);
  const values = toValues(opened.fields);
  const { text } = compose(place, { ...opened, fields: toFields("episode", values) }, published);
  assert.equal(text!.trim(), published.trim().replace('related: ["chapter/one"]\n', "").replace('summary: "S"\n', 'summary: "S"\nrelated: ["chapter/one"]\n'));
});

test("fields the form doesn't mention are kept; fields it clears are cleared", () => {
  const { fields } = compose(place, sent({ title: "Renamed", credits: null }), published);
  assert.equal(fields!.title, "Renamed");
  assert.equal(fields!.filmed, "July");
  assert.deepEqual(fields!.related, ["chapter/one"]);
  assert.deepEqual(fields!.credits, []);
});

test("an unsupported field is refused, not dropped in silence", () => {
  assert.match(compose(place, sent({ embed: "<iframe>" }), published).problems.join(), /unknown field "embed"/);
});

test("a request that didn't arrive whole is refused", () => {
  for (const partial of [null, "x", {}, { fields: {} }, { fields: {}, text: "a", transcript: "" }, { fields: [], text: "", transcript: "", postscripts: [] }, { fields: {}, text: "a", transcript: "", postscripts: [{}] }])
    assert.equal(readInput(partial), null);
  assert.ok(readInput({ fields: {}, text: "a", transcript: "", postscripts: [] }));
});

test("only content can be written, and only photos can be added", () => {
  assert.equal(placeOf("essay", "my-purpose")!.file, "content/essays/my-purpose.md");
  assert.equal(placeOf("now", "now")!.file, "content/now.md");
  for (const [kind, slug] of [["essay", "../../lib/config"], ["essay", "A B"], ["constructor", "x"], ["now", "x"], ["essay", ""]]) assert.equal(placeOf(kind, slug), null);
  assert.equal(photoFile("/documentary/first/still-1.jpg"), "public/documentary/first/still-1.jpg");
  for (const bad of ["/documentary/../app/x.jpg", "/app/first/x.jpg", "/documentary/first/x.svg", "/documentary/first/x.mp4", "/documentary/first/a/b.jpg", null]) assert.equal(photoFile(bad), null);
  assert.ok(!isJpeg(new TextEncoder().encode("<svg")));
});

test("the form checks a piece by the build's own rules", () => {
  const piece = blank("chapter", "2027-01-31", 3);
  assert.equal(piece.values.number, "3");
  assert.ok(check(piece).problems.length);
  const ready = { ...piece, slug: "three", text: "Words.", values: { ...piece.values, title: "Three", summary: "S", happened: "2026" } };
  assert.deepEqual(check(ready).problems, []);
  assert.equal(check(ready).fields!.number, 3);
  assert.match(check({ ...ready, values: { ...ready.values, number: "three" } }).problems.join(), /whole number/);
});

test("sections of Now left empty aren't published", () => {
  const now = blank("now", "2027-01-31");
  assert.ok(check(now).problems.length);
  const filled = { ...now, text: now.text.replace("## Learning\n", "## Learning\n\nSpanish verbs.\n") };
  assert.deepEqual(check(filled).problems, []);
  assert.equal(finalText(filled), "## Learning\n\nSpanish verbs.");
});

test("the form points out what some people would miss", () => {
  const piece = { ...blank("episode", "2027-01-31"), text: "![](photo.jpg)" };
  const missing = stillMissing({ ...piece, values: { ...piece.values, youtube: "dQw4w9WgXcQ" } }).join("\n");
  assert.match(missing, /transcript/);
  assert.match(missing, /no description/);
});

/* ---------- Drafts on this device ---------- */

function memory(room = Infinity) {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (value.length > room) throw new Error("QuotaExceededError");
      data.set(key, value);
    },
  };
}
const draft = (id: string, more: Partial<LocalDraft> = {}): LocalDraft => ({ id, kind: "essay", slug: "", fields: { title: id }, text: "private", postscripts: [], transcript: "", savedAt: 1, ...more });

test("drafts are saved, updated in place, and deleted", () => {
  const store = memory();
  assert.ok(saveDraft(store, draft("a")));
  assert.ok(saveDraft(store, draft("b", { savedAt: 2 })));
  assert.ok(saveDraft(store, draft("a", { text: "more", savedAt: 3 })));
  assert.deepEqual(listDrafts(store).map((each) => [each.id, each.text]), [["a", "more"], ["b", "private"]]);
  deleteDraft(store, "a");
  assert.deepEqual(listDrafts(store).map((each) => each.id), ["b"]);
});

test("when the browser has no room, saving says so and keeps what was there", () => {
  const store = memory(400);
  assert.ok(saveDraft(store, draft("a")));
  assert.equal(saveDraft(store, draft("b", { text: "x".repeat(500) })), false);
  assert.deepEqual(listDrafts(store).map((each) => each.id), ["a"]);
});

test("an export restores anywhere, and never overwrites", () => {
  const store = memory();
  saveDraft(store, draft("a"));
  const file = exportDrafts(listDrafts(store));
  const elsewhere = memory();
  assert.deepEqual(restoreDrafts(elsewhere, file, () => "new"), { added: 1, same: 0 });
  assert.deepEqual(restoreDrafts(elsewhere, file, () => "new"), { added: 0, same: 1 });
  saveDraft(elsewhere, draft("a", { text: "changed here" }));
  assert.deepEqual(restoreDrafts(elsewhere, file, () => "new"), { added: 1, same: 0 });
  assert.deepEqual(listDrafts(elsewhere).map((each) => each.text).sort(), ["changed here", "private"]);
  assert.ok(restoreDrafts(elsewhere, '{"drafts":[]}', () => "x").error);
  assert.ok(restoreDrafts(elsewhere, "not json", () => "x").error);
});

/* ---------- The repository ---------- */

test("publishing is off everywhere but the live site, and a stand-in for testing", async () => {
  const check = async (env: Record<string, string | undefined>) => {
    const before = { ...process.env };
    Object.assign(process.env, env);
    for (const [key, value] of Object.entries(env)) if (value === undefined) delete process.env[key];
    const fresh = await import(`@/lib/editor/github?${Math.random()}`);
    const result = fresh.mayWrite();
    process.env = before;
    return result;
  };
  assert.equal(await check({ VERCEL_ENV: undefined, GITHUB_API_URL: undefined }), false);
  assert.equal(await check({ VERCEL_ENV: "preview", GITHUB_API_URL: undefined }), false);
  assert.equal(await check({ VERCEL_ENV: "preview", GITHUB_API_URL: "https://api.github.com" }), false);
  assert.equal(await check({ VERCEL_ENV: "production", GITHUB_API_URL: undefined }), true);
  assert.equal(await check({ VERCEL_ENV: undefined, GITHUB_API_URL: "http://localhost:4600" }), true);
});

test("an older version can't overwrite a newer one, and nothing is created twice", async () => {
  const { server, files, commits } = standIn({ "content/essays/a.md": "one" });
  await new Promise<void>((ready) => server.listen(0, ready));
  process.env.GITHUB_API_URL = `http://localhost:${(server.address() as AddressInfo).port}`;
  process.env.GITHUB_TOKEN = "test";
  const { readFile, writeFile } = await import("@/lib/editor/github");
  try {
    const first = (await readFile("content/essays/a.md"))!;
    await writeFile("content/essays/a.md", "two", "Update", first.sha);
    await assert.rejects(writeFile("content/essays/a.md", "three", "Update", first.sha), { status: 409 });
    await assert.rejects(writeFile("content/essays/a.md", "four", "Publish"), { status: 409 });
    assert.equal(files.get("content/essays/a.md")!.toString(), "two");
    assert.equal(commits.length, 1);
  } finally {
    server.close();
    delete process.env.GITHUB_API_URL;
  }
});
