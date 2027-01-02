# LifeMaxxing

Turn your goal into one small step you can do today.

LifeMaxxing is a mobile app for building skills and habits across study, fitness, sleep, money and more. It is built with Expo and React Native for iOS, Android and web.

## Features

- **Today:** a plan sized to your time, with one next step, task swaps and lighter days.
- **Goals and chapters:** break progress into steps on a chapter map, with optional deadlines.
- **Explore:** 15 life areas, activity guides with examples, time filters, collections and feedback on suggestions.
- **Progress:** history, badges, daily three and weekly side quests.
- **Rewards without pressure:** no rankings or purchases.
- **Personalisation:** several themes and layouts, with accessibility settings.

### Tools

| Tool | What it does |
|---|---|
| Run tracker | Records time, distance, pace and route (phone only) |
| Study room | Exam dates, topics and a focus timer |
| Wind-down | Bedtime checklist and sleep log |
| Money planner | Spending and a savings goal, entered by hand |
| Reset | Breathing timer and private reflection |
| Project desk | Next action, checklist and timer for a goal |

### AI helpers

Goal to chapter, Unstick, Brain dump, Teach it back, Practice room and Photo to plan. You review results before saving them. AI needs sign-in, an internet connection and a configured server.

## Privacy

- App data is stored on your device. Signing in does not currently sync it between devices.
- Run routes stay on the device.
- AI features send the text or photo you submit to the Lovable AI Gateway.
- Location is used for run and walk tracking. Screen-off tracking is optional.

## Getting started

You need [Bun](https://bun.sh) and an iOS or Android development environment, or a web browser.

```sh
git clone https://github.com/aaravmanoj2929-svg/lifemaxxing.git
cd lifemaxxing/expo
bun install
bun start
```

| Command | Purpose |
|---|---|
| `bun run dev` | Run on web |
| `bun run ios` | Open on iOS |
| `bun run android` | Open on Android |
| `bun run typecheck` | Check types |
| `bun run lint` | Lint |
| `bun test lib/` | Run tests |

Screen-off run tracking needs a development build, not Expo Go.

## Configuration

App variables (public, included in the build):

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Backend address |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Backend publishable key |
| `EXPO_PUBLIC_LOVABLE_API_URL` | Lovable project address |
| `EXPO_PUBLIC_AI_DEV` | Set to `0` to hide AI features |

Server secrets for `supabase/functions/ai`:

| Secret | Purpose |
|---|---|
| `LOVABLE_API_KEY` | AI gateway key, managed by Lovable |
| `AI_MODEL` | Optional text model override |
| `AI_IMAGE_MODEL` | Optional photo model override |
| `AI_ENABLED` | Set to `false` to turn AI off |
| `ALLOWED_ORIGIN` | Web address allowed to call AI |

Never put secret keys in `EXPO_PUBLIC_` variables or commit them.

## Project structure

```
expo/
  app/          Screens and navigation
  components/   Shared interface
  lib/          App logic, data and tests
supabase/       AI server function
src/            Lovable web project
```

## Known limitations

- Portrait only; native iPad layout is not enabled.
- Live AI requires a configured shared Redis quota service.
- AI feedback can be wrong. It is not medical, financial or therapeutic advice.

## Contributing

This project syncs with [Lovable](https://lovable.dev). Do not rewrite pushed Git history. See `AGENTS.md` before changing the database or generated files.

## AI rate limiting


The Supabase `ai` edge function requires a shared Upstash Redis REST endpoint
for the per-user daily quota. Configure these server-side secrets in the
managed deployment environment before enabling live AI

- `AI_QUOTA_REDIS_URL` — the HTTPS REST endpoint for the Redis database
- `AI_QUOTA_REDIS_TOKEN` — a token with permission to run EVAL, GET, INCR, DECR, EXPIRE, EXISTS, SET and DEL
- `LOVABLE_API_KEY` — the managed Lovable gateway credential

The function returns an unavailable response when the shared limiter is
unconfigured or unreachable. Keep all three values out of client builds and Git.
The counter uses a hashed user identifier and expires after two days.
Failed gateway requests release their reservation when Redis is reachable. After
setting the secrets, redeploy the `ai` function and check a signed-in request.
