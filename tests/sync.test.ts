import { Tracker, type Store, type Snapshot } from "../src/lib/sync.ts";
import { fresh, record, get } from "../src/lib/model.ts";
import assert from "node:assert/strict";
import test from "node:test";

function db() {
  let row: Snapshot | null = { state: fresh(), revision: "r0" };
  const store: Store = {
    async read() {
      return structuredClone(row);
    },
    async write(next, rev) {
      if ((row?.revision ?? null) !== rev) return false;
      row = structuredClone(next);
      return true;
    },
  };
  return {
    store,
    clear() {
      row = null;
    },
  };
}
function open(store: Store) {
  return new Tracker(store, fresh(), () => {});
}
test("first visit creates a saved plan and later sessions retrieve it", async () => {
  const { store, clear } = db();
  clear();
  const t = open(store);
  await t.load();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(t.status, "ready");
  t.edit((s) => ({ ...s, day: 77 }));
  await t.flush();
  const second = open(store);
  await second.load();
  assert.equal(second.state.day, 77);
  t.dispose();
});
test("concurrent edits to separate fields are saved without intervention", async () => {
  const { store } = db(),
    a = open(store),
    b = open(store);
  await Promise.all([a.load(), b.load()]);
  a.edit((s) => ({ ...s, theme: "dark", log: { 1: { learn: true } } }));
  b.edit((s) => ({ ...s, day: 3, log: { 1: { build: true } } }));
  await Promise.all([a.flush(), b.flush()]);
  assert.equal(a.status, "ready");
  assert.equal(b.status, "ready");
  assert.equal(b.state.day, 3);
  assert.equal(b.state.theme, "dark");
  assert.deepEqual(b.state.log[1], { learn: true, build: true });
  await a.load();
  assert.deepEqual(a.state, b.state);
  assert.equal(b.dirty, false);
  a.dispose();
  b.dispose();
});
test("new edits queued during a request are retained", async () => {
  const { store } = db(),
    t = open(store);
  await t.load();
  t.edit((s) => ({ ...s, day: 12 }));
  const saving = t.flush();
  t.edit((s) => ({ ...s, name: "Next" }));
  await saving;
  const doc = await store.read();
  assert.equal(doc?.state.day, 12);
  assert.equal(doc?.state.name, "Next");
  t.dispose();
});
test("network response lost after commit does not force an accidental conflict", async () => {
  const { store } = db(),
    write = store.write;
  store.write = async (next, rev) => {
    await write(next, rev);
    throw Error("lost response");
  };
  const t = open(store);
  await t.load();
  t.edit((s) => ({ ...s, day: 7 }));
  await t.flush();
  assert.equal(t.status, "failed");
  assert.ok(t.dirty);
  store.write = write;
  await t.flush();
  assert.equal(t.status, "ready");
  assert.equal(t.dirty, false);
  t.dispose();
});
test("failed initial reads cannot create or overwrite data", async () => {
  const { store } = db();
  const t = open({
    ...store,
    read: async () => {
      throw Error("offline");
    },
  });
  await t.load();
  t.edit((s) => ({ ...s, day: 35 }));
  await t.flush();
  assert.equal(t.status, "unavailable");
  assert.equal((await store.read())?.state.day, 1);
});
test("two clients creating a plan concurrently converge on one row", async () => {
  const { store, clear } = db();
  clear();
  const a = open(store),
    b = open(store);
  await Promise.all([a.load(), b.load()]);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(a.status, "ready");
  assert.equal(b.status, "ready");
  await a.load();
  assert.equal(a.revision, b.revision);
});
test("simultaneous notes retain both versions and both problem attempts", async () => {
  const { store } = db();
  const a = open(store),
    b = open(store);
  await Promise.all([a.load(), b.load()]);
  for (const [i, t] of [a, b].entries()) {
    t.edit((s) => ({
      ...s,
      log: { 3: { notes: "day " + i } },
      problems: { 0: { ...record(get(s, 0), 2), note: "problem " + i } },
      sessions: [{ id: "session" + i, d: 3, date: "2026-12-16", memo: "practice", sec: 160 }],
    }));
    await t.flush();
  }
  const c = open(store);
  await c.load();
  assert.equal(c.state.versions?.length, 2);
  assert.deepEqual(
    c.state.versions?.map((v) => v.body),
    ["day 0", "problem 0"],
  );
  assert.equal(c.state.log[3].notes, "day 1");
  assert.equal(c.state.problems[0].history.length, 2);
  assert.equal(c.state.problems[0].note, "problem 1");
  assert.equal(c.state.sessions.length, 2);
  assert.equal(c.status, "ready");
});
test("two tabs finishing one timer record only one session", async () => {
  const { store } = db(),
    a = open(store),
    b = open(store);
  await a.load();
  a.edit((s) => ({ ...s, timer: { id: "one", d: 2, sec: 90, at: 0 } }));
  await a.flush();
  await b.load();
  for (const t of [a, b]) {
    t.edit((s) => ({
      ...s,
      sessions: [{ id: s.timer!.id, d: 2, sec: 90, date: "2026-12-16", memo: "timer" }],
      timer: null,
    }));
    await t.flush();
  }
  assert.equal(b.state.sessions.length, 1);
  assert.equal(b.state.timer, null);
});
test("deleting an old session and editing a different session keep the correct records", async () => {
  const { store } = db();
  const a = open(store),
    b = open(store);
  await a.load();
  a.edit((s) => ({
    ...s,
    sessions: [1, 2].map((d) => ({ d, sec: 60, date: "2026-12-16", memo: "old" })),
  }));
  await a.flush();
  const c = open(store);
  await c.load();
  await b.load();
  c.edit((s) => ({ ...s, sessions: s.sessions.slice(1) }));
  await c.flush();
  b.edit((s) => ({ ...s, sessions: s.sessions.map((x) => (x.d === 2 ? { ...x, sec: 75 } : x)) }));
  await b.flush();
  assert.equal(b.state.sessions.length, 1);
  assert.equal(b.state.sessions[0].sec, 75);
  assert.equal(b.state.sessions[0].d, 2);
});
test("a reset on another device cannot be undone by an old tab", async () => {
  const { store } = db(),
    a = open(store),
    b = open(store);
  await a.load();
  await b.load();
  a.edit(() => ({ ...fresh(), generation: "new-plan" }));
  await a.flush();
  b.edit((s) => ({ ...s, day: 32, log: { 32: { learn: true } } }));
  await b.flush();
  assert.equal(b.state.day, 1);
  assert.deepEqual(b.state.log, {});
});
test("changes made during conflict resolution also reach the database", async () => {
  const { store } = db(),
    a = open(store),
    b = open(store);
  await a.load();
  await b.load();
  a.edit((s) => ({ ...s, day: 9 }));
  await a.flush();
  const read = store.read;
  store.read = async () => {
    b.edit((s) => ({ ...s, goal: 120 }));
    return read();
  };
  b.edit((s) => ({ ...s, theme: "dark" }));
  await b.flush();
  const data = await read();
  assert.equal(data?.state.theme, "dark");
  assert.equal(data?.state.day, 9);
  assert.equal(data?.state.goal, 120);
  b.dispose();
});
test("temporary write failure is retried without a click", async () => {
  const { store } = db(),
    a = open(store);
  await a.load();
  const write = store.write;
  store.write = async () => {
    throw Error("offline");
  };
  a.edit((s) => ({ ...s, goal: 60 }));
  await a.flush();
  assert.equal(a.status, "failed");
  assert.equal(a.dirty, true);
  store.write = write;
  await new Promise((resolve) => setTimeout(resolve, 1400));
  assert.equal(a.status, "ready");
  assert.equal((await store.read())?.state.goal, 60);
  a.dispose();
});
