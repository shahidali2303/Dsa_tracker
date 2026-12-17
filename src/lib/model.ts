import { z } from "zod";
import lessons from "./lessons.json" with { type: "json" };
import plan from "./plan.json" with { type: "json" };
export const pad = (n: number) => String(n).padStart(2, "0");
export const dateKey = (d = new Date()) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
export const dateObj = (s: string) => new Date(s + "T12:00:00");
export function plus(s: string, n: number) {
  const d = dateObj(s);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
export const fmt = (s: string, full = false) =>
  dateObj(s).toLocaleDateString(
    "en-IN",
    full
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
      : { day: "numeric", month: "short" },
  );
export const duration = (s: number) =>
  s > 0 && s < 60 ? s + "s" : Math.floor(s / 3600) + "h " + Math.floor((s % 3600) / 60) + "m";
export const labels = ["Not started", "Attempted", "With hint", "Solved solo", "Need help"];
export const intervals = [1, 3, 7, 15, 30];
export const rubric = [
  "Clarified inputs and constraints",
  "Justified the approach",
  "Wrote correct code independently",
  "Tested edge cases",
  "Explained time and space costs",
];
export const weeks = plan.map((w) => ({ topic: w.topic, goal: w.goal }));
export const days = plan.flatMap((w, i) =>
  w.days.map(({ title, desc, problems }, k) => {
    const d = i * 7 + k + 1;
    return {
      d,
      w: i,
      title,
      desc,
      rest: !problems.length,
      mock: /^Mock |^Readiness|^Online assessment/.test(title),
      items: problems.map((name, j) => ({
        name,
        id: 12 * i + k * 2 + j,
        d,
        j,
        w: i,
        url:
          "https://leetcode.com/problems/" +
          name
            .toLowerCase()
            .replace("sqrt(x)", "sqrtx")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/-$/, "") +
          "/",
      })),
    };
  }),
);
export type Day = (typeof days)[number];
export const tasks = days.flatMap((d) => d.items);
export type Task = (typeof tasks)[number];
export const studies = days.filter((d) => !d.rest);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => dateKey(dateObj(s)) === s);
const day = z.number().int().min(1).max(90);
const seconds = z.number().int().min(0).max(315360000);
const status = z.number().int().min(0).max(4);
const level = z.enum(["Easy", "Medium", "Hard"]);
const result = z.object({
  bookmark: z.boolean().optional(),
  confidence: z.number().int().min(1).max(5).optional(),
  minutes: z.number().nonnegative().max(1440).optional(),
  timeCost: z.string().optional(),
  spaceCost: z.string().optional(),
  pattern: z.string().optional(),
  difficulty: level.optional(),
  s: status,
  note: z.string().max(20000),
  due: date.nullable(),
  step: z.number().int().min(0).max(5),
  history: z.array(
    z.object({
      id: z.string().optional(),
      s: status,
      date,
      review: z.boolean().optional(),
      minutes: z.number().optional(),
      confidence: z.number().optional(),
    }),
  ),
});
const log = z
  .object({
    learn: z.boolean(),
    build: z.boolean(),
    reflect: z.boolean(),
    rest: z.boolean(),
    notes: z.string().max(20000),
    score: z.array(z.boolean()).max(5),
    scored: z.boolean(),
    date,
  })
  .partial();
const session = z.object({
  id: z.string().optional(),
  d: day,
  date,
  sec: seconds,
  memo: z.string().max(180),
});
const id = (min: number, max: number) =>
  z
    .string()
    .refine((k) => String(Number(k)) === k && Number.isInteger(+k) && +k >= min && +k <= max);
