import { Learn, AddTask, Mistakes, Tools, NoteBox, Markdown } from "./components/Practice";
import { Planner, Analytics, Focus } from "./components/Planner";
import { Lab, Assessments } from "./components/Lab";
import { Visualise } from "./components/Visualise";
import { settle, catalog, info, scheduled } from "./lib/model";
import { BrainCircuit, Braces, GraduationCap, Layers3, BookMarked } from "lucide-react";
export { Learn, Mistakes, Planner, Lab, Assessments, Visualise };
import { useEffect, useReducer, useState, useRef } from "react";
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Cloud,
  CodeXml,
  Coffee,
  ExternalLink,
  Flame,
  History,
  LayoutDashboard,
  LogOut,
  Map,
  NotebookPen,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Brand } from "./components/Brand";
import { userStore } from "./lib/store";
import { db } from "./lib/client";
import { Tracker, type Update } from "./lib/sync";
import {
  dateKey,
  days,
  duration,
  elapsed,
  fmt,
  fresh,
  get,
  labels,
  pad,
  pause,
  progress,
  queue,
  record,
  required,
  score,
  streak,
  studies,
  total,
  weeks,
  type Day,
  type Study,
  type Task,
} from "./lib/model";
import { Modal, type Sheet } from "./components/Modal";
import { cn } from "./lib/utils";

const navigation = [
  ["Dashboard", LayoutDashboard],
  ["Roadmap", Map],
  ["Problems", CodeXml],
  ["Review", History],
  ["Progress", ChartNoAxesColumn],
  ["Learn", GraduationCap],
  ["Calendar", CalendarDays],
  ["Mistakes", BookMarked],
  ["C++ lab", Braces],
  ["Visualise", Layers3],
  ["Tests", BrainCircuit],
] as const;
export type ViewProps = {
  s: Study;
  edit: (f: Update) => void;
  open: (sheet: Sheet) => void;
  target?: string;
  go: (page: number, target?: string) => void;
  visit: (d: number) => void;
  today: string;
};

