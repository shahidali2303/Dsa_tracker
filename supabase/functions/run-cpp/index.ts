import { execute } from "./runner.ts";
const env = (name: string) => Deno.env.get(name) ?? "";
Deno.serve(async (req: Request) => {
  const origin = env("APP_ORIGIN");
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization,apikey,x-client-info,content-type",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Cache-Control": "no-store",
  };
  const reply = (body: object, status = 200) =>
    new Response(JSON.stringify(body), { headers, status });
  if (!origin || req.headers.get("origin") !== origin)
    return reply({ error: "Check APP_ORIGIN on the Edge Function." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { headers, status: 204 });
  if (req.method !== "POST") return reply({ error: "POST only" }, 405);
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return reply({ error: "Please sign in again." }, 401);
  const base = env("SUPABASE_URL"),
    authHeaders = {
      Authorization: auth,
      apikey: env("PROJECT_PUBLISHABLE_KEY") || env("SUPABASE_ANON_KEY"),
      "Content-Type": "application/json",
    };
  try {
    const user = await fetch(base + "/auth/v1/user", {
      headers: authHeaders,
      signal: AbortSignal.timeout(6000),
    });
    if (!user.ok || !(await user.json()).id)
      return reply({ error: "Session expired. Please sign in again." }, 401);
    const url = env("JUDGE0_URL").replace(/\/+$/, "");
    const language = Number(env("JUDGE0_CPP_ID"));
    if (!url.startsWith("https://") || !Number.isInteger(language) || language < 1)
      return reply({ error: "Configure Judge0 and its C++ language ID." }, 503);
    if (Number(req.headers.get("content-length")) > 300000)
      return reply({ error: "Submission too large." }, 413);
    const payload = await req.text();
    if (payload.length > 250000) return reply({ error: "Submission too large." }, 413);
    const { code, inputs } = JSON.parse(payload);
    if (
      typeof code !== "string" ||
      code.length < 1 ||
      code.length > 48000 ||
      !Array.isArray(inputs) ||
      inputs.length < 1 ||
      inputs.length > 4 ||
      inputs.some((i) => typeof i !== "string" || i.length > 8000)
    )
      return reply({ error: "Invalid program or inputs." }, 400);
    const quota = await fetch(base + "/rest/v1/rpc/dsa90_consume_run", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ units: inputs.length }),
    });
    if (!quota.ok) return reply({ error: "Check the studio database migration." }, 503);
    if ((await quota.json()) !== true)
      return reply({ error: "Hourly limit reached. Try again next hour." }, 429);
    const opts = { url, language, key: env("JUDGE0_KEY"), host: env("JUDGE0_RAPID_HOST") };
    return reply({ results: await Promise.all(inputs.map((i) => execute(opts, code, i))) });
  } catch (e) {
    return reply(
      {
        error:
          e instanceof Error && e.message.startsWith("Runner HTTP")
            ? e.message
            : "Runner unavailable. Check the function configuration or retry.",
      },
      502,
    );
  }
});
