import { MetaFields, NoteBox } from "./Practice";
import { useState, type FormEvent } from "react";

import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import {
  dateKey,
  days,
  elapsed,
  fresh,
  get,
  labels,
  record,
  rubric,
  type Study,
  type Task,
} from "../lib/model";
import type { Update } from "../lib/sync";

export type Sheet =
  | { kind: "example" | "settings" }
  | { kind: "time"; d: number; entryId?: string; timerId?: string; finish?: boolean }
  | { kind: "problem" | "retry"; t: Task }
  | { kind: "score"; d: number };
const names = {
  example: "Day 1 · Find the maximum",
  settings: "Plan settings",
  time: "Log study time",
  problem: "Problem details",
  retry: "Record a retry",
  score: "Interview score",
};
export function Modal({
  sheet: m,
  s,
  edit,
  close,
  email,
}: {
  sheet: Sheet;
  s: Study;
  edit: (fn: Update) => void;
  close: () => void;
  email?: string;
}) {
  const [error, fail] = useState("");
  const old =
    m.kind === "time" && m.entryId !== undefined
      ? s.sessions.find((t) => t.id === m.entryId)
      : undefined;
  const seconds =
    old?.sec ?? (m.kind === "time" && m.finish ? Math.max(1, elapsed(s.timer)) : 1800);
  const x = "t" in m ? get(s, m.t.id) : null;
  const [note, setNote] = useState(x?.note ?? "");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      val = (k: string) => String(f.get(k) ?? "");
    switch (m.kind) {
      case "settings": {
        const name = val("name").trim();
        if (!name) return fail("Please enter a name.");
        edit((v) => ({
          ...v,
          name,
          schedule: v.start === val("start") ? v.schedule : {},
          start: val("start"),
          goal: +val("goal"),
        }));
        break;
      }
      case "time": {
        if (m.entryId && !old) return fail("That session has already been deleted.");
        if (m.finish && m.timerId !== s.timer?.id)
          return fail(
            "This timer changed on another device. Close this form to see the new session.",
          );
        const sec = Number(val("minutes")) * 60 + Number(val("seconds"));
        if (!sec || sec > 86400) return fail("Choose a duration between one second and 24 hours.");
        const entry = {
          id: old?.id ?? (m.finish && s.timer?.id ? s.timer.id : crypto.randomUUID()),
          sec,
          d: +val("d"),
          date: val("date"),
          memo: val("memo"),
        };
        edit((v) => ({
          ...v,
          timer: m.finish ? null : v.timer,
          sessions:
            m.entryId === undefined
              ? [...v.sessions, entry]
              : v.sessions.map((t) => (t.id === m.entryId ? entry : t)),
        }));
        break;
      }
      case "score": {
        const score = rubric.map((_, i) => f.has("c" + i));
        edit((v) => ({
          ...v,
          log: {
            ...v.log,
            [m.d]: { ...v.log[m.d], score, scored: true, notes: val("notes"), date: dateKey() },
          },
        }));
        break;
      }
      case "problem":
      case "retry": {
        const due = val("due") || null;
        const rename = m.kind === "problem" && !!s.custom[m.t.id];
        if (
          rename &&
          (!val("customTitle").trim() ||
            !/^https?:[/][/]/i.test(val("customUrl")) ||
            !URL.canParse(val("customUrl")))
        )
          return fail("Enter a title and valid HTTP or HTTPS problem URL.");
        edit((v) => {
          const prev = {
            ...get(v, m.t.id),
            pattern: val("pattern"),
            difficulty: val("level") as "Easy" | "Medium" | "Hard",
            minutes: val("minutes") ? +val("minutes") : undefined,
            confidence: +val("confidence") || undefined,
            timeCost: val("timeCost"),
            spaceCost: val("spaceCost"),
          };
          const next =
            m.kind === "retry"
              ? record(prev, +val("retry"), true)
              : val("result")
                ? record(prev, +val("result"))
                : { ...prev, due, step: due !== prev.due ? 0 : prev.step };
          const custom = rename
            ? {
                ...v.custom,
                [m.t.id]: {
                  ...v.custom[m.t.id],
                  name: val("customTitle").trim(),
                  url: val("customUrl"),
                  platform: val("customPlatform").trim() || new URL(val("customUrl")).hostname,
                },
              }
            : v.custom;
          return { ...v, custom, problems: { ...v.problems, [m.t.id]: { ...next, note } } };
        });
        break;
      }
    }
    close();
  }
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent aria-describedby={undefined}>
        <DialogTitle className="mb-5 pr-8 text-xl font-bold">
          {old ? "Edit session" : m.kind === "time" && m.finish ? "Finish session" : names[m.kind]}
        </DialogTitle>
        {m.kind === "example" ? (
          <div className="grid gap-4">
            <p>
              Find the maximum of a nonempty vector. Starting at zero fails for [-8, -3, -11, -2].
              Start with the first value instead.
            </p>
            <div className="notice">Best so far &nbsp; −8 → −3 → −3 → −2</div>
            <details>
              <summary>Reveal the C++ solution</summary>
              <pre className="mt-3 overflow-auto rounded-xl bg-[#0b2923] p-4 text-sm text-emerald-50">{`#include <vector>
#include <cstddef>
int largest(const std::vector<int>& a) {
    int best = a[0];
    for (std::size_t i = 1; i < a.size(); ++i)
        if (a[i] > best) best = a[i];
    return best;
}`}</pre>
            </details>
            <p>
              After each comparison, best holds the maximum of the prefix so far. That takes n − 1
              comparisons, O(n) time and O(1) extra space.
            </p>
          </div>
        ) : (
          <form className="grid gap-4" onSubmit={submit}>
            {m.kind === "settings" && (
              <>
                {email && <small>Signed in as {email}</small>}
                <label>
                  First name
                  <Input required maxLength={40} name="name" defaultValue={s.name} />
                </label>
                <label>
                  Day 1 date
                  <Input
                    required
                    type="date"
                    name="start"
                    min="2000-01-01"
                    max="2099-12-31"
                    defaultValue={s.start}
                  />
                </label>
                <label>
                  Minutes per study day
                  <Input
                    required
                    type="number"
                    min={1}
                    max={1440}
                    name="goal"
                    defaultValue={s.goal}
                  />
                </label>
                <p className="text-sm">
                  Changing the start date resets calendar overrides. Time entries and scheduled
                  reviews keep their original dates.
                </p>
                <div className="border-t pt-4">
                  <Button
                    variant="destructive"
                    onClick={() => {
                      if (
                        prompt(
                          "Type RESET to clear all study progress on this account across every device.",
                        ) === "RESET"
                      ) {
                        edit((v) => ({
                          ...fresh(v.name),
                          theme: v.theme,
                          generation: crypto.randomUUID(),
                        }));
                        close();
                      }
                    }}
                  >
                    Reset all progress
                  </Button>
                </div>
              </>
            )}
            {m.kind === "time" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    Plan day
                    <Input required name="d" type="number" min={1} max={90} defaultValue={m.d} />
                  </label>
                  <label>
                    Session date
                    <Input
                      required
                      name="date"
                      type="date"
                      max={dateKey()}
                      defaultValue={old?.date || dateKey()}
                    />
                  </label>
                  <label>
                    Minutes
                    <Input
                      required
                      name="minutes"
                      type="number"
                      min={0}
                      max={1440}
                      defaultValue={Math.floor(seconds / 60)}
                    />
                  </label>
                  <label>
                    Seconds
                    <Input
                      required
                      name="seconds"
                      type="number"
                      min={0}
                      max={59}
                      defaultValue={seconds % 60}
                    />
                  </label>
                </div>
                <label>
                  What did you study?
                  <Input
                    name="memo"
                    maxLength={180}
                    defaultValue={old?.memo ?? days[m.d - 1].title}
                  />
                </label>
              </>
            )}
            {m.kind === "score" && (
              <>
                <b>
                  Day {m.d} · {days[m.d - 1].title}
                </b>
                <p>One point per criterion met.</p>
                {rubric.map((a, i) => (
                  <label key={a} className="flex items-center gap-3">
                    <input type="checkbox" name={"c" + i} defaultChecked={s.log[m.d]?.score?.[i]} />
                    {a}
                  </label>
                ))}
                <label>
                  Day notes and feedback
                  <textarea
                    name="notes"
                    rows={4}
                    maxLength={20000}
                    defaultValue={s.log[m.d]?.notes}
                  />
                </label>
              </>
            )}
            {"t" in m && x && (
              <>
                <a className="link" href={m.t.url} target="_blank" rel="noreferrer">
                  {m.t.name} · Day {m.t.d}
                </a>
                {m.kind === "retry" ? (
                  <label>
                    Retry result
                    <select required name="retry" defaultValue="">
                      <option value="">Choose your result</option>
                      {[3, 2, 4, 1].map((i) => (
                        <option key={i} value={i}>
                          {labels[i]}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <>
                    <label>
                      Log a new attempt
                      <select name="result">
                        <option value="">Only update details</option>
                        {labels.slice(1).map((l, i) => (
                          <option key={l} value={i + 1}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Next review if no attempt is logged
                      <Input type="date" name="due" defaultValue={x.due ?? ""} />
                    </label>
                  </>
                )}
                {m.kind === "problem" && s.custom[m.t.id] && (
                  <div className="grid gap-3">
                    <label>
                      Custom title
                      <Input name="customTitle" required maxLength={160} defaultValue={m.t.name} />
                    </label>
                    <label>
                      Link
                      <Input
                        name="customUrl"
                        type="url"
                        required
                        maxLength={1000}
                        defaultValue={m.t.url}
                      />
                    </label>
                    <label>
                      Platform
                      <Input
                        name="customPlatform"
                        maxLength={60}
                        defaultValue={s.custom[m.t.id].platform}
                      />
                    </label>
                  </div>
                )}
                <MetaFields x={x} t={m.t} s={s} />
                <NoteBox title="Approach and complexity" value={note} change={setNote} />
                <details>
                  <summary>Attempt history ({x.history.length})</summary>
                  {x.history
                    .slice()
                    .reverse()
                    .map((a, i) => (
                      <small key={i} className="block py-1">
                        {a.date} · {a.review ? "Review · " : ""}
                        {labels[a.s]} {a.minutes ? ` · ${a.minutes} min` : ""}{" "}
                        {a.confidence ? ` · ${a.confidence}/5` : ""}
                      </small>
                    ))}
                </details>
              </>
            )}
            {error && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button type="submit">
                Save{" "}
                {m.kind === "time"
                  ? "session"
                  : m.kind === "score"
                    ? "score"
                    : m.kind === "retry"
                      ? "review"
                      : "changes"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
