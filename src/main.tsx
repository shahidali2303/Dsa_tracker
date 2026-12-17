import { lazy, Suspense, useState, useEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import type { Session } from "@supabase/supabase-js";
import { Eye, EyeOff, LockKeyhole, Mail, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { db } from "./lib/client";
import { Brand } from "./components/Brand";
import "./index.css";

function Theme() {
  const [dark, set] = useState(document.documentElement.classList.contains("dark"));
  return (
    <Button
      variant="ghost"
      size="icon"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => {
        document.documentElement.classList.toggle("dark", !dark);
        set(!dark);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}
const Workspace = lazy(async () => ({ default: (await import("./Workspace")).Workspace }));
type Mode = "login" | "signup" | "forgot" | "recover";
const redirect = location.origin + "/";
const params = new URLSearchParams(location.hash.slice(1));
const returning = params.get("type") === "recovery";
const linkError = params.has("error") || new URLSearchParams(location.search).has("error");
if (linkError) window.history.replaceState(null, "", "/");
function Auth({ recover, onDone }: { recover: boolean; onDone: () => void }) {
  const [mode, set] = useState<Mode>(recover ? "recover" : "login");
  const [email, setEmail] = useState(""),
    [pw, setPw] = useState(""),
    [name, setName] = useState(""),
    [visible, show] = useState(false);
  const [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [error, fail] = useState(
      linkError ? "This link is invalid or expired. Request a new one." : "",
    );
  const titles = {
    signup: "Create your account",
    login: "Welcome back",
    forgot: "Reset your password",
    recover: "Choose a new password",
  };
  const action = {
    signup: "Create account",
    login: "Sign in",
    forgot: "Send reset link",
    recover: "Save new password",
  };
  function go(m: Mode) {
    set(m);
    setPw("");
    show(false);
    say("");
    fail("");
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!db || busy) return;
    wait(true);
    fail("");
    say("");
    try {
      const address = email.trim();
      if (mode === "signup") {
        const { data, error } = await db.auth.signUp({
          email: address,
          password: pw,
          options: { emailRedirectTo: redirect, data: { display_name: name.trim() } },
        });
        if (error) throw error;
        if (!data.session) {
          go("login");
          say(
            "Check your email for a confirmation link. If already registered, sign in or reset your password.",
          );
        }
      } else if (mode === "login") {
        const { error } = await db.auth.signInWithPassword({ email: address, password: pw });
        if (error) throw error;
      } else if (mode === "forgot") {
        const { error } = await db.auth.resetPasswordForEmail(address, { redirectTo: redirect });
        if (error) throw error;
        go("login");
        say("If this email is registered, check your inbox for a reset link.");
      } else {
        const { error } = await db.auth.updateUser({ password: pw });
        if (error) throw error;
        onDone();
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not reach Supabase. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <main className="mx-auto grid min-h-dvh max-w-[1550px] p-4 sm:p-7 lg:grid-cols-[1.08fr_1fr]">
      <section className="auth-art relative hidden overflow-hidden rounded-[2rem] bg-[#092e27] p-14 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="relative z-10">
          <span className="text-sm font-semibold tracking-[.18em] text-emerald-200">
            C++ INTERVIEW PREP
          </span>
          <h1 className="mt-6 max-w-lg text-5xl leading-[1.08] font-semibold tracking-tight xl:text-6xl">
            90 days of DSA.
            <br />
            <span className="text-[#82edc0]">One day at a time.</span>
          </h1>
        </div>
        <img className="mx-auto min-h-0 w-4/5 max-w-[440px]" alt="" src="/blocks.svg" />
        <div className="flex flex-wrap gap-x-10 gap-y-2">
          {[
            [90, "days"],
            [156, "practice slots"],
            [11, "mock interviews"],
          ].map(([n, a]) => (
            <div key={a}>
              <strong className="block text-3xl tracking-tight">{n}</strong>
              <span className="text-sm text-emerald-100">{a}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="flex flex-col px-2 py-4 sm:px-9">
        <div className="flex items-center justify-between">
          <Brand />
          <Theme />
        </div>
        <div className="mx-auto my-auto w-full max-w-[390px] py-12">
          {!db ? (
            <>
              <h1>Connect Supabase</h1>
              <p className="mt-4">
                Set the project URL and publishable key in <code>.env.local</code> and restart Vite.
                See the included README for Supabase setup.
              </p>
            </>
          ) : (
            <form className="grid gap-5" onSubmit={submit}>
              <div>
                <h1>{titles[mode]}</h1>
                <p className="mt-2">
                  {mode === "login"
                    ? "Sign in to continue your C++ study plan."
                    : mode === "signup"
                      ? "Save your progress and pick up on any device."
                      : mode === "forgot"
                        ? "We’ll send a reset link to your account email."
                        : "Use at least 8 characters."}
                </p>
              </div>
              {mode === "signup" && (
                <label>
                  First name
                  <Input
                    autoComplete="given-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={40}
                    required
                    pattern=".*[^ ].*"
                  />
                </label>
              )}
              {mode !== "recover" && (
                <label>
                  Email address
                  <div className="relative">
                    <Mail className="inside" />
                    <Input
                      className="pl-10"
                      type="email"
                      placeholder="you@example.com"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </label>
              )}
              {mode !== "forgot" && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label htmlFor="password">Password</label>
                    {mode === "login" && (
                      <button className="link" type="button" onClick={() => go("forgot")}>
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <LockKeyhole className="inside" />
                    <Input
                      id="password"
                      required
                      minLength={mode === "login" ? 1 : 8}
                      className="px-10"
                      type={visible ? "text" : "password"}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      value={pw}
                      onChange={(e) => setPw(e.target.value)}
                      placeholder={mode === "login" ? "Your password" : "At least 8 characters"}
                    />
                    <Button
                      className="absolute top-0.5 right-1"
                      size="icon"
                      variant="ghost"
                      aria-label={visible ? "Hide password" : "Show password"}
                      onClick={() => show(!visible)}
                    >
                      {visible ? <EyeOff /> : <Eye />}
                    </Button>
                  </div>
                </div>
              )}
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              {msg && (
                <p role="status" className="notice">
                  {msg}
                </p>
              )}
              <Button disabled={busy} type="submit" className="h-12 text-base">
                {busy ? "Please wait…" : action[mode]}
              </Button>
              {mode !== "recover" && (
                <div className="text-center text-sm">
                  {mode === "login" ? "New to DSA90? " : ""}
                  <button
                    disabled={busy}
                    className="link"
                    type="button"
                    onClick={() => go(mode === "login" ? "signup" : "login")}
                  >
                    {mode === "login" ? "Create an account" : "Back to sign in"}
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [recover, setRecover] = useState(returning);
  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((event, next) => {
      if (event === "PASSWORD_RECOVERY") setRecover(true);
      if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !next)) setRecover(false);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (db && session === undefined) return <main className="center">Opening your account…</main>;
  if (session && !recover) {
    const u = session.user,
      display =
        String(u.user_metadata?.display_name || u.email?.split("@")[0] || "Student")
          .trim()
          .slice(0, 40) || "Student";
    return <Workspace key={u.id} id={u.id} name={display} email={u.email} />;
  }
  return (
    <Auth
      key={String(recover && !!session)}
      recover={recover && !!session}
      onDone={() => setRecover(false)}
    />
  );
}
createRoot(document.getElementById("root")!).render(
  <Suspense fallback={<div className="center">Opening DSA90…</div>}>
    <App />
  </Suspense>,
);
