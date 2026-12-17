# DSA90 v3.0 · C++ interview preparation

This release includes both the v2 learning and tracking features and the v3 coding tools. The project uses React, TypeScript, Vite, Tailwind, shadcn/ui, Supabase Auth, Postgres and an Edge Function. There are 13 weeks with 78 lessons, 12 rest days, 156 scheduled problem slots and a default daily target of four hours. All progress belongs to the signed-in Supabase account. No JSON import or backup is required.

## 1. Install the source

Extract the ZIP and open a terminal in the DSA90 directory containing package.json. Use Node.js 22.18+ or a newer even-numbered LTS version with npm.

~~~sh
npm ci
~~~

## 2. Choose the right database setup

Use the SQL Editor in the [Supabase dashboard](https://supabase.com/dashboard). Run each listed SQL file as a separate query, once, including the transaction boundaries.

| Your starting point | SQL files in supabase/migrations |
| --- | --- |
| Existing DSA90 Supabase installation with the original dsa90_progress table and revision column | Run only **20261216000200_studio.sql** |
| New project | Run **20261216000100_dsa90.sql** first, then **20261216000200_studio.sql** |

**Upgrading an existing app.** Wait until the earlier app shows Synced with Supabase, close older tabs and use the same project, .env.local and sign-in. Upgrade all devices together. The new read function falls back to earlier records. The first successful v3 save moves the relevant data into private child tables in one transaction. After that save, a database trigger rejects old clients that omit the v3 marker. Do not drop tables or run the first script twice. Browser-only data from the original standalone HTML file cannot be fetched by this account.

**New project.** Create a Supabase project first. After the two migrations, configure Auth and get your client settings.

1. In **Authentication**, enable the **Email** provider and allow signups. Enable email confirmation if you want users to verify their addresses. Set the password policy to at least 8 characters. The app requires 8 for new and reset passwords.
2. Under **Authentication → URL Configuration**, set the Site URL to `http://localhost:5173/` for development. Add that exact URL to the allowed redirect list. The app sends verification and reset links to the root of the current origin. Keep the default confirmation and recovery link templates using `{{ .ConfirmationURL }}`.
3. From the project's **Connect** panel or **Project Settings → API Keys**, copy the project URL and the **publishable key** beginning with `sb_publishable_`. Keep the full project URL with https and no path. Check that the Data API is enabled and exposes the public schema.

## 3. Configure the app

Copy the template. On Windows PowerShell use `Copy-Item .env.example .env.local`.

~~~sh
cp .env.example .env.local
~~~

Edit **.env.local** next to package.json, replacing the sample values with your project details.

~~~dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
~~~

Vite embeds client settings in browser code. Use only the publishable key. Never add a secret key, legacy service role key, personal access token or a database password to these settings. This implementation checks for the new publishable key format. It does not accept a legacy anon JWT.

~~~sh
npm run dev
~~~

Open [the app](http://localhost:5173/), choose **Create an account** and enter your name, email and password. Follow the confirmation email if enabled. You can sign in on other devices using the same account and hosted application. **Forgot password?** sends an email. Open the link, enter the new password and save. The sign-out button ends the session on the current browser.

Restart Vite whenever you change environment variables. Without valid project settings, the app displays setup instructions.

## 4. Check the sync status

Open a day, enter a note and change the theme. Wait for **Synced with Supabase** before closing the tab. Sign in with the same account elsewhere to see your saved plan. Your browser still maintains the sign-in session. Signed-in study data lives in the Supabase database.

The online app retries interrupted writes while the tab is open. If it says **Sync paused**, keep the page open and reconnect. You can also click **Retry**. Unsynced edits in memory can be lost if you force-close the tab. Save dialog forms with their Save button. Your notes on the dashboard save as you type.

## 5. Enable C++ execution and assessment scoring

Learning, code editing, saved programs, notes, tracking, visualisations and timers work with Supabase alone. The Run C++ and Check cases buttons also require a Judge0 CE-compatible execution service and the included run-cpp function.

1. Use a trusted, isolated Judge0 CE provider with HTTPS and asynchronous submissions enabled. Check its `/languages` endpoint for an available C++17 or newer language ID. Select a compiler with an appropriate default language standard. The API base must exclude `/submissions`. Verify that the service enforces sandboxing, denies network access for submitted programs and permits the resource options below. Check its pricing, retention and limits.
2. Add the following secrets through Supabase **Edge Functions → Secrets**, replacing the placeholders. Do not put runner credentials in .env.local or any VITE variable. APP_ORIGIN is the exact browser origin without a trailing slash.

~~~dotenv
APP_ORIGIN=http://localhost:5173
PROJECT_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
JUDGE0_URL=https://YOUR_RUNNER_HOST
JUDGE0_CPP_ID=REPLACE_WITH_NUMERIC_ID
JUDGE0_KEY=YOUR_RUNNER_TOKEN
~~~

Use JUDGE0_KEY for the X-Auth-Token header on a direct endpoint. Omit it if the service uses no key. For RapidAPI users, set JUDGE0_KEY to the RapidAPI key and add JUDGE0_RAPID_HOST with the endpoint hostname alone. PROJECT_PUBLISHABLE_KEY is the same value as the browser publishable key. The function can also fall back to the project-provided SUPABASE_ANON_KEY.

3. From the project root, use the Supabase CLI. Replace YOUR_PROJECT_REF with the project reference in the dashboard. The commands deploy only the function. The database setup in section 2 is separate.

~~~sh
npx supabase login
npx supabase functions deploy run-cpp --project-ref YOUR_PROJECT_REF
~~~

Keep the included supabase/config.toml. The function checks the bearer token with Supabase Auth before calling the quota RPC or external runner. It handles CORS for one origin. Do not remove that authentication check. Update APP_ORIGIN when you switch from localhost to a production website. For concurrent staging and production, use separate projects.

4. Open **Learn → Day 1 → Open in lab → Run C++**. The unedited example should pass with output 2. Try invalid C++ to confirm compiler feedback. Open Tests and run a question with all four cases before starting a serious timed round.

**Execution details.** Each Run or Check sends source and standard input through the Edge Function to the configured runner. No program is executed on the browser or Supabase host. Avoid credentials and private data in code and inputs. The function requests 2 CPU seconds, 5 wall seconds, 128 MiB memory and disabled networking. It accepts up to 48,000 source characters and up to four inputs of 8,000 characters each. The database allows 60 case submissions per account per clock hour, including failed attempts. A four-case check uses four units. Set provider-level spending limits before opening signups widely.

## 6. Use the tracker

| Section | How to use it |
| --- | --- |
| Dashboard | Open the selected day, start a stopwatch or Pomodoro, log time and add daily Markdown notes. A completed work block becomes one session. Its break does not count toward the goal. |
| Roadmap | Jump to any day and expand weekly objectives. |
| Learn | Search by topic, read the idea, predict the C++ output and check the worked trace, complexity and common mistake. Mark learned separately. Open the example in the lab to experiment. |
| Problems | Add custom links and assign a study day. Search patterns, platform and notes. Filter by difficulty, bookmark, week, result, due date or custom problems. Use the rightmost notebook button for details and history. |
| Review | Record retries, confidence, time and complexity. You can change or clear the next date in problem details when saving without a new attempt. |
| Mistakes | Record a failed case and correction. Search, edit, retry, resolve or reopen a mistake. |
| Calendar | Choose a date and move a day there, or preview and apply a catch-up plan. Restore original dates when needed. |
| C++ lab | Select the scratchpad, a lesson or a problem. Code, standard input and expected output autosave. Tab indents, Escape releases Tab, and Ctrl or Cmd + Enter runs. Use a complete program with main and standard streams. |
| Visualise | Change the input and press Apply input. Step, play, rewind or scrub through binary search, insertion sort, two pointers, sliding window, next greater value and nonadjacent sum. |
| Tests | Choose 15, 45 or 80 minutes. Use Check cases on each solution. A completed check earns one point per passing case. Editing a solution clears its points. The deadline continues across navigation and reloads. Review saved answers and scores in history. |
| Progress | Inspect the 26-week activity heatmap, attempt and retry rates by difficulty, topic mastery, sessions, daily journal and mock interview scores. |

**Start with four hours.** Try 60 minutes for a lesson and trace, 45 minutes implementing it from memory, 90 minutes solving problems, 30 minutes revisiting previous mistakes and 15 minutes summarising complexity and edge cases. Take breaks separately.

**Learning rules.** Results from external problem sites are logged manually. Difficulty and pattern labels are editable study estimates. The main problem can be solved solo or with a hint. The second is optional except on days 83 and 87. Custom problems are extra practice. Mock days require a score. The progress page counts unique titles separately from plan slots.

**Review timing.** Attempted or Need help schedules tomorrow. With hint schedules two days later. An unrated first solo solve schedules a seven-day retry. Successful retries move through 3, 7, 15 and 30 days and then graduate. Confidence 1 or 2 keeps bringing the task back after 2 or 4 days. Confidence 3 and 4 set minimum intervals of 4 and 7 days. Confidence 5 uses 15 and then 30 days. No emails are sent.

**Planning and analytics.** Catch-up fills available dates in curriculum order, estimating remaining time from the fraction of unfinished required tasks and the daily target. It can pack partially completed days together. It protects finished days, rest dates and review dates. It can extend the original 90-day finish. Changing the start date clears calendar overrides. A topic score uses 25% completed days, 25% correct lesson checks, 35% current solo solves and 15% successful latest retries. This is a study indicator. Time averages use recorded attempt durations. Heatmap cells count dated sessions, attempts, assessments and visible mistakes plus the latest update of each daily checklist, quiz and saved program.

**Practice boundaries.** Test prompts and cases are visible. The clock and scoring run on the client for self-practice. Output comparison ignores whitespace differences. Only checks returned before expiry count. Expiration locks saved answers without silently sending code to the runner. Results of individual console runs are temporary. Assessment scores and submitted code persist. Use one active device during a test.

## 7. Storage and sync

- Supabase Auth handles email, passwords and sessions. Account settings, timers, rescheduled dates and sessions live in dsa90_progress. Seven child tables store study days, practice records, custom tasks, lesson checks, mistakes, solutions and assessments. Two views expose attempts and sessions under the reader’s permissions. The runner quota is separate.
- The dsa90_read_v3 and dsa90_save_v3 functions read and save a consistent account revision. Row-level security limits records to their owner. The core snapshot has an 8 MiB limit and each child record a 2 MiB limit. The client sends the complete account document per sync. This design targets individual study plans.
- Edits are grouped for 200 ms. On a stale revision the client reads the new version, merges changes and retries. Idle tabs refresh on focus or roughly every 15 seconds. Concurrent edits to the same daily note, problem note or saved source preserve alternate text in **Progress → Other saved notes**. For other simultaneous edits to the same field the latest merged value can win.
- A running timer uses timestamps. If the tab is closed, the app reconciles finished blocks and expired tests on reopening. Wait for Synced before closing. The settings RESET command clears study records for this account across devices. It keeps the Auth account, theme and quota.

## 8. Verify, build and deploy

~~~sh
npm run verify
npm run preview
~~~

Verification runs 28 tests, a mocked Edge Function check, server rendering for all 90 dashboard days and the other ten views, TypeScript checking and a production build. No Supabase or runner credentials are used. In a development Supabase project, run **supabase/tests/ownership.sql** and **supabase/tests/studio.sql** separately in SQL Editor after both migrations. They create transaction-local fixtures, check account isolation, migration, revisions and quota, and roll back. Check for exceptions. Preview uses a different port, so adjust the Auth redirects and function origin if needed.

For a hosted frontend, import the source directory into an HTTPS static hosting provider such as Vercel, Netlify or Cloudflare Pages. Choose Vite, install with `npm ci`, build with `npm run build`, and publish **dist**. Use the same two Supabase environment variables at build time. Serve the application at the domain root. The app uses state-based navigation and needs no server-side route rewrites.

Change the Supabase Site URL to the production origin, for example `https://study.example.com/`. Add the exact production URL including the trailing slash to the redirect list. Keep the localhost entry if still developing. Configure custom SMTP for real users and test delivery. Rebuild after changing build variables. No deployment, credentials or live project are included.

### Live acceptance checklist

- Register an account, confirm its address, sign out and sign back in. Check the password recovery link.
- Add a note and time entry, select a problem status, wait for Synced, then reload. Verify the same data in a second browser signed in as that user.
- Register a different user in a separate profile. Their new plan should be empty. Run the ownership SQL test too.
- In two browser profiles, edit different tasks at nearly the same time. Both should appear when synced. Repeat with simultaneous edits to a single note and check Progress for the other version.
- Disconnect the network after loading the plan, edit a task, reconnect and wait for Synced with Supabase. Refresh and verify it.

- Save a custom task, code and a mistake. Reload and check all three. Start a Pomodoro, pause, resume and confirm a single time entry after completion.
- Run a lesson and an assessment case. Reload during a test to confirm that the remaining time reflects the original deadline.

### Troubleshooting

| Symptom | Check |
| --- | --- |
| Connect Supabase screen | Ensure .env.local is in the project root, the key starts with sb_publishable_ and the server was restarted. |
| No email | Check Auth logs, spam, email provider and SMTP configuration. Hosted default email delivery has restrictions. |
| Email opens the wrong page | Match scheme, hostname, port and trailing slash in Site URL and redirect list. Request a fresh link. |
| Cannot load or save | Check connectivity, project URL and key, migration, RLS, Data API and browser storage. Keep the page open while it retries. |
| Run fails | Check function deployment, matching APP_ORIGIN, Auth session, numeric language ID, runner headers and provider limits. A 429 may mean the hourly allowance ran out. |
| Port 5173 in use | Stop the old development server. If changing the port, add the new URL in Auth settings too. |

### Source map

| Location | Responsibility |
| --- | --- |
| src/main.tsx | Authentication, password recovery, protected workspace and theme |
| src/Workspace.tsx | Dashboard, timer, roadmap, problems, reviews and progress |
| src/components/Modal.tsx | Study forms, scorecard, settings and account reset |
| src/components/ui/ | Customised shadcn/ui source components using Radix primitives, Tailwind and CVA |
| src/lib/plan.json | All 13 weeks and daily exercises in their original order |
| src/lib/model.ts | Saved-plan validation, completion, review scheduling and metrics |
| src/components/Practice.tsx | Lesson library, custom problems, Markdown and mistakes |
| src/components/Planner.tsx | Calendar, Pomodoro, activity and mastery |
| src/components/Lab.tsx and Visualise.tsx | Editor, assessments and interactive step controls |
| src/lib/lessons.json | 78 complete C++ examples, predictions and explanations |
| src/lib/assess.ts, visual.ts and metrics.ts | Practice cases, traces, backlog and analytics |
| src/lib/client.ts and store.ts | Supabase Auth client and storage adapters |
| src/lib/sync.ts | Save queue, retry and revision checking |
| src/lib/merge.ts | Per-field reconciliation and note history |
| supabase/ | Migrations, SQL tests and run-cpp Edge Function |
| tests/ | Model, save queue and React render tests |

### Official documentation

- [Supabase password authentication](https://supabase.com/docs/guides/auth/passwords)
- [Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- [SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)
- [API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [shadcn/ui with Vite](https://ui.shadcn.com/docs/installation/vite)
- [Tailwind CSS with Vite](https://tailwindcss.com/docs/installation/using-vite)
- [Supabase function deployment](https://supabase.com/docs/guides/functions/deploy)
- [Supabase function secrets](https://supabase.com/docs/guides/functions/secrets)
- [Judge0 CE API](https://ce.judge0.com/)
