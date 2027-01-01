import assert from "node:assert/strict";
import test from "node:test";
import { joinBody, splitBody } from "@/lib/works/body";
import { fromFile, toFile } from "@/lib/works/file";
import type { Kind } from "@/lib/works/kinds";
import { aspectRatio, isoDuration, runtimeSeconds, youtubeId } from "@/lib/works/media";
import { byTelling, crossCheck, lifeOrder, linkWorks, neighbours, newest, releaseOrder, type Work } from "@/lib/works/order";
import { validateWork } from "@/lib/works/rules";
import { isWhen, lifeLabel } from "@/lib/works/when";

const work = (kind: Kind, slug: string, more: Partial<Work> = {}): Work => ({
  kind,
  slug,
  title: slug,
  summary: "s",
  date: "2027-01-01",
  draft: false,
  related: [],
  sameMoment: [],
  credits: [],
  body: "Text.",
  source: `content/${kind}/${slug}.md`,
  ...more,
});
const slugs = (works: Work[]) => works.map((each) => each.slug);

test("the telling, the release, and the life are three separate orders", () => {
  const works = [
    work("chapter", "b", { number: 2, date: "2027-01-01", happened: "2010" }),
    work("chapter", "a", { number: 1, date: "2029-05-01", happened: "2026-07" }),
    work("chapter", "between", { number: 9, order: 1.5, date: "2028-01-01", happened: "1999" }),
  ];
  assert.deepEqual(slugs([...works].sort(byTelling)), ["a", "between", "b"]);
  assert.equal(newest(works)!.slug, "a");
  const { previous, next } = neighbours(works, works[2]);
  assert.deepEqual([previous?.slug, next?.slug], ["a", "b"]);
  assert.deepEqual(lifeOrder(works, linkWorks(works)).map((group) => group.label), ["1999", "2010", "2026"]);
  assert.deepEqual(releaseOrder(works).map((group) => group.label), ["2027", "2028", "2029"]);
});

test("neighbours stop at the ends, and a lone work has none", () => {
  const one = work("episode", "one", { number: 1 });
  assert.deepEqual(neighbours([one], one), { previous: undefined, next: undefined });
});

test("seasons come in turn", () => {
  const works = [work("episode", "s2e1", { season: 2, number: 1 }), work("episode", "s1e2", { season: 1, number: 2 }), work("episode", "s1e1", { season: 1, number: 1 })];
  assert.deepEqual(slugs(works.sort(byTelling)), ["s1e1", "s1e2", "s2e1"]);
});

test("an episode released later about an earlier year belongs to both, each in its own order", () => {
  const episode = work("episode", "late", { number: 1, date: "2028-03-01", happened: "2026-08" });
  assert.equal(lifeOrder([episode], linkWorks([episode]))[0].label, "2026");
  assert.equal(releaseOrder([episode])[0].label, "2028");
});

test("a link written once is read from both sides", () => {
  const works = [work("chapter", "c", { related: ["episode/e"] }), work("episode", "e")];
  const links = linkWorks(works);
  assert.deepEqual(slugs(links.related(works[0])), ["e"]);
  assert.deepEqual(slugs(links.related(works[1])), ["c"]);
  assert.deepEqual(links.moment(works[0]), []);
});

test("written on both sides, a link still appears once", () => {
  const works = [work("chapter", "c", { related: ["episode/e"] }), work("episode", "e", { related: ["chapter/c"], sameMoment: ["chapter/c"] })];
  assert.deepEqual(slugs(linkWorks(works).related(works[0])), ["e"]);
});

test("several episodes of one moment gather round its chapter on the timeline", () => {
  const works = [
    work("chapter", "c", { number: 1, sameMoment: ["episode/e1", "episode/e2"], date: "2028-01-01" }),
    work("episode", "e1", { number: 1, happened: "2026-07-04", date: "2027-01-01" }),
    work("episode", "e2", { number: 2, date: "2027-06-01" }),
    work("episode", "alone", { number: 3 }),
  ];
  const groups = lifeOrder(works, linkWorks(works));
  assert.deepEqual(groups.map((group) => group.label), ["2026", "Undated"]);
  assert.deepEqual(slugs(groups[0].moments[0].works), ["e1", "e2", "c"]);
  assert.deepEqual(slugs(groups[1].moments[0].works), ["alone"]);
  // Related, but not the same moment, stays apart.
  assert.deepEqual(slugs(linkWorks(works).moment(works[1])).sort(), ["c", "e2"]);
});

test("a link to something unpublished stays hidden", () => {
  const works = [work("chapter", "c", { related: ["episode/secret"] })];
  assert.deepEqual(linkWorks(works).related(works[0]), []);
});

test("numbers used twice and links to nowhere are caught, naming the file", () => {
  const works = [work("chapter", "a", { number: 1 }), work("chapter", "b", { number: 1, related: ["essay/gone"] }), work("episode", "e", { number: 1 })];
  const found = crossCheck(works);
  assert.equal(found.length, 2);
  assert.ok(found.every(({ source }) => source === "content/chapter/b.md"));
  assert.match(found.map(({ problem }) => problem).join("\n"), /essay\/gone[\s\S]*chapter 1 is already/);
});

test("years stay as vague as they're remembered", () => {
  assert.equal(lifeLabel({ happened: "2009", approximate: true }), "Around 2009");
  assert.equal(lifeLabel({ happened: "2026-07" }), "July 2026");
  assert.equal(lifeLabel({ happened: "2026", period: "The long summer" }), "The long summer");
  assert.equal(lifeLabel({}), "");
  for (const good of ["2026", "2026-07", "2026-07-14"]) assert.ok(isWhen(good), good);
  for (const bad of ["26", "2026-13", "2026-02-30", "July", "2026-7"]) assert.ok(!isWhen(bad), bad);
});

