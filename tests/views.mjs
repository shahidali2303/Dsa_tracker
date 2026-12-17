import assert from "node:assert/strict";
import { build } from "vite";
import { mkdtemp, rm, readdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fileURLToPath } from "node:url";
const folder = await mkdtemp(join(process.cwd(), ".render-check-"));
try {
  await build({
    mode: "test",
    logLevel: "error",
    build: {
      ssr: fileURLToPath(new URL("../src/Workspace.tsx", import.meta.url)),
      copyPublicDir: false,
      outDir: folder,
      minify: false,
    },
  });
  const file = (await readdir(folder)).find((f) => f.endsWith(".js") || f.endsWith(".mjs"));
  const views = await import(pathToFileURL(join(folder, file)).href);
  const state = {
    v: 1,
    custom: {},
    checks: {},
    focus: null,
    exams: {},
    programs: {},
    mistakes: {},
    schedule: {},
    name: "Nitin",
    start: "2026-12-16",
    goal: 240,
    day: 1,
    log: {},
    sessions: [],
    problems: {},
    timer: null,
  };
  const render = (name) =>
    renderToStaticMarkup(createElement(views[name], { s: state, today: state.start }));
  for (let day = 1; day <= 90; day++) {
    state.day = day;
    const html = render("Dashboard");
    assert.ok(html.includes("Study notes"));
    assert.ok(html.includes("Start session"));
    assert.equal((html.match(/leetcode.com[/]problems[/]/g) || []).length, day % 7 === 0 ? 0 : 2);
  }
  assert.equal((render("Bank").match(/leetcode.com[/]problems[/]/g) || []).length, 156);
  assert.ok(render("Roadmap").includes("Week"));
  assert.ok(render("Stats").includes("Interview results"));
  assert.ok(render("Reviews").includes("All caught up"));
  for (const page of ["Planner", "Learn", "Mistakes", "Lab", "Assessments", "Visualise"])
    assert.ok(render(page).length > 200, page);
  state.exams.sample = {
    id: "sample",
    set: 0,
    date: state.start,
    started: Date.now(),
    deadline: Date.now() + 900000,
    answers: { 0: "int main(){}" },
    results: {},
  };
  assert.ok(render("Assessments").includes("Check cases"));
  state.exams.sample.finished = Date.now();
  assert.ok(render("Assessments").includes("int main()"));
  console.log("Rendered 90 dashboard states, all ten other views and both assessment states.");
} finally {
  await rm(folder, { recursive: true, force: true });
}
