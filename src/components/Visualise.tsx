import { useEffect, useState } from "react";
import { Play, Pause, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { algorithms, trace } from "../lib/visual";
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { cn } from "../lib/utils";
const initial = [8, 3, 5, 1, 7, 9, 2, 6];
export function Visualise() {
  const [kind, set] = useState(0),
    [raw, type] = useState(initial.join(", ")),
    [param, change] = useState("7"),
    [frames, load] = useState(() => trace(0, initial, 7)),
    [step, jump] = useState(0),
    [running, play] = useState(false),
    [ms, speed] = useState(850),
    [error, fail] = useState("");
  const algorithm = algorithms[kind],
    f = frames[step],
    last = frames.length - 1;
  function move(i: number) {
    play(false);
    jump(i);
  }
  function apply(k: number, input: string, value: string) {
    play(false);
    try {
      if (!input.trim()) throw Error("Add an array first.");
      const result = trace(
        k,
        input
          .trim()
          .split(/[\s,]+/)
          .map(Number),
        Number(value),
      );
      fail("");
      load(result);
      jump(0);
      set(k);
      type(input);
      change(value);
    } catch (e) {
      fail((e as Error).message);
    }
  }
  useEffect(() => {
    if (!running) return;
    if (step >= last) {
      play(false);
      return;
    }
    const t = setTimeout(() => jump(step + 1), ms);
    return () => clearTimeout(t);
  }, [running, step, ms, last]);
  return (
    <div className="grid gap-5 lg:grid-cols-[255px_1fr]">
      <Card className="grid gap-1 self-start">
        {algorithms.map((x, i) => (
          <Button
            className="justify-start"
            key={i}
            variant={kind === i ? "secondary" : "ghost"}
            onClick={() => apply(i, raw, String(x.value))}
          >
            {x.name}
          </Button>
        ))}
      </Card>
      <Card className="space-y-5">
        <div className="between flex-wrap">
          <h2>{algorithm.name}</h2>
          <span className="badge">{algorithm.cost}</span>
        </div>
        <p>{algorithm.hint}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            apply(kind, raw, param);
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <label className="min-w-40 flex-1">
            Input array
            <Input required maxLength={120} value={raw} onChange={(e) => type(e.target.value)} />
          </label>
          {algorithm.param && (
            <label className="w-32">
              {algorithm.param}
              <Input
                type="number"
                required
                value={param}
                onChange={(e) => change(e.target.value)}
              />
            </label>
          )}
          <Button type="submit" variant="outline">
            Apply input
          </Button>
        </form>
        {error && <div className="error">{error}</div>}
        <div className="overflow-auto rounded-xl bg-muted p-4">
          <div className="flex h-56 items-end gap-2" style={{ minWidth: f.a.length * 31 }}>
            {f.a.map((v, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <b>{v}</b>
                <div
                  style={{ height: Math.round((158 * v) / Math.max(...f.a)) + "px" }}
                  className={cn(
                    "w-full max-w-16 rounded-t-md transition-all motion-reduce:transition-none",
                    f.hot.includes(i)
                      ? "bg-amber-500"
                      : i >= f.range[0] && i <= f.range[1]
                        ? "bg-emerald-500"
                        : "bg-slate-400/60",
                  )}
                />
                <small>{i}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="notice space-y-2" aria-live="polite">
          <b>
            Step {step + 1} / {last + 1}
          </b>
          <div>{f.text}</div>
          {f.state && <pre className="overflow-auto">{f.state}</pre>}
        </div>
        <input
          aria-label="Step"
          className="w-full accent-emerald-600"
          type="range"
          min={0}
          max={last}
          value={step}
          onChange={(e) => move(+e.target.value)}
        />
        <div className="between flex-wrap">
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" aria-label="Restart" onClick={() => move(0)}>
              <RotateCcw />
            </Button>
            <Button
              disabled={!step}
              size="icon"
              variant="outline"
              aria-label="Previous"
              onClick={() => move(step - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              onClick={() => {
                if (step === last) jump(0);
                play(!running);
              }}
            >
              {running ? <Pause /> : <Play />}
              {running ? "Pause" : "Play"}
            </Button>
            <Button
              disabled={step === last}
              size="icon"
              variant="outline"
              aria-label="Next"
              onClick={() => move(step + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
          <select aria-label="Playback speed" value={ms} onChange={(e) => speed(+e.target.value)}>
            <option value={1700}>0.5×</option>
            <option value={850}>1×</option>
            <option value={425}>2×</option>
          </select>
        </div>
        <small>
          Amber marks the current values. Green shows the active range. Indices start at zero.
        </small>
      </Card>
    </div>
  );
}
