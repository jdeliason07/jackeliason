import assert from "node:assert/strict";
import test from "node:test";
import { deliberateMove, idleTimer, mayRest, type Scene } from "@/lib/idle";
import { renderMarkdown, openingOf } from "@/lib/markdown";
import { readMarks, resumeFrom, saveMark } from "@/lib/progress";

const idle: Scene = { enabled: true, reducedMotion: false, saveData: false, visible: true, focused: true, coverInView: true, somethingOpen: false, typing: false, selecting: false, playing: false };

test("the screensaver starts only when every condition holds", () => {
  assert.ok(mayRest(idle));
  for (const [key, value] of Object.entries(idle)) assert.equal(mayRest({ ...idle, [key]: !value }), false, key);
});

function clock() {
  let now = 0;
  let next = 1;
  const timers = new Map<number, { at: number; run: () => void }>();
  return {
    set: (run: () => void, ms: number) => (timers.set(next, { at: now + ms, run }), next++),
    clear: (id: number) => void timers.delete(id),
    pass: (seconds: number) => {
      const end = now + seconds * 1000;
      for (;;) {
        const due = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].run();
      }
      now = end;
    },
  };
}

test("it waits 75 seconds from the last touch", () => {
  const time = clock();
  let rested = 0;
  const timer = idleTimer({ scene: () => idle, rest: () => rested++, clock: time });
  timer.touch();
  time.pass(60);
  timer.touch();
  time.pass(74);
  assert.equal(rested, 0);
  time.pass(1);
  assert.equal(rested, 1);
  time.pass(600);
  assert.equal(rested, 1);
});

test("while it isn't allowed it keeps waiting; once it is, it can start", () => {
  const time = clock();
  let scene: Scene = { ...idle, coverInView: false };
  let rested = 0;
  const timer = idleTimer({ scene: () => scene, rest: () => rested++, clock: time });
  timer.touch();
  time.pass(1000);
  assert.equal(rested, 0);
  scene = idle;
  time.pass(75);
  assert.equal(rested, 1);
});

test("after waking, the count starts from the next ordinary touch", () => {
  const time = clock();
  let rested = 0;
  const timer = idleTimer({ scene: () => idle, rest: () => rested++, clock: time });
  timer.touch();
  time.pass(75);
  timer.wake();
  time.pass(500);
  assert.equal(rested, 1);
  timer.touch();
  time.pass(75);
  assert.equal(rested, 2);
});

test("a jittering mouse doesn't wake it, a meant movement does", () => {
  const moved = deliberateMove();
  assert.equal(moved(100, 100), false);
  assert.equal(moved(103, 98), false);
  assert.equal(moved(100, 101), false);
  assert.equal(moved(115, 100), true);
});

const listed = [
  { ref: "chapter/a", title: "A", href: "/autobiography/a" },
  { ref: "chapter/b", title: "B", href: "/autobiography/b" },
];

test("a reader resumes what they left, or goes on from what they finished", () => {
  assert.equal(resumeFrom({}, listed), null);
  assert.deepEqual(resumeFrom({ "chapter/a": { title: "A", at: 1, share: 0.4 } }, listed), { title: "A", href: "/autobiography/a#resume", seconds: undefined, next: false });
  assert.equal(resumeFrom({ "chapter/a": { title: "A", at: 1, share: 1, done: true } }, listed)!.href, "/autobiography/b");
  assert.equal(resumeFrom({ "chapter/b": { title: "B", at: 1, share: 1, done: true } }, listed), null);
  assert.equal(resumeFrom({ "chapter/gone": { title: "Gone", at: 1, share: 0.5 } }, listed), null);
  const film = [{ ref: "episode/e", title: "E", href: "/documentary/e" }];
  assert.deepEqual(resumeFrom({ "episode/e": { title: "E", at: 1 } }, film), { title: "E", href: "/documentary/e", seconds: undefined, next: false });
});

test("damaged storage is treated as empty", () => {
  let value = "{not json";
  const store = { getItem: () => value, setItem: (_: string, next: string) => void (value = next) };
  assert.deepEqual(readMarks(store), {});
  saveMark(store, "chapter/a", { title: "A", at: 1 });
  assert.equal(readMarks(store)["chapter/a"].title, "A");
});

test("Markdown can't smuggle in HTML, and a titled image gets a caption", async () => {
  const jpeg = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGP4z8DwHwQZGBgAKOQF+7yUjiQAAAAASUVORK5CYII=", "base64"));
  const html = await renderMarkdown('<script>alert(1)</script>\n\n[x](javascript:alert(1))\n\n![Two people](/a.png "On the water")', { source: "t", readImage: async () => jpeg });
  assert.ok(!/script/i.test(html));
  assert.match(html, /<figure><img src="\/a\.png" alt="Two people" width="2" height="1"[^>]*><figcaption>On the water<\/figcaption><\/figure>/);
});

test("an opening is plain words, cut between words", () => {
  const opening = openingOf("## Heading\n\n![x](a.jpg)\n\nOne *two* [three](https://a.com) four five six seven.", 5);
  assert.deepEqual(opening, ["One two three four five…"]);
});