function Stopwatch({ s, edit, open, visit }: ViewProps) {
  const [, tick] = useReducer((n) => n + 1, 0);
  const t = s.timer;
  useEffect(() => {
    if (!t?.at) return;
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, [t?.at]);
  if (!t) return null;
  const n = elapsed(t);
  return (
    <div className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/20 bg-[#113d32] p-2 text-white shadow-xl">
      <button className="px-2 text-sm whitespace-nowrap" onClick={() => visit(t.d)}>
        Day {t.d}
      </button>
      <b className="font-mono">
        {[Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map(pad).join(":")}
      </b>
      <Button
        size="icon"
        variant="ghost"
        className="text-white"
        aria-label={t.at ? "Pause" : "Resume"}
        onClick={() => edit((v) => (t.at ? pause(v) : { ...v, timer: { ...t, at: Date.now() } }))}
      >
        {t.at ? <Pause /> : <Play />}
      </Button>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          edit(pause);
          open({ kind: "time", finish: true, timerId: t.id, d: t.d });
        }}
      >
        Finish
      </Button>
      <Button
        variant="ghost"
        className="text-white"
        size="icon"
        aria-label="Discard session"
        onClick={() => {
          if (confirm("Discard this timer without logging the session?"))
            edit((v) => ({ ...v, timer: null }));
        }}
      >
        <X />
      </Button>
    </div>
  );
}
export function Workspace({ id, name, email }: { id: string; name: string; email?: string }) {
  const [, draw] = useReducer((n) => n + 1, 0);
  const [tracker] = useState(() => new Tracker(userStore(id), fresh(name), draw));
  const [page, goTo] = useState(0),
    [sheet, open] = useState<Sheet | null>(null),
    [notice, setNotice] = useState("");
  const [today, day] = useState(dateKey());
  const modal = useRef(false);
  modal.current = !!sheet;
  useEffect(() => {
    void tracker.load();
    function refresh() {
      day(dateKey());
      if (
        !document.hidden &&
        !modal.current &&
        !tracker.dirty &&
        ["ready", "refresh-failed"].includes(tracker.status)
      )
        void tracker.load();
    }
    function guard(e: BeforeUnloadEvent) {
      if (tracker.dirty) {
        void tracker.flush();
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function leaving() {
      if (document.hidden) void tracker.flush();
      else refresh();
    }
    function reconnect() {
      if (tracker.dirty) void tracker.flush();
      else void tracker.load();
    }
    window.addEventListener("online", reconnect);
    const t = setInterval(refresh, 15000);
    window.addEventListener("beforeunload", guard);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", leaving);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", reconnect);
      tracker.dispose();
      window.removeEventListener("beforeunload", guard);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", leaving);
    };
  }, [tracker]);
  const { status, state: s } = tracker;
  useEffect(() => {
    if (tracker.revision || tracker.dirty)
      document.documentElement.classList.toggle("dark", s.theme === "dark");
  }, [s.theme, status, tracker]);
  const edit = (f: Update) => tracker.edit(f);
  const [target, setTarget] = useState<string>();
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      if (settle(tracker.state, now) !== tracker.state) tracker.edit((v) => settle(v, now));
    }, 500);
    return () => clearInterval(timer);
  }, [tracker]);
  const go = (i: number, t?: string) => {
    setTarget(t);
    goTo(i);
    window.scrollTo(0, 0);
  };
  const visit = (d: number) => {
    edit((v) => ({ ...v, day: d }));
    go(0);
  };
  const props = { s, edit, open, go, visit, today, target };
  async function signOut() {
    if (tracker.dirty) {
      setNotice("Wait for Supabase to finish saving before signing out.");
      return;
    }
    try {
      const res = await db!.auth.signOut({ scope: "local" });
      if (res.error) throw res.error;
    } catch {
      setNotice("Could not sign out. Check your connection and retry.");
    }
  }
  const retry = () => (tracker.dirty ? void tracker.flush() : void tracker.load());
  const ready = status !== "loading" && status !== "unavailable";
  return (
    <>
      <header className="border-b bg-card">
        <div className="frame flex flex-wrap items-center justify-between gap-x-2 py-3 lg:pt-3 lg:pb-0">
          <Brand />
          <nav className="order-3 hidden w-full justify-between gap-4 overflow-auto md:flex">
            {[0, 1, 5, 2, 3, 7, 6, 8, 9, 10, 4].map((i) => {
              const [label, Icon] = navigation[i];
              return (
                <button
                  key={label}
                  onClick={() => go(i)}
                  aria-current={page === i ? "page" : undefined}
                  className="nav-item"
                >
                  <Icon size={17} />
                  {label}
                  {i === 3 && queue(s, today).length > 0 && <i />}
                </button>
              );
            })}
          </nav>
          <select
            className="order-3 mt-3 w-full md:hidden"
            aria-label="Go to section"
            value={page}
            onChange={(e) => go(+e.target.value)}
          >
            {[0, 1, 5, 2, 3, 7, 6, 8, 9, 10, 4].map((i) => (
              <option key={i} value={i}>
                {navigation[i][0]}
                {i === 3 ? " · " + queue(s, today).length + " due" : ""}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-0.5">
            {ready && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  title={s.theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                  aria-label={s.theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                  onClick={() =>
                    edit((v) => ({ ...v, theme: v.theme === "dark" ? "light" : "dark" }))
                  }
                >
                  {s.theme === "dark" ? <Sun /> : <Moon />}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  title="Plan settings"
                  aria-label="Plan settings"
                  onClick={() => open({ kind: "settings" })}
                >
                  <Settings2 />
                </Button>
              </>
            )}
            {
              <Button
                variant="ghost"
                size="icon"
                title={"Sign out " + email}
                aria-label="Sign out"
                onClick={signOut}
              >
                <LogOut />
              </Button>
            }
          </div>
        </div>
      </header>
      <main className="frame space-y-5 pt-6 pb-28">
        {notice && (
          <div className="notice between">
            {notice}
            <Button size="icon" variant="ghost" onClick={() => setNotice("")} aria-label="Dismiss">
              <X />
            </Button>
          </div>
        )}
        {status === "loading" && <div className="center">Loading your study plan…</div>}
        {["unavailable", "failed", "refresh-failed"].includes(status) && (
          <div className="error flex flex-wrap items-center gap-3" role="alert">
            <span className="flex-1">
              {status === "unavailable"
                ? "Could not load progress. Check your connection and database setup."
                : status === "refresh-failed"
                  ? "Could not check for newer progress."
                  : "Waiting for Supabase. Keep this tab open while we retry automatically."}
            </span>
            <Button onClick={retry}>Retry</Button>
          </div>
        )}
        {ready && (
          <>
            {page !== 10 && Object.values(s.exams).some((a) => !a.finished) && (
              <button className="notice w-full text-left" onClick={() => go(10)}>
                Timed assessment in progress · Return to test →
              </button>
            )}
            <div className="between flex-wrap gap-2">
              <div>
                <h1>
                  {page === 0
                    ? "Welcome back, " + s.name
                    : [
                        "",
                        "90-day roadmap",
                        "Problem bank",
                        "Review queue",
                        "Your progress",
                        "Topic library",
                        "Study calendar",
                        "Mistake notebook",
                        "C++ lab",
                        "Algorithm visualiser",
                        "Timed assessments",
                      ][page]}
                </h1>
                <p className="mt-1 text-sm">
                  {
                    [
                      fmt(today, true),
                      "Select a day to open the lesson and practice tasks.",
                      "156 scheduled problems plus your own. Edit difficulty and pattern in problem details.",
                      "Your result, confidence and previous reviews set the next due date.",
                      "Study time, interview readiness and your daily journal.",
                      "Predict, trace and practise each concept in C++.",
                      "Plan each session and redistribute unfinished work.",
                      "Keep failing inputs and the corrections that fixed them.",
                      "Write C++17, test an example and save your solution.",
                      "Change the input and follow each decision.",
                      "Practise under a deadline and review your submissions.",
                    ][page]
                  }
                </p>
              </div>
              <span
                role="status"
                className="inline-flex items-center gap-2 text-sm text-muted-foreground"
              >
                {status === "saving" ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : status === "ready" ? (
                  <Cloud size={17} />
                ) : null}
                {status === "ready"
                  ? "Synced with Supabase"
                  : status === "saving"
                    ? "Saving…"
                    : "Sync paused"}
              </span>
            </div>
            {[
              Dashboard,
              Roadmap,
              Bank,
              Reviews,
              Stats,
              Learn,
              Planner,
              Mistakes,
              Lab,
              Visualise,
              Assessments,
            ].map((Page, i) => (i === page ? <Page {...props} key={i} /> : null))}
            {page === 4 && !!s.versions?.length && (
              <Card>
                <h2>Other saved notes</h2>
                <p className="my-2 text-sm">
                  Two devices edited the same note. The current text stays on the lesson and earlier
                  text is kept here.
                </p>
                {s.versions
                  .slice()
                  .reverse()
                  .map((x) => (
                    <details className="border-t py-3" key={x.id}>
                      <summary>
                        {x.label} · {new Date(x.date).toLocaleString()}
                      </summary>
                      <p className="whitespace-pre-wrap wrap-anywhere mt-2">{x.body}</p>
                    </details>
                  ))}
              </Card>
            )}
            <footer className="between flex-wrap gap-2 border-t pt-4 text-sm text-muted-foreground">
              <span>{email || "DSA90"} · C++ interview prep</span>
              <button className="link" onClick={() => open({ kind: "settings" })}>
                Plan settings
              </button>
            </footer>
            <Stopwatch {...props} />
            {s.focus && <Focus {...props} floating />}
            {sheet && (
              <Modal
                key={sheet.kind}
                sheet={sheet}
                s={s}
                edit={edit}
                close={() => open(null)}
                email={email}
              />
            )}
          </>
        )}
      </main>
    </>
  );
}
function Bar({ n, max }: { n: number; max: number }) {
  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-label="Completion"
      aria-valuenow={Math.round(100 * Math.min(1, n / max))}
    >
      <div
        className="h-full rounded-full bg-primary transition-all"
        style={{ width: Math.min(100, (100 * n) / max) + "%" }}
      />
    </div>
  );
}
function Overall({ s, go, today }: ViewProps) {
  const done = studies.filter((d) => progress(s, d).done).length,
    pct = Math.round((100 * done) / 78);
  const solo = catalog(s).filter((t) => get(s, t.id).s === 3).length;
  return (
    <Card className="flex flex-col justify-between gap-5">
      <div className="between">
        <h2>Overall progress</h2>
        <button className="link" onClick={() => go(4)}>
          Details
        </button>
      </div>
      <div className="flex items-center gap-5">
        <div
          className="grid size-24 shrink-0 place-items-center rounded-full md:size-28"
          style={{ background: "conic-gradient(var(--primary) " + pct + "%,var(--accent) 0)" }}
        >
          <div className="grid size-[82%] place-content-center rounded-full bg-card text-center">
            <b className="text-2xl font-bold tracking-tight">{pct}%</b>
            <small>complete</small>
          </div>
        </div>
        <div className="grid flex-1 gap-3 text-sm">
          {(
            [
              [CalendarDays, "Study days", done + " / 78"],
              [CodeXml, "Solved solo", solo + " / " + catalog(s).length],
              [Clock3, "Study time", duration(total(s))],
            ] as [LucideIcon, string, string][]
          ).map(([Icon, k, v]) => (
            <div className="between flex-wrap gap-1" key={k}>
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <Icon size={16} />
                {k}
              </span>
              <b>{v}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="between flex-wrap gap-1 border-t pt-4 text-sm">
        <b className="flex items-center gap-2">
          <Flame className="text-orange-500" size={18} />
          {streak(s, today)}-day streak
        </b>
        <button className="link" onClick={() => go(3)}>
          {queue(s, today).length} due for review
        </button>
      </div>
    </Card>
  );
}
function DayLink({ s, d, visit }: { s: Study; d: Day; visit: ViewProps["visit"] }) {
  const p = progress(s, d);
  return (
    <button
      onClick={() => visit(d.d)}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-muted",
        s.day === d.d && "bg-accent font-semibold text-primary",
      )}
    >
      {p.done ? (
        <CircleCheck size={17} className="text-primary" />
      ) : d.rest ? (
        <Coffee size={17} />
      ) : (
        <span
          className={cn(
            "size-4 shrink-0 rounded-full border-2 border-muted-foreground/45",
            s.day === d.d && "border-4 border-primary",
          )}
        />
      )}
      <span className="shrink-0 text-muted-foreground">Day {pad(d.d)}</span>
      <span className="flex-1">{d.title}</span>
      {s.day === d.d ? (
        <ChevronRight size={17} />
      ) : p.n > 0 && !p.done ? (
        <small>
          {p.n}/{p.max}
        </small>
      ) : null}
    </button>
  );
}
function ProblemRow({
  p,
  t,
  mode = "day",
}: {
  p: ViewProps;
  t: Task;
  mode?: "day" | "bank" | "review";
}) {
  const { s, edit, open, today } = p,
    x = get(s, t.id);
  const update = (value: number) =>
    edit((v) => ({ ...v, problems: { ...v.problems, [t.id]: record(get(v, t.id), value) } }));
  return (
    <div className="task-row">
      {mode === "day" && (
        <input
          type="checkbox"
          checked={x.s === 3}
          aria-label={"Solved solo " + t.name}
          onChange={(e) => update(e.target.checked ? 3 : 0)}
        />
      )}
      <span className="type amber">
        <CodeXml />
      </span>
      <div className="min-w-[48%] flex-1 sm:min-w-0">
        <a
          className="font-semibold hover:text-primary hover:underline"
          target="_blank"
          rel="noreferrer"
          href={t.url}
        >
          {t.name} <ExternalLink className="inline text-primary" size={14} />
        </a>
        <small className="mt-0.5 block">
          {mode === "day"
            ? required(t.d, t.j)
              ? t.j
                ? "Second problem"
                : "Main problem"
              : "Optional practice"
            : "Day " + t.d + " · " + days[t.d - 1].title}
          {x.due
            ? " · " +
              (x.due === today
                ? "Due today"
                : x.due < today
                  ? "Overdue since " + fmt(x.due)
                  : "Review " + fmt(x.due))
            : ""}
        </small>
        <small className="block wrap-anywhere">
          {info(s, t).difficulty} · {info(s, t).pattern} · {info(s, t).platform} ·{" "}
          {x.history.length} attempts {x.confidence ? ` · ${x.confidence}/5` : ""}{" "}
          {x.minutes ? ` · ${x.minutes} min` : ""}
        </small>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-1">
        <Tools p={p} t={t} />
        {mode === "review" ? (
          <Button size="sm" variant="outline" onClick={() => open({ kind: "retry", t })}>
            Record retry
          </Button>
        ) : (
          <select
            aria-label={"Status for " + t.name}
            className={"status st" + x.s}
            value={x.s}
            onChange={(e) => update(+e.target.value)}
          >
            {labels.map((l, i) => (
              <option key={l} value={i}>
                {l}
              </option>
            ))}
          </select>
        )}
        <Button
          variant="ghost"
          size="icon"
          title="Problem details and attempt history"
          aria-label={"Open notes for " + t.name}
          onClick={() => open({ kind: "problem", t })}
        >
          <NotebookPen className={x.note ? "text-primary" : ""} />
        </Button>
      </div>
    </div>
  );
}
export function Dashboard(p: ViewProps) {
  const { s, edit, open, go, visit, today } = p,
    d = days[s.day - 1],
    w = d.w,
    x = s.log[s.day] ?? {},
    prog = progress(s, d);
  const now =
    days.find((y) => !y.rest && scheduled(s, y.d) === today)?.d ??
    days.find((y) => scheduled(s, y.d) === today)?.d;
  const check = (
    key: "learn" | "build" | "reflect" | "rest",
    label: string,
    hint: string,
    time: string,
  ) => {
    const Icon =
      key === "learn" ? BookOpen : key === "build" ? CodeXml : key === "rest" ? Coffee : History;
    return (
      <label className="task-row cursor-pointer">
        <input
          type="checkbox"
          checked={!!x[key]}
          onChange={(e) => {
            const checked = e.target.checked;
            edit((v) => ({
              ...v,
              log: { ...v.log, [d.d]: { ...v.log[d.d], [key]: checked, date: today } },
            }));
          }}
        />
        <span className={"type " + key}>
          <Icon />
        </span>
        <span className="min-w-0 flex-1">
          <b className={x[key] ? "text-muted-foreground line-through" : ""}>{label}</b>
          <small className="mt-0.5 block">{hint}</small>
        </span>
        <small>{time}</small>
      </label>
    );
  };
  return (
    <div className="layout">
      <section className="hero">
        <img src="/blocks.svg" alt="" />
        <div className="relative flex items-center gap-3 text-xs font-bold tracking-wider uppercase">
          <span className="rounded-md bg-emerald-700/10 px-2.5 py-1.5 dark:bg-emerald-200/15">
            Day {pad(d.d)} / 90
          </span>{" "}
          Week {pad(w + 1)} · C++
        </div>
        <h2 className="relative my-3 w-2/3 text-2xl sm:text-3xl">{d.title}</h2>
        <p className="relative max-w-[440px] text-[15px] sm:w-[61%]">{d.desc}</p>
        <div className="relative mt-5 flex flex-wrap gap-2">
          {!d.rest && (
            <Button onClick={() => go(5, String(d.d))}>
              <BookOpen />
              Study lesson
            </Button>
          )}
          <Button
            variant="outline"
            disabled={!!s.focus}
            onClick={() =>
              edit((v) =>
                v.timer
                  ? v.timer.at
                    ? pause(v)
                    : { ...v, timer: { ...v.timer, at: Date.now() } }
                  : { ...v, timer: { id: crypto.randomUUID(), d: d.d, sec: 0, at: Date.now() } },
              )
            }
          >
            {s.timer?.at ? <Pause /> : <Play />}
            {s.timer ? (s.timer.at ? "Pause" : "Resume") + " day " + s.timer.d : "Start session"}
          </Button>
          <Button variant="outline" onClick={() => open({ kind: "time", d: d.d })}>
            <Plus />
            Log time
          </Button>
        </div>
      </section>
      <Overall {...p} />
      <div className="grid min-w-0 content-start gap-5">
        <Card>
          <div className="between mb-4">
            <h2>{now === s.day ? "Today’s tasks" : "Day " + s.day + " tasks"}</h2>
            <span className="badge">
              {prog.n} of {prog.max} complete
            </span>
          </div>
          <Bar n={prog.n} max={prog.max} />
          <div className="divide-y">
            {d.rest ? (
              check("rest", "Rest or catch up", "Mark the break as taken.", "")
            ) : (
              <>
                {check(
                  "learn",
                  d.mock ? "Clarify the problem" : "Learn the concept",
                  d.mock
                    ? "State assumptions and test an example."
                    : "Trace a small example and explain each step.",
                  d.mock ? "5 min" : "50 min",
                )}
                {check(
                  "build",
                  d.mock ? "Run a timed interview" : "Implement in C++",
                  d.mock
                    ? "Explain your approach and code without hints."
                    : "Write it from memory, then test edge cases.",
                  d.mock ? "45 min" : "40 min",
                )}
                {catalog(s)
                  .filter((t) => t.d === d.d)
                  .map((t) => (
                    <ProblemRow key={t.id} t={t} p={p} />
                  ))}
                {check(
                  "reflect",
                  "Review and reflect",
                  "Retry earlier mistakes and record time and space costs.",
                  "50 min",
                )}
                {d.mock && (
                  <div className="between py-4">
                    <b>Interview score</b>
                    <Button variant="outline" onClick={() => open({ kind: "score", d: d.d })}>
                      {x.scored ? score(x) + " / 5 · Edit" : "Score mock"}
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
          <p className="border-t pt-4 text-sm">
            {d.rest
              ? "Breaks are excluded from your study day total."
              : prog.done
                ? "Required tasks complete. Revisit any assisted problems in Review."
                : "Check a problem for a solo solve. Choose “With hint” to finish with help and schedule a review."}
          </p>
        </Card>
        <Card>
          <NoteBox
            value={x.notes ?? ""}
            change={(notes) =>
              edit((v) => ({
                ...v,
                log: { ...v.log, [d.d]: { ...v.log[d.d], notes, date: today } },
              }))
            }
          />
          {s.day === 1 && (
            <Button className="mt-2" variant="outline" onClick={() => open({ kind: "example" })}>
              <BookOpen />
              Day 1 worked example
            </Button>
          )}
        </Card>
        <div className="between">
          <Button variant="outline" disabled={s.day === 1} onClick={() => visit(s.day - 1)}>
            <ChevronLeft />
            Previous day
          </Button>
          <Button onClick={() => (s.day === 90 ? go(4) : visit(s.day + 1))}>
            {s.day === 90 ? "View progress" : "Next day"}
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="grid min-w-0 content-start gap-5">
        <Focus {...p} />
        <Card>
          <div className="between">
            <h2>Week {pad(w + 1)}</h2>
            <div>
              {w !== 0 && (
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous week"
                  onClick={() => visit(w * 7 - 6)}
                >
                  <ChevronLeft />
                </Button>
              )}{" "}
              {w < 12 && (
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next week"
                  onClick={() => visit(w * 7 + 8)}
                >
                  <ChevronRight />
                </Button>
              )}
            </div>
          </div>
          <p className="mt-1 mb-4 text-sm">{weeks[w].topic}</p>
          {days.slice(w * 7, w * 7 + 7).map((day) => (
            <DayLink key={day.d} d={day} visit={visit} s={s} />
          ))}
          <div className="between mt-3 border-t pt-4">
            <button className="link" onClick={() => go(1)}>
              View full roadmap
            </button>
            {now && now !== s.day && (
              <button className="link" onClick={() => visit(now)}>
                Today
              </button>
            )}
          </div>
        </Card>
        <Card>
          <div className="between mb-4">
            <h2>Time logged</h2>
            <small>{fmt(scheduled(s, s.day))}</small>
          </div>
          <div className="between mb-3">
            <b>{duration(total(s, s.day))}</b>
            <small>{d.rest ? "Rest day" : duration(s.goal * 60) + " goal"}</small>
          </div>
          <Bar n={total(s, s.day)} max={s.goal * 60} />
          <Sessions {...p} d={s.day} />
        </Card>
        <Card>
          <h2 className="mb-4">Study resources</h2>
          <div className="flex flex-wrap gap-4">
            {[
              ["Striver’s A2Z", "https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet"],
              ["LearnCpp", "https://www.learncpp.com/"],
              ["LeetCode 75", "https://leetcode.com/studyplan/leetcode-75/"],
            ].map(([a, h]) => (
              <a key={a} className="link" href={h} target="_blank" rel="noreferrer">
                {a}
              </a>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
export function Roadmap({ s, visit, open }: ViewProps) {
  return (
    <div className="grid gap-5">
      <Card>
        <div className="between mb-5 flex-wrap gap-3">
          <div>
            <h2>All 90 days</h2>
            <p className="mt-1 text-sm">
              78 study days · 12 breaks · {fmt(s.start)} to{" "}
              {fmt(
                days
                  .map((y) => scheduled(s, y.d))
                  .sort()
                  .at(-1)!,
              )}
            </p>
          </div>
          <Button variant="outline" onClick={() => open({ kind: "settings" })}>
            <Settings2 />
            Edit plan
          </Button>
        </div>
        <div className="grid grid-cols-7 gap-2 sm:gap-3 lg:grid-cols-[repeat(14,1fr)]">
          {days.map((d) => {
            const x = progress(s, d);
            return (
              <button
                key={d.d}
                className={cn(
                  "rounded-xl border bg-background py-3 text-sm font-semibold hover:border-primary",
                  d.rest && "border-dashed text-muted-foreground",
                  x.n > 0 && "bg-accent text-primary",
                  x.done && "bg-primary text-primary-foreground",
                  s.day === d.d && "outline-2 outline-offset-2 outline-primary",
                )}
                title={d.title + " · " + fmt(scheduled(s, d.d))}
                onClick={() => visit(d.d)}
              >
                {pad(d.d)}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-sm">
          Solid green marks completion, pale green marks started days, and dashed borders mark
          breaks.
        </p>
      </Card>
      <Card>
        <h2 className="mb-4">Weekly plan</h2>
        {weeks.map((w, i) => {
          const wk = days.filter((d) => d.w === i);
          return (
            <details key={i} className="border-t py-4" open={days[s.day - 1].w === i}>
              <summary>
                <span className="badge mr-3">Week {pad(i + 1)}</span>
                {w.topic}{" "}
                <small className="ml-2">
                  {wk.filter((d) => !d.rest && progress(s, d).done).length} / 6
                </small>
              </summary>
              <p className="my-3 text-sm">{w.goal}</p>
              {wk.map((d) => (
                <DayLink d={d} s={s} visit={visit} key={d.d} />
              ))}
            </details>
          );
        })}
      </Card>
    </div>
  );
}
export function Bank(p: ViewProps) {
  const [q, search] = useState(""),
    [w, week] = useState(-1),
    [f, filter] = useState(-1);
  const [level, setLevel] = useState(""),
    [group, setGroup] = useState("");
  const list = catalog(p.s).filter(
    (t) =>
      (!level || info(p.s, t).difficulty === level) &&
      (!group ||
        (group === "custom"
          ? !!p.s.custom[t.id]
          : group === "due"
            ? !!get(p.s, t.id).due && get(p.s, t.id).due! <= p.today
            : !!get(p.s, t.id).bookmark)) &&
      (w === -1 || t.w === w) &&
      (f === -1 || get(p.s, t.id).s === f) &&
      [
        t.name,
        info(p.s, t).platform,
        info(p.s, t).pattern,
        days[t.d - 1].title,
        weeks[t.w].topic,
        get(p.s, t.id).note,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  return (
    <Card>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-48 flex-1">
          <Search className="inside" />
          <Input
            className="pl-10"
            aria-label="Search problems"
            type="search"
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder="Search problems, topics or notes"
          />
        </div>
        <AddTask p={p} />
        <select aria-label="Difficulty" value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">All levels</option>
          <option>Easy</option>
          <option>Medium</option>
          <option>Hard</option>
        </select>
        <select aria-label="Collection" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="">All problems</option>
          <option value="stars">Bookmarked</option>
          <option value="custom">Custom</option>
          <option value="due">Due now</option>
        </select>
        <select aria-label="Result filter" value={f} onChange={(e) => filter(+e.target.value)}>
          <option value={-1}>All results</option>
          {labels.map((a, i) => (
            <option key={a} value={i}>
              {a}
            </option>
          ))}
        </select>
        <select aria-label="Week filter" value={w} onChange={(e) => week(+e.target.value)}>
          <option value={-1}>All weeks</option>
          {weeks.map((a, i) => (
            <option key={i} value={i}>
              Week {i + 1}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          onClick={() => {
            search("");
            week(-1);
            setLevel("");
            setGroup("");
            filter(-1);
          }}
        >
          Clear
        </Button>
      </div>
      <div className="notice">
        {list.length} matching tasks · {list.filter((t) => get(p.s, t.id).s === 3).length} solved
        independently
      </div>
      <div className="divide-y">
        {list.map((t) => (
          <ProblemRow key={t.id} p={p} t={t} mode="bank" />
        ))}
      </div>
    </Card>
  );
}
export function Reviews(p: ViewProps) {
  const [all, set] = useState(false),
    list = queue(p.s, all ? undefined : p.today);
  return (
    <Card>
      <div className="between">
        <h2>{queue(p.s, p.today).length} due now</h2>
        <Button variant="outline" onClick={() => set(!all)}>
          <CalendarDays />
          {all ? "Due only" : "Show upcoming"}
        </Button>
      </div>
      {!list.length ? (
        <div className="mx-auto my-12 max-w-sm text-center">
          <CircleCheck className="mx-auto mb-3 text-primary" size={40} />
          <h2>All caught up</h2>
          <p className="my-3">
            New attempts schedule a retry. Open problem details to change the date.
          </p>
          <Button onClick={() => p.go(2)}>Browse problems</Button>
        </div>
      ) : (
        <div className="divide-y">
          {list.map((t) => (
            <ProblemRow key={t.id} t={t} p={p} mode="review" />
          ))}
        </div>
      )}
    </Card>
  );
}
function Sessions({ s, d, edit, open }: ViewProps & { d?: number }) {
  return (
    <div className="max-h-[430px] divide-y overflow-auto">
      {s.sessions
        .map((x, i) => ({ ...x, i }))
        .filter((x) => !d || d === x.d)
        .sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i)
        .map((x) => (
          <div className="flex items-center py-3" key={x.i}>
            <div className="min-w-0 flex-1">
              <b>{duration(x.sec)}</b>
              <small>
                {" "}
                · Day {x.d} · {fmt(x.date)}
              </small>
              <p className="text-sm wrap-anywhere">{x.memo}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Edit session"
              onClick={() => open({ kind: "time", d: x.d, entryId: x.id })}
            >
              <NotebookPen />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete session"
              onClick={() => {
                if (confirm("Delete this session from your totals?"))
                  edit((v) => ({ ...v, sessions: v.sessions.filter((t) => t.id !== x.id) }));
              }}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
    </div>
  );
}
export function Stats(p: ViewProps) {
  const { s, open, visit } = p,
    mocks = studies.filter((d) => d.mock),
    graded = mocks.filter((d) => s.log[d.d]?.scored);
  const tasks = catalog(s);
  const unique = (ts: Task[]) => new Set(ts.map((t) => t.name)).size;
  return (
    <div className="grid gap-5">
      <Analytics {...p} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Study days", studies.filter((d) => progress(s, d).done).length + " / 78"],
          [
            "Unique solo solves",
            unique(tasks.filter((t) => get(s, t.id).s === 3)) + " / " + unique(tasks),
          ],
          ["Time logged", duration(total(s))],
          [
            "Average score",
            graded.length
              ? (graded.reduce((a, d) => a + score(s.log[d.d]), 0) / graded.length).toFixed(1) +
                " / 5"
              : "—",
          ],
        ].map(([k, v]) => (
          <Card key={k}>
            <small>{k}</small>
            <h2 className="mt-2 text-2xl">{v}</h2>
          </Card>
        ))}
      </div>
      <div className="layout">
        <Card>
          <h2>Time by week</h2>
          <p className="mt-1 text-sm">Goal of {duration(s.goal * 360)} per week</p>
          {weeks.map((w, i) => {
            const n = days.filter((d) => d.w === i).reduce((a, d) => a + total(s, d.d), 0);
            return (
              <div
                key={i}
                className="mt-4 grid grid-cols-[70px_1fr_80px] items-center gap-3 text-sm"
              >
                <span>Week {pad(i + 1)}</span>
                <Bar n={n} max={s.goal * 360} />
                <span className="text-right">{duration(n)}</span>
              </div>
            );
          })}
        </Card>
        <Card>
          <h2>Problem results</h2>
          <p className="my-2 text-sm">
            {Object.values(s.problems).reduce((a, x) => a + x.history.length, 0)} total attempts
          </p>
          {labels.map((a, i) => {
            const n = tasks.filter((t) => get(s, t.id).s === i).length;
            return (
              <div className="my-4" key={a}>
                <div className="between mb-2 text-sm">
                  {a}
                  <b>{n}</b>
                </div>
                <Bar n={n} max={tasks.length} />
              </div>
            );
          })}
          <h2 className="mt-8">Mock readiness</h2>
          <p className="mt-2 text-sm">
            {graded.slice(-3).filter((d) => score(s.log[d.d]) >= 4 && s.log[d.d].score?.[2]).length}{" "}
            qualifying rounds among the last {Math.min(3, graded.length)} scored. Aim for 4/5 with
            independent code in two of your last three.
          </p>
        </Card>
        <Card>
          <h2 className="mb-4">Interview results</h2>
          {mocks.map((d) => (
            <div className="between border-t py-2" key={d.d}>
              <button className="text-sm font-medium" onClick={() => visit(d.d)}>
                Day {d.d} · {d.title}
              </button>
              <Button variant="ghost" size="sm" onClick={() => open({ kind: "score", d: d.d })}>
                {s.log[d.d]?.scored ? score(s.log[d.d]) + " / 5 · Edit" : "Score"}
              </Button>
            </div>
          ))}
        </Card>
        <Card>
          <div className="between">
            <h2>Session history</h2>
            <Button size="sm" variant="ghost" onClick={() => open({ kind: "time", d: s.day })}>
              <Plus />
              Log time
            </Button>
          </div>
          {!s.sessions.length && <p className="mt-3 text-sm">No sessions yet.</p>}
          <Sessions {...p} />
        </Card>
      </div>
      <Card>
        <h2>Study journal</h2>
        {!days.some((d) => s.log[d.d]?.notes) && (
          <p className="mt-3 text-sm">Your daily notes will appear here.</p>
        )}
        {days
          .filter((d) => s.log[d.d]?.notes)
          .map((d) => (
            <div key={d.d} className="mt-4 border-t pt-4">
              <button className="link" onClick={() => visit(d.d)}>
                Day {d.d} · {d.title}
              </button>
              <Markdown text={s.log[d.d].notes ?? ""} />
            </div>
          ))}
      </Card>
    </div>
  );
}
