# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS

## AI rate limiting

The Supabase `ai` edge function requires a shared Upstash Redis REST endpoint
for the per-user daily quota. Configure these server-side secrets in the
managed deployment environment before enabling live AI

- `AI_QUOTA_REDIS_URL` — the HTTPS REST endpoint for the Redis database
- `AI_QUOTA_REDIS_TOKEN` — a token with permission to run EVAL, GET, INCR and EXPIRE
- `LOVABLE_API_KEY` — the managed Lovable gateway credential

The function returns an unavailable response when the shared limiter is
unconfigured or unreachable. Keep all three values out of client builds and Git.
The counter uses a hashed user identifier and expires after two days.
