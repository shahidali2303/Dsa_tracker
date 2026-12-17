import { useRef, useState } from "react";
import { Play, RotateCcw, Save, Timer } from "lucide-react";
import { db } from "../lib/client";
import { catalog, lesson, lookup, fmt, type Study } from "../lib/model";
import lessons from "../lib/lessons.json";
import { sets, starter, matches } from "../lib/assess";
import type { Result } from "../../supabase/functions/run-cpp/runner";
import type { ViewProps } from "../Workspace";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { clock, useNow } from "./Planner";
async function compile(code: string, inputs: string[]): Promise<Result[]> {
  if (!db) throw Error("Connect Supabase to run code.");
  const { data, error } = await db.functions.invoke("run-cpp", { body: { code, inputs } });
  if (error) {
    let detail = "Check the run-cpp function, origin and Judge0 configuration.";
    try {
      detail = (await error.context.json()).error || detail;
    } catch {}
    throw Error(detail);
  }
  if (!data?.results || data.results.length !== inputs.length)
    throw Error("Incomplete runner response.");
  return data.results;
}
function Editor({
  code,
  change,
  run,
  disabled,
}: {
  code: string;
  change: (s: string) => void;
  run: () => void;
  disabled?: boolean;
}) {
  const paint = useRef<HTMLPreElement>(null),
    lines = useRef<HTMLDivElement>(null),
    [tabs, enable] = useState(true);
  const chunks = code.split(
    /(\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#\w+|\b(?:int|long|bool|char|float|double|string|using|namespace|std|auto|return|void|class|struct|vector|const|if|else|while|for|continue|break|switch|case|true|false|cin|cout|size_t|unsigned|static|include|new|nullptr|[0-9]+)\b)/g,
  );
  return (
    <div className="overflow-hidden rounded-xl bg-[#0b2522] text-emerald-50">
      <div className="between border-b border-white/15 px-4 py-2 text-xs">
        <span>main.cpp · C++17</span>
        <button className="text-emerald-200" onClick={() => enable(!tabs)}>
          Tab {tabs ? "indents" : "moves focus"} · Esc
        </button>
      </div>
      <div className="flex">
        <div aria-hidden ref={lines} className="editor-lines">
          {code.split("\n").map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <pre className="editor-layer" aria-hidden ref={paint}>
            {chunks.map((s, i) =>
              i % 2 ? (
                <span
                  key={i}
                  style={{
                    color: s.startsWith("//")
                      ? "#8bb7ae"
                      : s.match(/^['"0-9]/)
                        ? "#ffda93"
                        : "#66eac9",
                  }}
                >
                  {s}
                </span>
              ) : (
                s
              ),
            )}
            {"\n"}
          </pre>
          <textarea
            className="editor-layer"
            aria-label="C++ source"
            wrap="off"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            maxLength={48000}
            value={code}
            readOnly={disabled}
            onScroll={(e) => {
              const t = e.currentTarget;
              paint.current!.scrollTop = lines.current!.scrollTop = t.scrollTop;
              paint.current!.scrollLeft = t.scrollLeft;
            }}
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") enable(false);
              if (disabled) return;
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                run();
                return;
              }
              if (e.key === "Tab" && tabs && !e.shiftKey && code.length <= 47996) {
                e.preventDefault();
                const t = e.currentTarget,
                  i = t.selectionStart;
                change(code.slice(0, i) + "    " + code.slice(t.selectionEnd));
                requestAnimationFrame(() => t.setSelectionRange(i + 4, i + 4));
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
function Output({ r, expected }: { r: Result; expected?: string }) {
  const pass = r.ok && (!expected || matches(r.output, expected));
  return (
    <div className="min-w-0 space-y-2">
      <div className="between flex-wrap">
        <b className={pass ? "text-primary" : "text-orange-600"}>
          {!r.ok ? r.status : expected ? (pass ? "Passed" : "Output differs") : "Executed"}
        </b>
        <small>
          {r.time || "—"} s · {r.memory} KB
        </small>
      </div>
      <pre className="codeblock max-h-64">
        {r.output || r.diagnostic || "(empty output)"}
        {r.output && r.diagnostic ? "\n" + r.diagnostic : ""}
      </pre>
      {expected && !pass && <pre className="overflow-auto text-sm">Expected {expected}</pre>}
    </div>
  );
}
const disclosure =
  "Running sends your code and input to your configured Judge0 runner. Keep secrets out of submissions.";
type Program = Study["programs"][string];
export function Lab(p: ViewProps) {
  const { s, today, edit } = p,
    [id, select] = useState(p.target || "scratch");
  const l = id.startsWith("lesson-") ? lesson(+id.slice(7)) : undefined,
    t = id.startsWith("task-") ? lookup(s, +id.slice(5)) : undefined;
  const initial = {
    title: l?.title || t?.name || "Scratchpad",
    code: l?.code ?? starter,
    input: "",
    expected: l?.expected ?? "",
    date: today,
  };
  const program = s.programs[id] ?? initial;
  const [busy, set] = useState(false),
    [error, fail] = useState(""),
    [result, show] = useState<{ id: string; code: string; input: string; r: Result }>();
  const update = (patch: Partial<Program>) =>
    edit((v) => ({
      ...v,
      programs: { ...v.programs, [id]: { ...(v.programs[id] ?? initial), ...patch, date: today } },
    }));
  async function run() {
    if (busy || !program.code.trim()) return;
    set(true);
    fail("");
    show(undefined);
    update({});
    try {
      const [r] = await compile(program.code, [program.input]);
      show({ id, code: program.code, input: program.input, r });
    } catch (e) {
      fail((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <div className="grid gap-5">
      <Card className="between flex-wrap">
        <label className="min-w-0 flex-1">
          Workspace
          <select
            value={id}
            onChange={(e) => {
              select(e.target.value);
              fail("");
              show(undefined);
            }}
          >
            <option value="scratch">Scratchpad</option>
            <optgroup label="Lessons">
              {lessons.map((x) => (
                <option value={"lesson-" + x.day} key={x.day}>
                  {x.day} · {x.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Problem solutions">
              {catalog(s).map((x) => (
                <option value={"task-" + x.id} key={x.id}>
                  {x.d} · {x.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="min-w-0 flex-1">
          Saved programs
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) {
                select(e.target.value);
                fail("");
                show(undefined);
              }
            }}
          >
            <option value="">{Object.keys(s.programs).length} saved · Open…</option>
            {Object.entries(s.programs)
              .sort((a, b) => b[1].date.localeCompare(a[1].date))
              .map(([key, a]) => (
                <option value={key} key={key}>
                  {a.title} · {key} · {fmt(a.date)}
                </option>
              ))}
          </select>
        </label>
      </Card>
      <div className="layout">
        <Card className="space-y-4 self-start">
          <div className="between flex-wrap">
            <h2>{program.title}</h2>
            {t && (
              <a className="link" href={t.url} target="_blank" rel="noreferrer">
                Problem ↗
              </a>
            )}
            {l && (
              <button className="link" onClick={() => p.go(5, String(l.day))}>
                Lesson
              </button>
            )}
          </div>
          <Editor key={id} code={program.code} change={(code) => update({ code })} run={run} />
          <div className="between flex-wrap">
            <Button onClick={run} disabled={busy || !program.code.trim()}>
              <Play />
              {busy ? "Running…" : "Run C++"}
            </Button>
            <Button variant="outline" onClick={() => update({})}>
              <Save />
              Save
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (confirm("Replace this saved program and input with the starting example?"))
                  update(initial);
              }}
            >
              <RotateCcw />
              Reset
            </Button>
          </div>
          <small>Changes autosave · Ctrl / ⌘ + Enter runs your program</small>
        </Card>
        <Card className="space-y-4 self-start">
          <h2>Test console</h2>
          <label>
            Standard input
            <textarea
              className="font-mono"
              rows={4}
              maxLength={8000}
              value={program.input}
              onChange={(e) => update({ input: e.target.value })}
            />
          </label>
          <label>
            Expected output (optional)
            <textarea
              className="font-mono"
              rows={3}
              maxLength={8000}
              value={program.expected}
              onChange={(e) => update({ expected: e.target.value })}
            />
          </label>
          <small className="block">{disclosure}</small>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          {result &&
          result.id === id &&
          program.code === result.code &&
          program.input === result.input ? (
            <Output r={result.r} expected={program.expected} />
          ) : (
            <p className="notice" role="status">
              {busy ? "Waiting for runner…" : "Output will appear here."}
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
type Exam = Study["exams"][string];
function total(a: Exam) {
  return (
    Object.values(a.results).reduce((n, v) => n + v, 0) +
    " / " +
    sets[a.set].questions.reduce((n, x) => n + x.cases.length, 0)
  );
}
export function Assessments(p: ViewProps) {
  const { s, edit, today } = p,
    history = Object.values(s.exams).sort((a, b) => b.started - a.started),
    active = history.find((a) => !a.finished);
  const start = (set: number) => {
    const id = crypto.randomUUID(),
      started = Date.now();
    const a: Exam = {
      id,
      started,
      deadline: started + sets[set].minutes * 60000,
      set,
      date: today,
      answers: {},
      results: {},
    };
    edit((v) => ({ ...v, exams: { ...v.exams, [id]: a } }));
  };
  if (active) return <Attempt key={active.id} p={p} a={active} />;
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 md:grid-cols-3">
        {sets.map((x, i) => (
          <Card key={i} className="flex flex-col gap-4">
            <div className="between">
              <span className="badge">
                <Timer size={15} />
                {x.minutes} min
              </span>
              <small>
                {x.questions.length} {i ? "questions" : "question"}
              </small>
            </div>
            <h2>{x.name}</h2>
            <p className="grow text-sm">{x.questions.map((q) => q.title).join(" · ")}</p>
            <Button onClick={() => start(i)}>Start assessment</Button>
          </Card>
        ))}
      </div>
      <div className="notice">
        The clock keeps running when you leave. Use Check cases before time expires. Each passing
        case earns one point. Editing a solution resets its points. Unchecked answers score zero.{" "}
        {disclosure}
      </div>
      <Card className="space-y-4">
        <h2>Assessment history</h2>
        {!history.length && <p>Completed attempts will appear here.</p>}
        {history.map((a) => (
          <details className="border-t pt-4" key={a.id}>
            <summary>
              {fmt(a.date)} · {sets[a.set].name} · {total(a)}
            </summary>
            {sets[a.set].questions.map((q, i) => (
              <div key={i} className="mt-4 space-y-2">
                <b>
                  {q.title} · {a.results[i] || 0}/{q.cases.length}
                </b>
                <p>{q.prompt}</p>
                <pre className="codeblock">{a.answers[i] || "No solution saved"}</pre>
              </div>
            ))}
          </details>
        ))}
      </Card>
    </div>
  );
}
function Attempt({ a, p }: { a: Exam; p: ViewProps }) {
  const now = useNow(true),
    [i, select] = useState(0),
    [busy, set] = useState(false),
    [error, fail] = useState(""),
    [results, show] = useState<Result[]>([]);
  const setInfo = sets[a.set],
    q = setInfo.questions[i],
    code = a.answers[i] ?? starter,
    left = Math.max(0, Math.ceil((a.deadline - now) / 1000));
  function update(fn: (e: Exam) => Exam) {
    p.edit((v) => {
      const cur = v.exams[a.id];
      if (!cur || cur.finished || Date.now() >= cur.deadline) return v;
      return { ...v, exams: { ...v.exams, [a.id]: fn(cur) } };
    });
  }
  async function check() {
    if (!left || busy || !code.trim() || Date.now() >= a.deadline) return;
    set(true);
    fail("");
    show([]);
    try {
      const rs = await compile(
        code,
        q.cases.map((c) => c[0]),
      );
      const score = rs.filter((r, k) => r.ok && matches(r.output, q.cases[k][1])).length;
      update((e) =>
        (e.answers[i] ?? starter) !== code
          ? e
          : { ...e, answers: { ...e.answers, [i]: code }, results: { ...e.results, [i]: score } },
      );
      show(rs);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <div className="grid gap-5">
      <Card className="between flex-wrap">
        <h2>{setInfo.name}</h2>
        <b className="text-xl text-primary tabular-nums">{clock(left)} left</b>
        <span>{total(a)} points</span>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            if (confirm("Finish now with the current score?"))
              update((x) => ({ ...x, finished: Date.now() }));
          }}
        >
          Finish assessment
        </Button>
      </Card>
      <div className="layout">
        <Card className="space-y-4 self-start">
          <div className="flex gap-2">
            {setInfo.questions.map((_, j) => (
              <Button
                key={j}
                variant={i === j ? "default" : "outline"}
                disabled={busy}
                onClick={() => {
                  select(j);
                  show([]);
                  fail("");
                }}
              >
                Q{j + 1}
              </Button>
            ))}
          </div>
          <h2>{q.title}</h2>
          <p>{q.prompt}</p>
          <Editor
            key={i}
            code={code}
            disabled={busy || !left}
            change={(value) => {
              show([]);
              update((e) => ({
                ...e,
                answers: { ...e.answers, [i]: value },
                results: { ...e.results, [i]: 0 },
              }));
            }}
            run={check}
          />
          <Button disabled={busy || !left || !code.trim()} onClick={check}>
            <Play />
            {busy ? "Running…" : "Check cases"}
          </Button>{" "}
          <small>
            {a.results[i] || 0} / {q.cases.length} passed
          </small>
          {error && <div className="error">{error}</div>}
        </Card>
        <Card className="space-y-4 self-start">
          <h2>Test cases</h2>
          <small>Checks must finish before the deadline. {disclosure}</small>
          {q.cases.map(([input, expected], k) => (
            <details key={k} open={k === 0 || !!results[k]}>
              <summary>
                Case {k + 1}{" "}
                {results[k] && (results[k].ok && matches(results[k].output, expected) ? "✓" : "×")}
              </summary>
              <pre className="my-2 overflow-auto rounded-lg bg-muted p-3 text-sm">
                Input{"\n"}
                {input}
                {"\n\n"}Expected{"\n"}
                {expected}
              </pre>
              {results[k] && <Output r={results[k]} expected={expected} />}
            </details>
          ))}
        </Card>
      </div>
    </div>
  );
}
