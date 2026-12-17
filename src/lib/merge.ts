import { schema, get, lookup, type Study, type Log, type Entry } from "./model.ts";

// Old plans have no item IDs. Give every existing item a predictable identity
// before it is edited so two tabs starting from the same row agree.
export function normalize(value: unknown): Study {
  const plan = schema.parse(value);
  plan.sessions.forEach((x, i) => {
    x.id ??= "legacy-session-" + i;
  });
  for (const [k, v] of Object.entries(plan.problems)) {
    v.history.forEach((h, i) => {
      h.id ??= "legacy-" + k + "-" + i;
    });
  }
  if (plan.timer) plan.timer.id ??= "legacy-timer-" + plan.timer.d + "-" + plan.timer.at;
  return plan;
}

function same<T>(a: T, b: T) {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}
function changed<T>(base: T, local: T, remote: T) {
  return same(base, local) ? remote : local;
}

function mergeEntries(base: Entry[], local: Entry[], remote: Entry[]) {
  const original = new Map(base.map((x) => [x.id, x]));
  const edits = new Map(local.map((x) => [x.id, x]));
  const byId = new Map(remote.map((x) => [x.id, x]));
  for (const [id, old] of original) {
    const l = edits.get(id),
      r = byId.get(id);
    if (!l) {
      byId.delete(id);
      continue;
    }
    if (!r) continue; // A deleted session must not reappear.
    byId.set(id, {
      id,
      d: changed(old.d, l.d, r.d),
      date: changed(old.date, l.date, r.date),
      memo: changed(old.memo, l.memo, r.memo),
      sec: changed(old.sec, l.sec, r.sec),
    });
  }
  for (const x of local) if (!original.has(x.id) && !byId.has(x.id)) byId.set(x.id, x);
  return Array.from(byId.values());
}

// Use a three-way merge only after the server rejects a stale revision.
// Replay fields that changed locally. Keep unrelated server changes intact.
export function merge(base: Study, local: Study, remote: Study): Study {
  if (local.generation !== base.generation) return local;
  if (remote.generation !== base.generation) return remote;
  const versions = new Map(
    [...(remote.versions ?? []), ...(local.versions ?? [])].map((x) => [x.id, x]),
  );
  function text(label: string, b = "", l = "", r = "") {
    if (l === b) return r;
    if (
      r !== b &&
      l !== r &&
      r &&
      ![...versions.values()].some((v) => v.body === r && v.label === label)
    ) {
      const id = crypto.randomUUID();
      versions.set(id, { id, label, body: r, date: new Date().toISOString() });
    }
    return l;
  }
  function maps<T>(b: Record<string, T>, l: Record<string, T>, r: Record<string, T>) {
    const out = { ...r };
    for (const id of Object.keys(b)) if (!(id in l)) delete out[id];
    for (const [id, item] of Object.entries(l)) if (!same(item, b[id])) out[id] = item;
    return out;
  }
  const programs = maps(base.programs, local.programs, remote.programs);
  for (const [id, l] of Object.entries(local.programs)) {
    const b = base.programs[id],
      r = remote.programs[id];
    if (!r || same(b, l)) continue;
    programs[id] = {
      ...l,
      code: text(l.title + " · C++", b?.code, l.code, r.code),
      input: text(l.title + " · stdin", b?.input, l.input, r.input),
      expected: text(l.title + " · expected", b?.expected, l.expected, r.expected),
    };
  }
  const exams = maps(base.exams, local.exams, remote.exams);
  for (const [id, l] of Object.entries(local.exams)) {
    const b = base.exams[id],
      r = remote.exams[id];
    if (!r || !b || same(b, l)) continue;
    if (r.finished) {
      exams[id] = r;
      continue;
    }
    const answers = maps(b.answers, l.answers, r.answers),
      results = { ...r.results };
    for (const key of Object.keys(answers))
      if (l.answers[key] !== b.answers[key] || l.results[key] !== b.results[key])
        results[key] = l.results[key] ?? 0;
    exams[id] = { ...l, answers, results };
  }
  const log = { ...remote.log },
    problems = { ...remote.problems };
  for (const [k, l] of Object.entries(local.log)) {
    const b = base.log[k] ?? {},
      r = remote.log[k] ?? {};
    if (same(l, b)) continue;
    const merged: Log = { ...r };
    for (const key of ["learn", "build", "reflect", "rest", "scored"] as const) {
      if (l[key] !== b[key]) merged[key] = l[key];
    }
    if (l.date !== b.date) merged.date = l.date;
    if (!same(b.score, l.score)) merged.score = l.score;
    if (l.notes !== b.notes) merged.notes = text("Day " + k, b.notes, l.notes, r.notes);
    log[k] = merged;
  }
  for (const [k, l] of Object.entries(local.problems)) {
    const b = get(base, +k),
      r = get(remote, +k);
    if (same(b, l)) continue;
    const history = new Map([...r.history, ...l.history].map((x) => [x.id, x]));
    const attempted = l.history.length > b.history.length || l.s !== b.s;
    const rescheduled = attempted || b.step !== l.step || b.due !== l.due;
    const props = { ...r };
    for (const key of [
      "bookmark",
      "minutes",
      "confidence",
      "timeCost",
      "spaceCost",
      "pattern",
      "difficulty",
    ] as const)
      if (l[key] !== b[key]) Object.assign(props, { [key]: l[key] });
    problems[k] = {
      ...props,
      s: attempted ? l.s : r.s,
      step: rescheduled ? l.step : r.step,
      due: rescheduled ? l.due : r.due,
      note: text(lookup(local, +k)?.name ?? "Problem " + k, b.note, l.note, r.note),
      history: Array.from(history.values()),
    };
  }
  const sessions = mergeEntries(base.sessions, local.sessions, remote.sessions);
  let timer = changed(base.timer, local.timer, remote.timer);
  if (base.timer && base.timer.id === local.timer?.id && remote.timer?.id !== base.timer.id)
    timer = remote.timer;
  if (base.timer && !local.timer && remote.timer && remote.timer.id !== base.timer.id)
    timer = remote.timer;
  if (timer && sessions.some((x) => x.id === timer?.id)) timer = null;
  const focus =
    base.focus?.id && remote.focus?.id !== base.focus.id && local.focus?.id === base.focus.id
      ? remote.focus
      : changed(base.focus, local.focus, remote.focus);
  if (focus) timer = null;
  return {
    ...remote,
    programs,
    exams,
    mistakes: maps(base.mistakes, local.mistakes, remote.mistakes),
    checks: maps(base.checks, local.checks, remote.checks),
    custom: maps(base.custom, local.custom, remote.custom),
    schedule: maps(base.schedule, local.schedule, remote.schedule),
    focus,
    log,
    problems,
    sessions,
    timer,
    name: changed(base.name, local.name, remote.name),
    start: changed(base.start, local.start, remote.start),
    goal: changed(base.goal, local.goal, remote.goal),
    day: changed(base.day, local.day, remote.day),
    theme: changed(base.theme, local.theme, remote.theme),
    versions: [...versions.values()],
  };
}
