import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

const folder = path.join(import.meta.dirname, "../public/plan");
const load = (file: string) => import(path.join(folder, file));
const row = (name: string, action: string, more = {}) => ({ role: { id: "", name }, action, day: "", time: "", ambition: "", horizon: "month", ...more });
const empty = () => ({ roles: [] as { id: string; name: string }[], weeklyPlans: {} as Record<string, { items: { role: string; action: string }[] }>, weeklyReviews: {}, plans: [] });

test("every line the narrator says has a recording, and no recording is left over", async () => {
  const [{ weeklyLines }, { primingLines }] = [await load("narration.js"), await load("plan-logic.js")];
  const recorded: Record<string, { file: string }> = JSON.parse(readFileSync(path.join(folder, "voice/lines.json"), "utf8"));
  const said = new Set<string>([...weeklyLines(), ...primingLines()]);
  assert.deepEqual([...said].filter((line) => !recorded[line]), []);
  assert.deepEqual(Object.keys(recorded).filter((line) => !said.has(line)), []);
  assert.deepEqual(readdirSync(path.join(folder, "voice")).sort(), [...new Set(Object.values(recorded).map(({ file }) => file)), "lines.json"].sort());
});

test("the session never mentions a board it doesn't have", () => {
  for (const file of readdirSync(folder).filter((name) => /\.(m?js|html|css)$/.test(name))) {
    const text = readFileSync(path.join(folder, file), "utf8").replace("'daily-matrix-board'", "");
    assert.doesNotMatch(text, /\bmatrix\b|your board|\bhabits?\b/i, file);
  }
});

test("saving a week keeps its roles, and saving it twice changes nothing", async () => {
  const { applyWeek, checkWeek, weekRecord } = await load("week.js");
  const rows = [row("Friend", "Call Sam", { day: "2027-01-05", time: "morning" }), row("Student", "Finish the essay"), row("Runner", "Run on Tuesday")];
  const store = empty();
  applyWeek(store, { week: "2027-01-03", rows, stamp: "one" });
  const once = structuredClone(store);
  applyWeek(store, { week: "2027-01-03", rows, stamp: "one" });
  assert.deepEqual(store, once);
  assert.deepEqual(store.roles.map((role) => role.name), ["Friend", "Student", "Runner"]);
  assert.equal(weekRecord(store, "2027-01-03").items[0].time, "morning");
  assert.equal(checkWeek({ rows: rows.slice(0, 2) }).row, 0);
  assert.equal(checkWeek({ rows: [rows[0], rows[1], row("Runner", "  ")] }).row, 2);
  assert.equal(checkWeek({ rows: [rows[0], rows[1], row("Runner", "call sam")] }).row, 2);
});