test("only real YouTube links are accepted", () => {
  const id = "dQw4w9WgXcQ";
  for (const good of [id, `https://youtu.be/${id}?si=x`, `https://www.youtube.com/watch?v=${id}&t=9`, `youtube.com/shorts/${id}`, `https://www.youtube.com/live/${id}`, `https://www.youtube-nocookie.com/embed/${id}`])
    assert.equal(youtubeId(good), id, good);
  for (const bad of ["", "https://evil.com/watch?v=" + id, `https://youtube.com.evil.com/watch?v=${id}`, `javascript:alert(1)//${id}`, "https://youtu.be/short", `<iframe src="https://www.youtube.com/embed/${id}">`])
    assert.equal(youtubeId(bad), null, bad);
});

test("running times and frames", () => {
  assert.equal(runtimeSeconds("12:30"), 750);
  assert.equal(runtimeSeconds("1:02:09"), 3729);
  for (const bad of ["12", "1:75", "1:61:00", "0:00", "abc"]) assert.equal(runtimeSeconds(bad), null, bad);
  assert.equal(isoDuration(3729), "PT1H2M9S");
  assert.equal(aspectRatio("2.39:1"), "2.39 / 1");
  assert.equal(aspectRatio("wide"), null);
});

const chapter = { title: "T", date: "2027-01-31", summary: "S", number: 1 };
const episode = { ...chapter, youtube: "dQw4w9WgXcQ" };

test("each kind has its own rules, and mistakes name the field", () => {
  const wrong = (kind: Kind, data: Record<string, unknown>, body = "Text.", slug?: string) => validateWork(kind, data, body, slug).problems.join("\n");
  assert.equal(wrong("chapter", chapter), "");
  assert.equal(wrong("episode", episode, ""), "");
  assert.match(wrong("chapter", { ...chapter, number: undefined }), /"number" is required/);
  assert.match(wrong("chapter", { ...chapter, darft: true }), /unknown field "darft"/);
  assert.match(wrong("chapter", { ...chapter, youtube: "x" }), /unknown field "youtube"/);
  assert.match(wrong("chapter", chapter, " "), /has no body/);
  assert.match(wrong("chapter", { ...chapter, until: "2026" }), /"until" needs "happened"/);
  assert.match(wrong("chapter", { ...chapter, related: ["chapter/me"] }, "Text.", "me"), /to itself/);
  assert.match(wrong("chapter", { ...chapter, related: ["film/x"] }), /"related" has "film\/x"/);
  assert.match(wrong("episode", chapter), /needs "youtube" or "video"/);
  assert.match(wrong("episode", { ...episode, video: "https://a.com/f.mp4" }), /not both/);
  assert.match(wrong("episode", { ...episode, poster: "/documentary/x/poster.jpg" }), /"posterAlt" is required/);
  assert.match(wrong("episode", { ...episode, poster: "/../secret.jpg", posterAlt: "x" }), /"poster" must be/);
  assert.match(wrong("episode", { ...chapter, video: "http://a.com/f.mp4" }), /"video" must be an https link/);
  assert.match(wrong("experiment", { title: "Q?", date: "2027-01-01", summary: "s" }, ""), /has no body/);
  assert.equal(wrong("experiment", { title: "Q?", date: "2027-01-01", summary: "s", result: "r" }, ""), "");
  assert.match(wrong("essay", { title: "T", summary: "S", date: "2027-02-30" }), /not a real calendar date/);
});

test("YAML's own ideas about dates and years are understood", () => {
  const { fields } = fromFile("chapter", "---\ntitle: T\nsummary: S\ndate: 2027-01-31\nhappened: 2026\nnumber: 1\n---\nText.");
  assert.equal(fields?.date, "2027-01-31");
  assert.equal(fields?.happened, "2026");
});

test("postscripts and transcripts come apart and go back together", () => {
  const body = ["The original.", "", "<!-- postscript 2031-05-02 -->", "", "Looking back.", "", "<!-- postscript 2040-01-01 -->", "", "Further.", "", "<!-- transcript -->", "", "Hello."].join("\n");
  const parts = splitBody(body);
  assert.deepEqual(parts, { text: "The original.", postscripts: [{ date: "2031-05-02", text: "Looking back." }, { date: "2040-01-01", text: "Further." }], transcript: "Hello." });
  assert.equal(joinBody(parts), body);
  const fenced = "```\n<!-- transcript -->\n```";
  assert.equal(splitBody(fenced).text, fenced);
  assert.match(validateWork("chapter", chapter, "Text.\n\n<!-- postscript soon -->\n\nx").problems.join(), /postscript needs its date/);
  assert.match(validateWork("chapter", chapter, "Text.\n\n<!-- postscript 2020-01-01 -->\n\nx").problems.join(), /earlier than "date"/);
});

test("what's written to a file is what's read back, whatever's in it", () => {
  const data = { ...episode, title: 'He said: "go"\n# not a heading', credits: ["Camera: A", "Music: B"], approximate: true, happened: "2026", poster: "/documentary/x/p.jpg", posterAlt: "It’s — a still" };
  const { fields } = validateWork("episode", data, "Notes.");
  const back = fromFile("episode", toFile("episode", fields!, "Notes.\r\n\r\nMore."));
  assert.deepEqual(back.fields, fields);
  assert.equal(back.body.trim(), "Notes.\n\nMore.");
});
