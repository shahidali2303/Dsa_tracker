import { useState, type FormEvent, type ReactNode } from "react";
import {
  Star,
  Plus,
  Check,
  Play,
  BookOpen,
  NotebookPen,
  Trash2,
  CodeXml,
  Eye,
  Pencil,
} from "lucide-react";
import type { ViewProps } from "../Workspace";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import {
  get,
  catalog,
  days,
  lesson,
  info,
  lookup,
  studies,
  weeks,
  type Task,
  type Study,
  type Problem,
} from "../lib/model";
import lessons from "../lib/lessons.json";
import { cn } from "../lib/utils";

function inline(text: string) {
  return text
    .split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g)
    .map((s, i) => {
      if (i % 2 === 0) return s;
      if (s.startsWith("**")) return <strong key={i}>{s.slice(2, -2)}</strong>;
      if (s.startsWith("*")) return <em key={i}>{s.slice(1, -1)}</em>;
      if (s.startsWith("`"))
        return (
          <code key={i} className="rounded bg-muted px-1 text-primary">
            {s.slice(1, -1)}
          </code>
        );
      const m = s.match(/^\[(.+)\]\((https?:\/\/.+)\)$/);
      return m ? (
        <a key={i} className="link" href={m[2]} target="_blank" rel="noreferrer">
          {m[1]}
        </a>
      ) : (
        s
      );
    });
}
// Deliberately render a small Markdown subset as React text. Never inject HTML.
export function Markdown({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let code: string[] | null = null;
  const block = () =>
    nodes.push(
      <pre className="codeblock" key={nodes.length}>
        {code?.join("\n")}
      </pre>,
    );
  for (const line of text.split("\n")) {
    if (line.startsWith("```")) {
      if (code) {
        block();
        code = null;
      } else code = [];
      continue;
    }
    if (code) {
      code.push(line);
      continue;
    }
    const k = nodes.length,
      content = inline(line.replace(/^(#{1,3} |[-*] |> )/, ""));
    nodes.push(
      line.startsWith("# ") ? (
        <h2 key={k}>{content}</h2>
      ) : line.match(/^#{2,3} /) ? (
        <h3 key={k} className="text-lg font-semibold">
          {content}
        </h3>
      ) : line.match(/^[-*] /) ? (
        <div key={k} className="ml-4 list-item list-disc">
          {content}
        </div>
      ) : line.startsWith("> ") ? (
        <blockquote key={k} className="border-l-2 border-primary pl-3 italic">
          {content}
        </blockquote>
      ) : (
        <div key={k}>{content || <br />}</div>
      ),
    );
  }
  if (code) block();
  return (
    <div className="space-y-2 wrap-anywhere text-[15px] leading-relaxed">
      {text ? nodes : <p>No notes yet.</p>}
    </div>
  );
}
export function NoteBox({
  value,
  change,
  title = "Study notes",
}: {
  value: string;
  change: (v: string) => void;
  title?: string;
}) {
  const [preview, set] = useState(false);
  return (
    <div className="grid gap-3">
      <div className="between">
        <h2>{title}</h2>
        <Button size="sm" variant="outline" onClick={() => set(!preview)}>
          {preview ? <Pencil /> : <Eye />}
          {preview ? "Edit" : "Preview"}
        </Button>
      </div>
      {preview ? (
        <Markdown text={value} />
      ) : (
        <textarea
          aria-label={title}
          value={value}
          onChange={(e) => change(e.target.value)}
          rows={5}
          maxLength={20000}
          placeholder="Markdown · # Heading, **bold**, - list, inline or fenced code"
        />
      )}
    </div>
  );
}
export function Learn(p: ViewProps) {
  const { s, edit, go, visit } = p;
  const [d, set] = useState(Number(p.target) || (lesson(s.day) ? s.day : s.day - 1)),
    [answer, type] = useState(""),
    [show, reveal] = useState(false),
    [filter, search] = useState("");
  const l = lesson(d) ?? lessons[0],
    day = days[l.day - 1],
    x = s.checks?.[l.day];
  function choose(i: number) {
    set(i);
    type("");
    reveal(false);
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    const correct = answer.trim() === l.expected;
    edit((v) => ({
      ...v,
      checks: {
        ...v.checks,
        [d]: { first: x?.first ?? correct, correct, tries: (x?.tries ?? 0) + 1, date: p.today },
      },
    }));
    reveal(true);
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
      <Card className="self-start">
        <h2>Lesson library</h2>
        <p className="my-3 text-sm">
          {Object.values(s.checks ?? {}).filter((c) => c.correct).length} / 78 checks passed
        </p>
        <Input
          aria-label="Find a concept"
          placeholder="Find a concept"
          type="search"
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
        <div className="mt-3 max-h-52 overflow-auto lg:max-h-[67vh]">
          {lessons
            .filter((a) =>
              [a.title, days[a.day - 1].title, weeks[days[a.day - 1].w].topic, a.day]
                .join(" ")
                .toLowerCase()
                .includes(filter.toLowerCase()),
            )
            .map((a) => (
              <button
                key={a.day}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted",
                  a.day === d && "bg-accent font-semibold text-primary",
                )}
                onClick={() => choose(a.day)}
              >
                <small className="w-6 shrink-0">{a.day}</small>
                {a.title}
                {s.checks?.[a.day]?.correct && (
                  <Check className="ml-auto shrink-0 text-primary" size={15} />
                )}
              </button>
            ))}
        </div>
      </Card>
      <div className="grid min-w-0 content-start gap-5">
        <Card className="space-y-4">
          <div className="between flex-wrap">
            <span className="badge">
              Day {l.day} · Week {day.w + 1} · {weeks[day.w].topic}
            </span>
            <button className="link" onClick={() => visit(l.day)}>
              Open practice
            </button>
          </div>
          <h2 className="text-2xl">{l.title}</h2>
          <div>{l.idea}</div>
          {d === 1 && (
            <details className="rounded-xl border p-4">
              <summary>New to C++? Read this example line by line</summary>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                <li>
                  <code>#include</code> makes library features available. Here we need{" "}
                  <code>cout</code> for output and <code>vector</code> to hold numbers.
                </li>
                <li>
                  Execution begins inside <code>main()</code>. The name <code>sum</code> holds a
                  small function, called a lambda.
                </li>
                <li>
                  <code>const vector&lt;int&gt;&amp; a</code> lets the function read the original
                  list without copying or changing it. The first element is <code>a[0]</code>.
                </li>
                <li>
                  <code>long long s = 0</code> creates a running total. The loop assigns each value
                  in turn to <code>x</code>. Each <code>s += x</code> adds that value to the total.
                </li>
                <li>
                  <code>return s</code> sends the total back to the caller. <code>cout</code>{" "}
                  displays it. Try an empty list and then three negative numbers in the lab.
                </li>
              </ol>
            </details>
          )}
          <details>
            <summary>How to read the complexity</summary>
            <p className="mt-2 text-sm">
              Let n be the number of inputs. O(1) work stays bounded as n grows. O(log n) often
              comes from halving the search area. A single scan is O(n). Checking every pair is
              O(n²). Extra space counts the additional memory the algorithm needs.
            </p>
          </details>
          <div className="notice">{day.desc}</div>
          <div className="between">
            <b>Predict the output</b>
            <Button variant="outline" size="sm" onClick={() => go(8, "lesson-" + d)}>
              <Play />
              Open in lab
            </Button>
          </div>
          <pre className="codeblock">{l.code}</pre>
          <form className="flex flex-wrap gap-2" onSubmit={submit}>
            <Input
              required
              className="min-w-40 flex-1"
              value={answer}
              onChange={(e) => type(e.target.value)}
              placeholder="Exact output"
              aria-label="Predicted output"
            />
            <Button type="submit">Check answer</Button>
          </form>
          {show && (
            <div role="status" className="notice">
              {x?.correct ? "Correct." : "Look at the trace and try again."} Output{" "}
              <code>{l.expected}</code>
            </div>
          )}
          <details open={show}>
            <summary>Worked trace and explanation</summary>
            <div className="mt-2">{l.trace}</div>
          </details>
          <div className="rounded-xl bg-muted p-4">
            <b>Complexity</b>
            <p className="mt-1 text-sm">{l.cost}</p>
            <b className="mt-3 block">Common mistake</b>
            <p className="mt-1 text-sm">{l.trap}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {day.items.map((t) => (
              <Button
                key={t.id}
                variant="outline"
                size="sm"
                onClick={() => p.open({ kind: "problem", t })}
              >
                {t.name}
              </Button>
            ))}
          </div>
          <div className="between">
            <Button
              variant="ghost"
              onClick={() =>
                edit((v) => ({
                  ...v,
                  log: { ...v.log, [d]: { ...v.log[d], learn: !v.log[d]?.learn, date: p.today } },
                }))
              }
            >
              {s.log[d]?.learn ? <Check /> : <BookOpen />}
              {s.log[d]?.learn ? "Completed" : "Mark learned"}
            </Button>
            {d < 90 && (
              <Button onClick={() => choose(lessons.find((a) => a.day > d)!.day)}>
                Next lesson
              </Button>
            )}
          </div>
        </Card>
        <Card>
          <NoteBox
            value={s.log[d]?.notes ?? ""}
            change={(notes) =>
              edit((v) => ({ ...v, log: { ...v.log, [d]: { ...v.log[d], notes, date: p.today } } }))
            }
          />
        </Card>
      </div>
    </div>
  );
}
export function MetaFields({ x, t, s }: { x: Problem; t: Task; s: Study }) {
  const m = info(s, t);
  return (
    <div className="grid grid-cols-2 gap-3">
      <label>
        Difficulty
        <select name="level" defaultValue={m.difficulty}>
          {["Easy", "Medium", "Hard"].map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <label>
        Pattern
        <Input name="pattern" maxLength={100} defaultValue={m.pattern} />
      </label>
      <label>
        Confidence
        <select name="confidence" defaultValue={x.confidence || ""}>
          <option value="">Unrated</option>
          {["1 · Lost", "2 · Unsure", "3 · Slow", "4 · Confident", "5 · Fluent"].map((a, i) => (
            <option value={i + 1} key={a}>
              {a}
            </option>
          ))}
        </select>
      </label>
      <label>
        Minutes spent
        <Input type="number" name="minutes" defaultValue={x.minutes} min={0} max={1440} />
      </label>
      <label>
        Time cost
        <Input name="timeCost" defaultValue={x.timeCost} maxLength={80} placeholder="O(n)" />
      </label>
      <label>
        Extra space
        <Input name="spaceCost" defaultValue={x.spaceCost} maxLength={80} placeholder="O(1)" />
      </label>
    </div>
  );
}
export function Tools({ p, t }: { p: ViewProps; t: Task }) {
  const x = get(p.s, t.id);
  return (
    <div className="flex gap-1">
      <Button
        variant="ghost"
        size="icon"
        aria-pressed={!!x.bookmark}
        title="Bookmark"
        aria-label="Bookmark"
        onClick={() =>
          p.edit((v) => ({
            ...v,
            problems: { ...v.problems, [t.id]: { ...get(v, t.id), bookmark: !x.bookmark } },
          }))
        }
      >
        <Star className={x.bookmark ? "fill-amber-400 text-amber-600" : ""} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        title="Open C++ solution"
        aria-label="Open C++ solution"
        onClick={() => p.go(8, "task-" + t.id)}
      >
        <CodeXml className={p.s.programs?.["task-" + t.id] ? "text-primary" : ""} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        title="Log mistake"
        aria-label="Log mistake"
        onClick={() => p.go(7, String(t.id))}
      >
        <NotebookPen />
      </Button>
    </div>
  );
}
export function AddTask({ p }: { p: ViewProps }) {
  const [visible, set] = useState(false);
  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      v = (k: string) => String(f.get(k) || "").trim();
    const id = Date.now() * 1000 + Math.floor(Math.random() * 1000),
      d = +v("day");
    if (!URL.canParse(v("url"))) return alert("Please check the problem URL.");
    const url = new URL(v("url"));
    if (!["https:", "http:"].includes(url.protocol) || !v("name"))
      return alert("Enter a name and an HTTP or HTTPS link.");
    const t = {
      id,
      name: v("name"),
      url: url.href,
      d,
      w: Math.floor((d - 1) / 7),
      j: 2,
      platform: v("platform") || url.hostname,
    };
    p.edit((s) => ({
      ...s,
      custom: { ...s.custom, [id]: t },
      problems: {
        ...s.problems,
        [id]: {
          ...get(s, id),
          pattern: v("pattern"),
          difficulty: v("level") as Problem["difficulty"],
        },
      },
    }));
    set(false);
  }
  return (
    <>
      <Button onClick={() => set(true)}>
        <Plus />
        Add problem
      </Button>
      <Dialog open={visible} onOpenChange={set}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle className="mb-4 text-xl font-bold">Add practice problem</DialogTitle>
          <form className="grid gap-3" onSubmit={add}>
            <label>
              Title
              <Input name="name" required maxLength={160} />
            </label>
            <label>
              Problem URL
              <Input name="url" type="url" maxLength={1000} required placeholder="https://…" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label>
                Platform
                <Input name="platform" placeholder="From URL" maxLength={60} />
              </label>
              <label>
                Difficulty
                <select name="level" defaultValue="Medium">
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                </select>
              </label>
            </div>
            <label>
              Pattern
              <Input name="pattern" maxLength={80} required />
            </label>
            <label>
              Practice day
              <select name="day" defaultValue={lesson(p.s.day) ? p.s.day : 1}>
                {studies.map((d) => (
                  <option key={d.d} value={d.d}>
                    {d.d} · {d.title}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit">Add to plan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
export function Mistakes(p: ViewProps) {
  const { s, edit } = p;
  const [q, search] = useState(""),
    [all, set] = useState(false),
    [item, select] = useState("");
  const rows = Object.entries(s.mistakes ?? {})
    .filter(
      ([, x]) =>
        !x.hidden &&
        (all || !x.resolved) &&
        [x.why, x.fix, x.kind, lookup(s, x.task)?.name]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) => b[1].date.localeCompare(a[1].date));
  const current = s.mistakes?.[item];
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form),
      v = (k: string) => String(f.get(k) || "").trim(),
      id = item || crypto.randomUUID();
    edit((a) => ({
      ...a,
      mistakes: {
        ...a.mistakes,
        [id]: {
          task: +v("task"),
          kind: v("kind"),
          why: v("why"),
          fix: v("fix"),
          date: current?.date ?? p.today,
          resolved: current?.resolved ?? false,
        },
      },
    }));
    form.reset();
    select("");
  }
  return (
    <div className="layout">
      <Card className="space-y-4">
        <div className="between">
          <h2>{rows.length} entries</h2>
          <Button variant="outline" onClick={() => set(!all)}>
            {all ? "Open only" : "Include resolved"}
          </Button>
        </div>
        <Input
          type="search"
          placeholder="Search mistakes or fixes"
          aria-label="Search notebook"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {!rows.length && (
          <p className="py-6">Record a failed example and the rule that would have caught it.</p>
        )}
        {rows.map(([id, x]) => {
          const t = lookup(s, x.task);
          const update = (patch: Partial<typeof x>) =>
            edit((v) => ({
              ...v,
              mistakes: { ...v.mistakes, [id]: { ...v.mistakes[id], ...patch } },
            }));
          return (
            <article key={id} className="space-y-3 border-t pt-4">
              <div className="between">
                <b>{t?.name}</b>
                <span className="badge">{x.kind}</span>
              </div>
              <small>{x.date}</small>
              <Markdown text={x.why} />
              <div className="notice">
                <b>Correction</b>
                <Markdown text={x.fix} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => update({ resolved: !x.resolved })}
                >
                  {x.resolved ? "Reopen" : "Resolve"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => select(id)}>
                  Edit
                </Button>
                {t && (
                  <Button size="sm" variant="ghost" onClick={() => p.open({ kind: "retry", t })}>
                    Retry
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete mistake"
                  onClick={() => {
                    if (confirm("Remove this notebook entry?")) update({ hidden: true });
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            </article>
          );
        })}
      </Card>
      <Card className="self-start">
        <form key={item} onSubmit={save} className="grid gap-4">
          <h2>{current ? "Edit mistake" : "New mistake"}</h2>
          <label>
            Problem
            <select
              name="task"
              defaultValue={current?.task ?? p.target ?? days[s.day - 1].items[0]?.id}
            >
              {catalog(s).map((t) => (
                <option key={t.id} value={t.id}>
                  Day {t.d} · {t.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select name="kind" defaultValue={current?.kind}>
              {[
                "Logic",
                "Boundary",
                "Complexity",
                "C++ syntax",
                "Missed pattern",
                "Testing",
                "Other",
              ].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label>
            What went wrong?
            <textarea rows={4} name="why" defaultValue={current?.why} maxLength={5000} required />
          </label>
          <label>
            How will you catch it next time?
            <textarea rows={4} name="fix" defaultValue={current?.fix} maxLength={5000} required />
          </label>
          <Button type="submit">Save mistake</Button>
          {item && (
            <Button variant="ghost" onClick={() => select("")}>
              Cancel
            </Button>
          )}
        </form>
      </Card>
    </div>
  );
}
