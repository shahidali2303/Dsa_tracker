// Fixed C++ language and runtime limits. Never execute submissions on the web server.
type Options = { url: string; key: string; host?: string; language: number };
export type Result = {
  status: string;
  output: string;
  diagnostic: string;
  time: string;
  memory: number;
  ok: boolean;
};
function encode(value: string) {
  const a = new TextEncoder().encode(value);
  let text = "";
  for (let i = 0; i < a.length; i += 8192) text += String.fromCharCode(...a.subarray(i, i + 8192));
  return btoa(text);
}
function decode(s: string | null) {
  if (!s) return "";
  try {
    return new TextDecoder()
      .decode(Uint8Array.from(atob(s), (v) => v.charCodeAt(0)))
      .slice(0, 16000);
  } catch {
    return s.slice(0, 16000);
  }
}
export async function execute(
  opts: Options,
  source: string,
  input: string,
  request: typeof fetch = fetch,
): Promise<Result> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.host) {
    headers["X-RapidAPI-Key"] = opts.key;
    headers["X-RapidAPI-Host"] = opts.host;
  } else if (opts.key) headers["X-Auth-Token"] = opts.key;
  const call = async (path: string, body?: object) => {
    const res = await request(opts.url + "/submissions" + path, {
      headers,
      method: body ? "POST" : "GET",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw Error("Runner HTTP " + res.status);
    return await res.json();
  };
  const { token } = await call("?base64_encoded=true&wait=false", {
    language_id: opts.language,
    source_code: encode(source),
    stdin: encode(input),
    cpu_time_limit: 2,
    wall_time_limit: 5,
    memory_limit: 131072,
    max_file_size: 128,
    enable_network: false,
  });
  if (typeof token !== "string" || !token) throw Error("No submission token");
  const end = Date.now() + 23000;
  while (Date.now() < end) {
    const r = await call(
      "/" +
        encodeURIComponent(token) +
        "?base64_encoded=true&fields=stdout,stderr,compile_output,message,status,time,memory",
    );
    if (r.status?.id > 2)
      return {
        status: r.status.description,
        ok: r.status.id === 3,
        output: decode(r.stdout),
        diagnostic: [r.compile_output, r.stderr, r.message]
          .filter(Boolean)
          .map(decode)
          .join("\n")
          .slice(0, 16000),
        time: r.time || "",
        memory: r.memory || 0,
      };
    await new Promise((resolve) => setTimeout(resolve, 650));
  }
  throw Error("Execution timed out");
}
