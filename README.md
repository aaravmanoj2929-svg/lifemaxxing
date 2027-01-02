# LifeMaxxing

LifeMaxxing helps people turn personal goals into manageable daily actions across life areas. It combines a personalized plan, practical tools, reflection and progress tracking. The Expo app is the mobile experience and also supports web export. The repository includes a separate TanStack Start web app.

## Objectives

1. Help people choose meaningful areas and goals based on their interests, experience and available time.
2. Make the next action clear through a realistic daily plan and small steps.
3. Track actual activity and celebrate progress through XP, levels, badges and reviews.
4. Support rest, flexibility and fresh starts without penalizing missed days.
5. Keep personal information under the user's control and make AI assistance optional.

## Product directives

- **Personalize the plan.** Respect selected areas, daily time budgets, preferences and relevant activity restrictions. Allow users to adjust or pause their plan.
- **Keep actions practical.** Prefer clear next steps and achievable sessions. Daily Three selections should fit the available time and avoid duplicates. Side quests are optional.
- **Measure real progress.** Derive XP, milestones and badges from recorded actions. Avoid fabricated history, rankings or penalties. Example profiles must remain clearly identified.
- **Support recovery and safety.** Treat rest as progress. Keep health and wellbeing guidance educational and direct serious concerns to qualified help. Financial tools provide general education.
- **Keep tools usable.** Show completed tools in the catalog and connect relevant life areas to their tools. Keep timers and records consistent with user actions.
- **Protect privacy.** Keep local plans and progress available without requiring sign-in. Request consent for AI features and avoid exposing credentials or private data.

## User experience

- **Onboarding** collects preferences and areas of focus to build an initial plan.
- **Today** presents recommended actions, completion controls, timers and progress.
- **Explore** helps users browse and save activities and adjust recommendations.
- **Goals and chapters** break outcomes into steps and track completion.
- **Progress and review** summarize recorded activity and support weekly reflection.
- **Profile and appearance** let users manage preferences and presentation.

## Tools

| Tool | Purpose |
| --- | --- |
| Run tracker | Track outdoor runs and walks with GPS, distance and pace. |
| Study room | Plan exams, track topic confidence and run focus timers. |
| Wind-down | Use an evening checklist, timer and manual sleep log. |
| Money planner | Record spending in cents and track a savings goal. |
| Reset | Take a short breathing break and record a private reflection. |
| Project desk | Work on a goal using a next action, checklist and timer. |

## AI and accounts

Optional AI features include goal-to-chapter, Unstick, Brain Dump, Teach Back, Practice Room and Photo to Plan. The client validates inputs and responses. Live requests depend on server configuration and authentication, and use daily limits. Review suggestions before applying them.

The Expo app supports optional Supabase sign-in, including email and Google flows. Local plans and progress live on the device regardless of sign-in. Account sessions and app state are separate. Keep server credentials in managed secrets and never include them in client code.

## Repository map

| Path | Responsibility |
| --- | --- |
| `expo/app/` | Expo Router screens and navigation |
| `expo/components/` | Native and web UI components |
| `expo/lib/` | Planning, state, tools, rewards and AI logic |
| `expo/integrations/` | Authentication and service integrations |
| `src/` | TanStack Start web app, routes and shared web logic |
| `supabase/functions/` | Server-side edge functions |
| `supabase/migrations/`, `drizzle/` | Managed database files |
| `AGENTS.md` | Repository maintenance instructions |

## Local development

Install Node.js and Bun. The web app also supports npm for development.

```sh
git clone https://github.com/aaravmanoj2929-svg/lifemaxxing.git
cd lifemaxxing
bun install --frozen-lockfile
bun run dev
```

For the Expo app, open a second terminal from the repository root.

```sh
cd expo
bun install --frozen-lockfile
bun run dev
```

Use a Bun version that supports the lockfile format in `expo/bun.lock`. If installation reports an unknown lockfile version, update Bun before retrying.

Use the Expo development commands for Android or iOS when the required platform tooling is installed. Native modules may require a development build.

## Configuration

The root `.env.example` lists Supabase URL, project ID and publishable key variables. Configure the corresponding environment values for your deployment. Public Vite variables use the `VITE_` prefix. Expo has its own Supabase integration and environment configuration.

Keep service-role keys and `LOVABLE_API_KEY` on the server in managed secrets. AI availability depends on server settings. Follow `AGENTS.md` for Lovable-managed files, database changes and secrets.

## Verification

Run the web checks from the repository root.

```sh
bun run lint
bun run test
bunx tsc --noEmit
bun run build
```

Run the Expo checks from `expo/`.

```sh
bun run lint
bun run typecheck
bun test lib
bun run build
```

The Expo build command exports web assets. Test native GPS, sign-in and other platform-specific behavior on supported devices or simulators before release.

## Maintenance

Preserve published Git history. Follow `AGENTS.md` for generated files and managed database changes. Keep changes focused, add tests for behavior changes and run the relevant checks before merging.
