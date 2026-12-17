import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Timer, Pause, Play, X } from "lucide-react";
import type { ViewProps } from "../Workspace";
import {
  dateKey,
  dateObj,
  days,
  scheduled,
  queue,
  progress,
  fmt,
  duration,
  remaining,
  pad,
  plus,
  get,
  catalog,
  info,
} from "../lib/model";
import { rebalance, activity, mastery } from "../lib/metrics";
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { cn } from "../lib/utils";
export const clock = (n: number) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
export function useNow(active: boolean) {
  const [now, set] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    set(Date.now());
    const t = setInterval(() => set(Date.now()), 500);
    return () => clearInterval(t);
  }, [active]);
  return now;
}
export function Focus({ s, edit, visit, floating }: ViewProps & { floating?: boolean }) {
  const f = s.focus,
    now = useNow(!!f),
    [minutes, set] = useState(25),
    [rest, change] = useState(5);
  if (f && floating)
    return (
      <div className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-white/20 bg-[#113d32] p-2 text-white shadow-xl">
        <button className="px-2 text-sm whitespace-nowrap" onClick={() => visit(f.d)}>
          Day {f.d} · {f.mode === "work" ? "Focus" : "Break"}
        </button>
        <b className="font-mono">{clock(remaining(f, now))}</b>
        <Button
          variant="ghost"
          className="text-white"
          size="icon"
          aria-label={f.until ? "Pause" : "Resume"}
          onClick={() =>
            edit((v) => ({
              ...v,
              focus: { ...f, left: remaining(f), until: f.until ? 0 : Date.now() + 1000 * f.left },
            }))
          }
        >
          {f.until ? <Pause /> : <Play />}
        </Button>
        <Button
          variant="ghost"
          className="text-white"
          size="icon"
          aria-label="Stop Pomodoro"
          onClick={() => {
            if (f.mode === "break" || confirm("Discard this unfinished focus session?"))
              edit((v) => ({ ...v, focus: null }));
          }}
        >
          <X />
        </Button>
      </div>
    );
  return (
    <Card className="space-y-3">
      <div className="between">
        <h2>Pomodoro</h2>
        <Timer size={19} className="text-primary" />
      </div>
      {f ? (
        <div className="notice">
          Day {f.d} · {f.mode === "work" ? "Focus" : "Break"} · {clock(remaining(f, now))}{" "}
          {!f.until && "paused"}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label>
              Focus
              <select value={minutes} onChange={(e) => set(+e.target.value)}>
                {[15, 25, 45, 50, 60].map((n) => (
                  <option value={n} key={n}>
                    {n} min
                  </option>
                ))}
              </select>
            </label>
            <label>
              Break
              <select value={rest} onChange={(e) => change(+e.target.value)}>
                {[5, 10, 15].map((n) => (
                  <option value={n} key={n}>
                    {n} min
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Button
            disabled={!!s.timer}
            className="w-full"
            variant="secondary"
            onClick={() =>
              edit((v) => ({
                ...v,
                focus: {
                  d: v.day,
                  id: crypto.randomUUID(),
                  mode: "work",
                  length: minutes * 60,
                  left: minutes * 60,
                  breakMinutes: rest,
                  until: Date.now() + minutes * 60000,
                },
              }))
            }
          >
            <Play />
            Start focus
          </Button>
        </>
      )}
      <small>
        {s.timer
          ? "Finish your stopwatch session first."
          : "Completed focus blocks log automatically. Breaks are excluded."}
      </small>
    </Card>
  );
}
export function Planner({ s, edit, today, go, visit }: ViewProps) {
  const [date, pick] = useState(today),
    [day, choose] = useState(s.day);
  const first = date.slice(0, 8) + "01",
    start = plus(first, -((dateObj(first).getDay() + 6) % 7));
  const { schedule, pending, overdue, reviews, end } = rebalance(s, today);
  const events = activity(s),
    due = queue(s);
  function shift(n: number) {
    const d = dateObj(first);
    d.setMonth(d.getMonth() + n);
    pick(dateKey(d));
  }
  return (
    <div className="layout">
      <Card className="space-y-4 self-start">
        <div className="between flex-wrap">
          <h2>{dateObj(date).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2>
          <div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous month"
              onClick={() => shift(-1)}
            >
              <ChevronLeft />
            </Button>
            <Button size="sm" variant="outline" onClick={() => pick(today)}>
              Today
            </Button>
            <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => shift(1)}>
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {["M", "T", "W", "T", "F", "S", "S"].map((a, i) => (
            <small key={i} className="py-1 text-center">
              {a}
            </small>
          ))}
          {Array.from({ length: 42 }, (_, i) => {
            const key = plus(start, i),
              ds = days.filter((d) => scheduled(s, d.d) === key),
              n = due.filter((t) => get(s, t.id).due === key).length;
            return (
              <button
                onClick={() => pick(key)}
                key={key}
                aria-label={fmt(key, true)}
                aria-pressed={date === key}
                className={cn(
                  "relative flex min-h-16 flex-col items-center gap-1 rounded-lg border py-1 text-sm hover:border-primary sm:min-h-20",
                  date === key
                    ? "border-primary bg-accent"
                    : key.slice(0, 7) !== date.slice(0, 7) && "opacity-50",
                  today === key && "font-bold text-primary",
                )}
              >
                {+key.slice(-2)}
                <span className="text-[11px]">
                  {ds.length
                    ? (ds[0].rest ? "Rest" : "D" + ds[0].d) + (ds.length > 1 ? " +" : "")
                    : ""}
                </span>
                <span className="flex gap-1">
                  {events[key] && <i className="size-2 rounded-full bg-emerald-500" />}
                  {!!n && <i className="size-2 rounded-full bg-amber-500" />}
                </span>
              </button>
            );
          })}
        </div>
        <small>Green · activity &nbsp; Amber · scheduled review</small>
        <div className="border-t pt-4">
          <b>{fmt(date, true)}</b>
          <p className="my-2 text-sm">
            {events[date] || 0} activities ·{" "}
            {duration(s.sessions.filter((x) => x.date === date).reduce((a, x) => a + x.sec, 0))}{" "}
            logged
          </p>
          {days
            .filter((d) => scheduled(s, d.d) === date)
            .map((d) => (
              <button className="link block py-1 text-left" key={d.d} onClick={() => visit(d.d)}>
                Day {d.d} · {d.title} {progress(s, d).done && "✓"}
              </button>
            ))}
          {due
            .filter((t) => get(s, t.id).due === date)
            .map((t) => (
              <button className="block py-1 text-left text-sm" key={t.id} onClick={() => go(3)}>
                Review · {t.name}
              </button>
            ))}
        </div>
        <div className="flex flex-wrap items-end gap-3 border-t pt-3">
          <label className="min-w-0 flex-1">
            Move a study day here
            <select value={day} onChange={(e) => choose(+e.target.value)}>
              {days.map((d) => (
                <option key={d.d} value={d.d}>
                  {d.d} · {d.title}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="outline"
            onClick={() => edit((v) => ({ ...v, schedule: { ...v.schedule, [day]: date } }))}
          >
            Move to {fmt(date)}
          </Button>
        </div>
      </Card>
      <Card className="space-y-4 self-start">
        <h2>Catch-up plan</h2>
        <div className="notice">
          {overdue.length} overdue study days ·{" "}
          <button className="link" onClick={() => go(3)}>
            {reviews} reviews due
          </button>
        </div>
        <p className="text-sm">
          Spread remaining tasks in course order across {s.goal} minutes per study day. Partial days
          can share a date. Completed days, breaks and review dates stay fixed.
        </p>
        <b className="block">Projected finish · {fmt(end, true)}</b>
        <details>
          <summary>Preview {pending.length} unfinished days</summary>
          <div className="max-h-64 overflow-auto">
            {pending.map((d) => (
              <div key={d.d} className="between border-t py-2 text-sm">
                <span>Day {d.d}</span>
                {fmt(scheduled(s, d.d))} → {fmt(schedule[d.d])}
              </div>
            ))}
          </div>
        </details>
        <Button
          className="w-full"
          disabled={!pending.length}
          onClick={() => edit((v) => ({ ...v, schedule: rebalance(v, today).schedule }))}
        >
          Apply catch-up plan
        </Button>
        <Button
          variant="outline"
          className="w-full"
          disabled={!Object.keys(s.schedule).length}
          onClick={() => {
            if (confirm("Restore original dates for all 90 days?"))
              edit((v) => ({ ...v, schedule: {} }));
          }}
        >
          Restore original dates
        </Button>
        {overdue.map((d) => (
          <button
            key={d.d}
            className="block text-left text-sm hover:text-primary"
            onClick={() => visit(d.d)}
          >
            Day {d.d} · {d.title}
          </button>
        ))}
      </Card>
    </div>
  );
}
export function Analytics({ s, today, go }: ViewProps) {
  const events = activity(s),
    levels = mastery(s),
    all = catalog(s),
    [date, pick] = useState(today);
  const history = all.flatMap((t) => get(s, t.id).history),
    reviews = history.filter((h) => h.review);
  const rate = (hs: typeof history) =>
    hs.length ? Math.round((100 * hs.filter((h) => h.s === 3).length) / hs.length) + "%" : "—";
  const dates = Array.from({ length: 182 }, (_, i) => plus(today, i - 181));
  const weak = levels
    .filter((l) => l.coverage || l.solo || l.checks)
    .sort((a, b) => a.score - b.score)[0];
  return (
    <>
      <div className="layout">
        <Card className="space-y-4">
          <div className="between">
            <h2>Activity</h2>
            <span className="badge">{dates.filter((d) => events[d]).length} active days</span>
          </div>
          <div
            className="grid grid-flow-col grid-rows-7 gap-[3px]"
            style={{ gridTemplateColumns: "repeat(26,minmax(0,1fr))" }}
          >
            {dates.map((d) => {
              const n = events[d] || 0;
              return (
                <button
                  key={d}
                  title={fmt(d) + " · " + n}
                  aria-label={d + " · " + n + " actions"}
                  onClick={() => pick(d)}
                  className={cn(
                    "aspect-square rounded-[3px]",
                    !n
                      ? "bg-muted"
                      : n < 3
                        ? "bg-emerald-200"
                        : n < 6
                          ? "bg-emerald-400"
                          : n < 10
                            ? "bg-emerald-600"
                            : "bg-emerald-800",
                    d === date && "ring-2 ring-primary",
                  )}
                />
              );
            })}
          </div>
          <div className="between">
            <small>{fmt(dates[0])}</small>
            <small>26 weeks · darker means more activity</small>
            <small>{fmt(today)}</small>
          </div>
          <div className="notice">
            {fmt(date)} · {events[date] || 0} records ·{" "}
            {history.filter((h) => h.date === date).length} attempts ·{" "}
            {duration(s.sessions.filter((x) => x.date === date).reduce((a, x) => a + x.sec, 0))}{" "}
            logged
          </div>
          <small>
            Counts sessions, attempts, mistakes and assessments, plus the latest update to each
            checklist, lesson check and program.
          </small>
        </Card>
        <Card className="space-y-4">
          <h2>Independent solves</h2>
          <div className="between">
            <span>All attempts · {history.length}</span>
            <b>{rate(history)}</b>
          </div>
          <div className="between">
            <span>Retries · {reviews.length}</span>
            <b>{rate(reviews)}</b>
          </div>
          {["Easy", "Medium", "Hard"].map((l) => {
            const h = all
                .filter((t) => info(s, t).difficulty === l)
                .flatMap((t) => get(s, t.id).history),
              timed = h.filter((x) => x.minutes);
            return (
              <div key={l} className="between border-t pt-3">
                <span>
                  {l} · {h.length}
                </span>
                <small>
                  {timed.length
                    ? Math.round(timed.reduce((a, x) => a + x.minutes!, 0) / timed.length) +
                      " min avg"
                    : "No times"}
                </small>
                <b>{rate(h)}</b>
              </div>
            );
          })}
          <Button variant="secondary" onClick={() => go(3)}>
            {queue(s, today).length} due for review
          </Button>
        </Card>
      </div>
      <Card className="space-y-4">
        <h2>Topic mastery</h2>
        <p className="text-sm">
          25% completed days · 25% passed checks · 35% current solo solves · 15% successful latest
          retries. Includes optional problems.
        </p>
        {weak && (
          <button className="link text-left" onClick={() => go(5, String(weak.day))}>
            Revisit {weak.topic} →
          </button>
        )}
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {levels.map((l, i) => (
            <button key={i} className="text-left" onClick={() => go(5, String(l.day))}>
              <div className="between text-sm font-semibold">
                <span>
                  {i + 1}. {l.topic}
                </span>
                {l.score}%
              </div>
              <div className="my-2 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: l.score + "%" }} />
              </div>
              <small>
                {l.checks}/6 checks · {l.solo}/{l.n} solo · {l.recall} recalled
              </small>
            </button>
          ))}
        </div>
      </Card>
    </>
  );
}