export const schema = z.object({
  v: z.literal(1),
  custom: z
    .record(
      id(156, Number.MAX_SAFE_INTEGER),
      z.object({
        id: z.number().int().min(156),
        name: z.string().min(1),
        url: z
          .string()
          .regex(/^https?:[/][/]/i)
          .url(),
        d: day,
        w: z.number().int().min(0).max(12),
        j: z.number(),
        platform: z.string(),
        hidden: z.boolean().optional(),
      }),
    )
    .default({}),
  programs: z
    .record(
      z.string().regex(/^[a-z0-9-]+$/),
      z.object({
        code: z.string().max(48000),
        input: z.string().max(8000),
        expected: z.string().max(8000),
        date,
        title: z.string(),
      }),
    )
    .default({}),
  mistakes: z
    .record(
      z.string().uuid(),
      z.object({
        date,
        task: z.number(),
        kind: z.string(),
        why: z.string(),
        fix: z.string(),
        resolved: z.boolean(),
        hidden: z.boolean().optional(),
      }),
    )
    .default({}),
  checks: z
    .record(
      id(1, 90),
      z.object({ correct: z.boolean(), first: z.boolean(), tries: z.number(), date }),
    )
    .default({}),
  schedule: z.record(id(1, 90), date).default({}),
  focus: z
    .object({
      id: z.string(),
      d: day,
      mode: z.enum(["work", "break"]),
      until: z.number(),
      left: z.number(),
      length: z.number(),
      breakMinutes: z.number(),
    })
    .nullable()
    .default(null),
  exams: z
    .record(
      z.string().uuid(),
      z.object({
        id: z.string(),
        set: z.number().int().min(0).max(2),
        started: z.number(),
        deadline: z.number(),
        finished: z.number().optional(),
        date,
        answers: z.record(z.string(), z.string()),
        results: z.record(z.string(), z.number()),
      }),
    )
    .default({}),
  theme: z.enum(["light", "dark"]).default("light"),
  generation: z.string().optional(),
  versions: z
    .array(z.object({ id: z.string(), label: z.string(), body: z.string(), date: z.string() }))
    .optional(),
  name: z.string().trim().min(1).max(40),
  start: date,
  goal: z.number().int().min(1).max(1440),
  day,
  log: z.record(id(1, 90), log),
  problems: z.record(id(0, Number.MAX_SAFE_INTEGER), result),
  sessions: z.array(session),
  timer: z
    .object({
      id: z.string().optional(),
      d: day,
      at: z.number().int().min(0).max(1e14),
      sec: seconds,
    })
    .nullable(),
});
export type Study = z.infer<typeof schema>;
export type Log = z.infer<typeof log>;
export type Entry = z.infer<typeof session>;
export type Problem = z.infer<typeof result>;
export const fresh = (name = "Nitin"): Study => ({
  v: 1,
  theme: "light",
  custom: {},
  programs: {},
  mistakes: {},
  checks: {},
  schedule: {},
  focus: null,
  exams: {},
  name,
  start: dateKey(),
  goal: 240,
  day: 1,
  log: {},
  problems: {},
  sessions: [],
  timer: null,
});
export const get = (s: Study, t: number): Problem =>
  s.problems[t] ?? { s: 0, note: "", due: null, step: 0, history: [] };
export const elapsed = (t: Study["timer"], at = Date.now()) =>
  t ? t.sec + (t.at ? Math.max(0, Math.floor((at - t.at) / 1000)) : 0) : 0;
export function pause(s: Study): Study {
  return s.timer ? { ...s, timer: { ...s.timer, at: 0, sec: elapsed(s.timer) } } : s;
}
export const record = (x: Problem, s: number, review = false, today = dateKey()): Problem => {
  if (!s) return { ...x, s: 0, step: 0, due: null };
  const step = s === 3 && x.due ? Math.min(5, x.step + 1) : 0;
  // Low-confidence successes stay in rotation until confidence improves.
  function nextDelay() {
    if (s === 4 || s === 1) return 1;
    if (s === 2) return 2;
    if (x.confidence === 1) return 2;
    if (x.confidence === 2) return 4;
    if (step === 5) return 0;
    if (x.confidence === 5) return step >= 2 ? 30 : 15;
    if (x.confidence === 4) return Math.max(7, intervals[step]);
    if (x.confidence === 3) return Math.max(4, intervals[step]);
    return x.due ? intervals[step] : 7;
  }
  const delay = nextDelay();
  const due = delay ? plus(today, delay) : null;
  return {
    ...x,
    s,
    step,
    due,
    history: [
      ...x.history,
      {
        id: crypto.randomUUID(),
        s,
        review,
        date: today,
        minutes: x.minutes,
        confidence: x.confidence,
      },
    ],
  };
};
export const required = (d: number, j: number) => !j || [83, 87].includes(d);
export function progress(s: Study, d: Day) {
  const x = s.log[d.d] ?? {};
  const items = d.rest
    ? [x.rest]
    : [
        x.learn,
        x.build,
        x.reflect,
        ...d.items.filter((t) => required(d.d, t.j)).map((t) => [2, 3].includes(get(s, t.id).s)),
        ...(d.mock ? [x.scored] : []),
      ];
  const n = items.filter(Boolean).length;
  return { n, max: items.length, done: n === items.length };
}
export const total = (s: Study, d?: number) =>
  s.sessions.reduce((a, x) => a + (!d || x.d === d ? x.sec : 0), 0);
