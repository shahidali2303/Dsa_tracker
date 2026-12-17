import test from "node:test";
import assert from "node:assert/strict";
import {
  days,
  tasks,
  studies,
  progress,
  record,
  get,
  fresh,
  plus,
  schema,
  queue,
  streak,
  elapsed,
  total,
  pause,
  score,
} from "../src/lib/model.ts";
test("90-day curriculum preserves task IDs and all 11 mocks", () => {
  assert.equal(days.length, 90);
  assert.equal(studies.length, 78);
  assert.equal(studies.filter((d) => /^Mock /.test(d.title)).length, 11);
  assert.equal(tasks.length, 156);
  assert.equal(new Set(tasks.map((t) => t.name)).size, 152);
  assert.equal(tasks[0].url, "https://leetcode.com/problems/running-sum-of-1d-array/");
  assert.equal(tasks.at(-1)?.name, "Maximum Width of Binary Tree");
  tasks.forEach((t, i) => assert.equal(t.id, i));
});
test("existing v1 Supabase plans load without a theme field, invalid data is rejected", () => {
  const s = schema.parse({
    v: 1,
    name: "Nitin",
    start: "2026-12-16",
    day: 1,
    goal: 240,
    log: { 1: { learn: true, notes: "const &" } },
    problems: {
      0: {
        s: 2,
        step: 0,
        note: "demo",
        history: [{ s: 2, date: "2026-12-16", review: false }],
        due: "2026-12-17",
      },
    },
    sessions: [{ d: 1, date: "2026-12-16", sec: 2400, memo: "C++" }],
    timer: null,
  });
  assert.equal(total(s, 1), 2400);
  assert.equal(s.log[1].notes, "const &");
  assert.equal(queue(s, "2026-12-16").length, 0);
  assert.equal(queue(s, "2026-12-17").length, 1);
  for (const change of [
    { day: 91 },
    { v: 2 },
    { start: "2026-02-30" },
    { problems: { "-1": s.problems[0] } },
    { sessions: [{ d: 1 }] },
  ])
    assert.equal(schema.safeParse({ ...s, ...change }).success, false);
});
test("day completion, assisted attempts, optional tasks, required doubles, scoring and rest", () => {
  for (const d of days) {
    const s = fresh();
    assert.equal(progress(s, d).done, false);
    s.log[d.d] = { learn: true, build: true, reflect: true, rest: true };
    if (!d.rest) {
      s.problems[d.items[0].id] = record(get(s, 0), 2);
      if ([83, 87].includes(d.d)) {
        s.problems[d.items[1].id] = record(get(s, 1), 3);
      }
      if (d.mock) {
        assert.equal(progress(s, d).done, false);
        s.log[d.d].scored = true;
      }
    }
    assert.equal(progress(s, d).done, true, "Day " + d.d);
  }
  assert.equal(score({ score: [true, true, true, false, true] }), 4);
});
test("review intervals, resets, leap day and streaks", () => {
  const s = fresh();
  let d = "2028-02-28",
    x = record(get(s, 0), 2, false, d);
  assert.equal(plus(d, 1), "2028-02-29");
  assert.equal(x.due, "2028-03-01");
  for (const n of [3, 7, 15, 30, 0]) {
    d = x.due!;
    x = record(x, 3, true, d);
    assert.equal(x.due, n ? plus(d, n) : null);
  }
  x = record(x, 4, true, d);
  assert.equal(x.step, 0);
  assert.equal(x.due, plus(d, 1));
  s.log[1] = { date: "2028-02-28" };
  s.log[2] = { date: "2028-02-29" };
  assert.equal(streak(s, "2028-03-01"), 2);
  assert.equal(streak(s, "2028-03-02"), 0);
});
test("timer and pause preserve previous seconds", () => {
  assert.equal(elapsed({ d: 2, at: 1000, sec: 13 }, 3500), 15);
  const s = fresh();
  s.timer = { d: 3, at: 0, sec: 9 };
  assert.deepEqual(pause(s).timer, s.timer);
});
