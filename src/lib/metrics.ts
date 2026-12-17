import {
  days,
  studies,
  progress,
  plus,
  scheduled,
  queue,
  catalog,
  get,
  weeks,
  type Study,
} from "./model.ts";
export function rebalance(s: Study, today: string) {
  const schedule = { ...s.schedule };
  const fixed = new Set(
    days.filter((d) => d.rest || progress(s, d).done).map((d) => scheduled(s, d.d)),
  );
  const pending = studies.filter((d) => !progress(s, d).done);
  const overdue = pending.filter((d) => scheduled(s, d.d) < today);
  let date = today > s.start ? today : s.start,
    used = 0;
  const reviews = queue(s, today).length;
  for (const d of pending) {
    const p = progress(s, d),
      cost = Math.ceil((s.goal * (p.max - p.n)) / p.max);
    while (
      fixed.has(date) ||
      (Math.round((Date.parse(date) - Date.parse(s.start)) / 86400000) + 1) % 7 === 0 ||
      used + cost > s.goal
    ) {
      date = plus(date, 1);
      used = 0;
    }
    schedule[d.d] = date;
    used += cost;
  }
  return {
    schedule,
    overdue,
    reviews,
    pending,
    end: days
      .map((d) => schedule[d.d] || scheduled(s, d.d))
      .sort()
      .at(-1)!,
  };
}
export function activity(s: Study) {
  const map: Record<string, number> = {};
  const add = (date?: string) => {
    if (date) map[date] = (map[date] || 0) + 1;
  };
  s.sessions.forEach((x) => add(x.date));
  Object.values(s.problems).forEach((x) => x.history.forEach((h) => add(h.date)));
  for (const obj of [s.log, s.checks, s.programs, s.exams])
    Object.values(obj).forEach((x) => add(x.date));
  Object.values(s.mistakes)
    .filter((x) => !x.hidden)
    .forEach((x) => add(x.date));
  return map;
}
export function mastery(s: Study) {
  const ts = catalog(s);
  return weeks.map((w, i) => {
    const ds = studies.filter((d) => d.w === i),
      ps = ts.filter((t) => t.w === i).map((t) => get(s, t.id));
    const checks = ds.filter((d) => s.checks[d.d]?.correct).length,
      coverage = ds.filter((d) => progress(s, d).done).length;
    const solo = ps.filter((p) => p.s === 3).length,
      recall = ps.filter((p) => p.history.filter((h) => h.review).at(-1)?.s === 3).length;
    return {
      topic: w.topic,
      score: Math.round(
        (25 * (checks + coverage)) / ds.length + (35 * solo + 15 * recall) / ps.length,
      ),
      checks,
      coverage,
      solo,
      recall,
      n: ps.length,
      day: (ds.find((d) => !s.checks[d.d]?.correct) || ds[0]).d,
    };
  });
}
