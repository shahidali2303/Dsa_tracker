import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  get,
  record,
  settle,
  queue,
  schema,
  catalog,
  plus,
  studies,
  lesson,
  remaining,
  type Study,
} from "../src/lib/model.ts";
import { activity, rebalance, mastery } from "../src/lib/metrics.ts";
import { merge } from "../src/lib/merge.ts";
import { trace } from "../src/lib/visual.ts";
import { sets, matches } from "../src/lib/assess.ts";
import { execute } from "../supabase/functions/run-cpp/runner.ts";
const day = "2026-12-16";
test("every study day has a runnable lesson, a check, trace and analysis", () => {
  for (const d of studies) {
    const l = lesson(d.d)!;
    assert.ok(
      l.code.includes("int main(") && l.expected.length && l.trap && l.trace && l.idea && l.cost,
    );
  }
});
test("adaptive revision responds to confidence, assistance and failure", () => {
  const x = get(fresh(), 0);
  for (const [status, confidence, n] of [
    [4, 4, 1],
    [1, 5, 1],
    [2, 5, 2],
    [3, 1, 2],
    [3, 2, 4],
    [3, 3, 4],
    [3, 4, 7],
    [3, 5, 15],
  ]) {
    const p = record({ ...x, confidence, minutes: 21 }, status, false, day);
    assert.equal(p.due, plus(day, n));
    assert.equal(p.history[0].minutes, 21);
  }
});
test("custom problems enter reviews, analytics and the account schema", () => {
  const s = fresh(),
    id = 1700000000000001;
  s.custom[id] = {
    id,
    d: 1,
    w: 0,
    j: 2,
    name: "Tricky",
    url: "https://example.com/problem",
    platform: "Other",
  };
  s.problems[id] = record(get(s, id), 4, false, day);
  assert.equal(catalog(s).length, 157);
  assert.equal(queue(schema.parse(s), plus(day, 1))[0].id, id);
  assert.equal(activity(s)[day], 1);
  s.custom[id].url = "javascript:alert(1)";
  assert.equal(schema.safeParse(s).success, false);
});
test("catch-up preserves rest and complete dates and packs partial days", () => {
  const s = fresh();
  s.start = day;
  s.log[1] = { learn: true, build: true, reflect: true };
  s.problems[0] = record(get(s, 0), 3);
  s.log[2] = s.log[3] = { learn: true, build: true };
  const plan = rebalance(s, plus(day, 6));
  assert.equal(plan.overdue.length, 5);
  assert.equal(plan.schedule[1], undefined);
  assert.equal(plan.schedule[7], undefined);
  assert.equal(plan.schedule[2], plus(day, 7));
  assert.equal(plan.schedule[2], plan.schedule[3]);
  assert.equal(plan.schedule[4], plus(day, 8));
  assert.deepEqual(s.schedule, {});
});
test("mastery requires successful retries and checks for the top score", () => {
  const s = fresh();
  assert.equal(mastery(s)[0].score, 0);
  for (let i = 1; i <= 6; i++) {
    s.log[i] = { learn: true, build: true, reflect: true };
    s.checks[i] = { correct: true, first: true, tries: 1, date: day };
  }
  for (let i = 0; i < 12; i++) s.problems[i] = record(get(s, i), 3, false, day);
  assert.equal(mastery(s)[0].score, 85);
  for (let i = 0; i < 12; i++) s.problems[i] = record(get(s, i), 3, true, plus(day, 7));
  assert.equal(mastery(s)[0].score, 100);
});
test("focus survives a reload, deduplicates across tabs, and never logs break time", () => {
  const s = fresh();
  s.focus = {
    id: crypto.randomUUID(),
    mode: "work",
    until: 2000000,
    d: 1,
    length: 1500,
    left: 1500,
    breakMinutes: 5,
  };
  assert.equal(remaining(s.focus, 1999999), 1);
  const a = settle(schema.parse(s), 2000001);
  assert.equal(a.focus?.mode, "break");
  assert.equal(a.sessions[0].sec, 1500);
  const b = settle(s, 2600000);
  assert.equal(b.focus, null);
  assert.equal(merge(s, a, b).sessions.length, 1);
  assert.equal(settle(a, 2600000).sessions.length, 1);
});
test("assessment deadlines close saved attempts once, retaining prior results", () => {
  const s = fresh(),
    id = crypto.randomUUID();
  s.exams[id] = {
    id,
    date: day,
    started: 1000,
    deadline: 2000,
    set: 0,
    answers: { 0: "abc" },
    results: { 0: 2 },
  };
  assert.equal(settle(s, 1999), s);
  const a = settle(s, 3000);
  assert.equal(a.exams[id].finished, 2000);
  assert.equal(a.exams[id].results[0], 2);
  assert.equal(settle(a, 4000), a);
  assert.ok(matches(" 3\n4 ", "3 4"));
  assert.ok(!matches("3 4", "34"));
  assert.equal(sets.flatMap((x) => x.questions).length, 6);
});
test("independent reference algorithms validate all 24 assessment cases", () => {
  const references = [
    (s: string) => {
      const a = s.split(/\s+/).map(Number).slice(1);
      return a.indexOf(Math.max(...a)) + 1;
    },
    (s: string) => [...s].find((c) => s.indexOf(c) === s.lastIndexOf(c)) ?? -1,
    (s: string) => {
      const [n, k, ...a] = s.split(/\s+/).map(Number);
      return Math.min(
        ...Array.from({ length: n - k + 1 }, (_, i) => a.slice(i, i + k).reduce((x, y) => x + y)),
      );
    },
    (s: string) => {
      const [, d, ...a] = s.split(/\s+/).map(Number);
      for (let cap = Math.max(...a); ; cap++) {
        let count = 1,
          w = 0;
        for (const x of a) {
          if (x + w > cap) {
            w = 0;
            count++;
          }
          w += x;
        }
        if (count <= d) return cap;
      }
    },
    (s: string) => {
      const [n, ...a] = s.split(/\s+/).map(Number);
      let best = 0;
      for (let i = 0; i < 2 ** n; i++)
        if (!(i & (i << 1)))
          best = Math.max(
            best,
            a.reduce((sum, x, k) => sum + (i & (1 << k) ? x : 0), 0),
          );
      return best;
    },
    (s: string) => {
      const [n, k, ...a] = s.split(/\s+/).map(Number);
      let best = 0;
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j <= n; j++)
          if (a.slice(i, j).filter((v) => !v).length <= k) best = Math.max(best, j - i);
      return best;
    },
  ];
  sets
    .flatMap((x) => x.questions)
    .forEach((q, i) =>
      q.cases.forEach(([input, expected]) =>
        assert.equal(String(references[i](input)), expected, q.title),
      ),
    );
});
test("six visual traces include correct final answers and immutable intermediate steps", () => {
  const a = [4, 1, 2, 5];
  assert.match(trace(0, a, 4).at(-1)!.text, /index 2/);
  assert.match(trace(0, a, 6).at(-1)!.text, /absent/);
  assert.deepEqual(trace(1, a, 0).at(-1)!.a, [1, 2, 4, 5]);
  assert.deepEqual(trace(1, a, 0)[0].a, a);
  assert.match(trace(2, a, 7).at(-1)!.text, /Pair found/);
  assert.match(trace(3, a, 2).at(-1)!.text, /is 7/);
  assert.match(trace(4, a, 0).at(-1)!.state, /5, 2, 5, —/);
  assert.match(trace(5, a, 0).at(-1)!.text, /is 9/);
  assert.throws(() => trace(3, a, 8));
});
test("concurrent program changes retain previous code and distinct updates", () => {
  const s = fresh(),
    a = structuredClone(s),
    b = structuredClone(s);
  const program: Study["programs"][string] = {
    title: "Scratchpad",
    code: "a",
    input: "",
    expected: "",
    date: day,
  };
  a.programs.scratch = program;
  b.programs.scratch = { ...program, code: "b", input: "9" };
  const m = merge(s, a, b);
  assert.equal(m.programs.scratch.code, "a");
  assert.equal(m.programs.scratch.input, "9");
  assert.equal(m.versions?.[0].body, "b");
});
test("runner submits only a fixed language and sandbox limits, and decodes compiler diagnostics", async () => {
  let requests = 0;
  const mock: typeof fetch = async (url, o) => {
    requests++;
    if (requests === 1) {
      const args = JSON.parse(String(o?.body));
      assert.equal(atob(args.stdin), "14");
      assert.equal(args.language_id, 54);
      assert.equal(args.enable_network, false);
      assert.equal(args.cpu_time_limit, 2);
      return Response.json({ token: "abc" });
    }
    assert.match(String(url), /submissions\/abc/);
    return Response.json({
      status: { id: 6, description: "Compilation Error" },
      compile_output: btoa("line 2"),
    });
  };
  const r = await execute(
    { url: "https://example.invalid", language: 54, key: "" },
    "source",
    "14",
    mock,
  );
  assert.equal(r.ok, false);
  assert.equal(r.diagnostic, "line 2");
});
