import assert from "node:assert/strict";
const origin = "https://learn.example",
  env = {
    APP_ORIGIN: origin,
    SUPABASE_URL: "https://supabase.invalid",
    SUPABASE_ANON_KEY: "public",
    JUDGE0_URL: "https://runner.invalid",
    JUDGE0_CPP_ID: "54",
  };
let handler,
  authenticated = true,
  quota = true,
  calls = 0;
globalThis.Deno = {
  env: { get: (k) => env[k] },
  serve: (f) => {
    handler = f;
  },
};
globalThis.fetch = async (path, opts) => {
  if (path.endsWith("/auth/v1/user"))
    return Response.json(authenticated ? { id: "user" } : {}, {
      status: authenticated ? 200 : 401,
    });
  if (path.endsWith("/rpc/dsa90_consume_run")) return Response.json(quota);
  calls++;
  assert.ok(!opts.headers.Authorization);
  return Response.json(
    opts.method === "POST"
      ? { token: "ok" }
      : { status: { id: 3, description: "Accepted" }, stdout: btoa("42\n") },
  );
};
await import("../supabase/functions/run-cpp/index.ts");
function invoke(body = {}, headers = {}) {
  return handler(
    new Request("https://edge.invalid/", {
      method: "POST",
      headers: { origin, Authorization: "Bearer session", ...headers },
      body: JSON.stringify(body),
    }),
  );
}
const valid = { code: "int main(){}", inputs: ["", "2"] };
assert.equal((await invoke(valid, { origin: "https://wrong.invalid" })).status, 403);
assert.equal((await invoke(valid, { Authorization: "" })).status, 401);
authenticated = false;
assert.equal((await invoke(valid)).status, 401);
authenticated = true;
assert.equal((await invoke({ ...valid, inputs: Array(5).fill("") })).status, 400);
quota = false;
assert.equal((await invoke(valid)).status, 429);
assert.equal(calls, 0);
quota = true;
const result = await invoke(valid);
assert.equal(result.status, 200);
assert.deepEqual(
  (await result.json()).results.map((r) => r.output),
  ["42\n", "42\n"],
);
assert.equal(calls, 4);
console.log("Edge handler checks passed with mock Auth, quota and runner requests.");