export const score = (x: Log) => x.score?.filter(Boolean).length ?? 0;
export function streak(s: Study, today = dateKey()) {
  const dates = new Set([
    ...s.sessions.map((x) => x.date),
    ...Object.values(s.checks).map((x) => x.date),
    ...Object.values(s.programs).map((x) => x.date),
    ...Object.values(s.exams).map((x) => x.date),
    ...Object.values(s.mistakes)
      .filter((x) => !x.hidden)
      .map((x) => x.date),
    ...Object.values(s.log).map((x) => x.date),
    ...Object.values(s.problems).flatMap((x) => x.history.map((h) => h.date)),
  ]);
  let d = dates.has(today) ? today : plus(today, -1),
    n = 0;
  while (dates.has(d)) {
    n++;
    d = plus(d, -1);
  }
  return n;
}
export const queue = (s: Study, until = "9999-12-31") =>
  catalog(s)
    .filter((t) => {
      const date = get(s, t.id).due;
      return date && date <= until;
    })
    .sort((a, b) => get(s, a.id).due!.localeCompare(get(s, b.id).due!));

export const lesson = (d: number) => lessons.find((x) => x.day === d);
export const catalog = (s: Study): Task[] => [
  ...tasks,
  ...Object.values(s.custom ?? {}).filter((x) => !x.hidden),
];
export const lookup = (s: Study, id: number): Task | undefined => tasks[id] ?? s.custom?.[id];
export function info(s: Study, t: Task) {
  const x = get(s, t.id);
  const easy = [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 21, 24, 25, 28, 29, 30, 36,
    37, 39, 45, 48, 49, 50, 51, 52, 54, 56, 57, 59, 60, 61, 63, 72, 73, 74, 75, 78, 79, 84, 85, 96,
    97, 98, 108, 109, 124, 125, 128, 129, 135, 152,
  ];
  return {
    difficulty: x.difficulty ?? (easy.includes(t.id) ? "Easy" : "Medium"),
    pattern: x.pattern || lesson(t.d)?.title || "Practice",
    platform: s.custom?.[t.id]?.platform || "LeetCode",
  };
}
export const scheduled = (s: Study, d: number) => s.schedule?.[d] ?? plus(s.start, d - 1);
export function remaining(f: NonNullable<Study["focus"]>, now = Date.now()) {
  return f.until ? Math.max(0, Math.ceil((f.until - now) / 1000)) : f.left;
}
export function settle(s: Study, now = Date.now()): Study {
  let next = s;
  const f = s.focus;
  if (f?.until && f.until <= now) {
    const sessions =
      f.mode === "work" && !s.sessions.some((x) => x.id === f.id)
        ? [
            ...s.sessions,
            { id: f.id, sec: f.length, d: f.d, date: dateKey(new Date(f.until)), memo: "Pomodoro" },
          ]
        : s.sessions;
    const b = f.breakMinutes * 60;
    next = {
      ...next,
      sessions,
      focus:
        f.mode === "work" && now < f.until + b * 1000
          ? { ...f, mode: "break", until: f.until + b * 1000, length: b, left: b }
          : null,
    };
  }
  for (const a of Object.values(s.exams ?? {}))
    if (!a.finished && a.deadline <= now)
      next = { ...next, exams: { ...next.exams, [a.id]: { ...a, finished: a.deadline } } };
  return next;
}
