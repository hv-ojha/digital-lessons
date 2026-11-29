# Spark

Type a topic, pick a stamp, and get an interactive lesson. Built with Next.js, Supabase, Gemini and Inngest for Indian classrooms.

## Run it

Needs Node 20.19 or newer (22 recommended).

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev                  # http://localhost:3000
```

Run the files in `supabase/migrations/` in order, in the Supabase SQL editor.

`npm start` serves a production build, so run `npm run build` first. It counts as production: lessons are queued to Inngest, and Redis is required.

## Deploy (Vercel)

1. Add every variable marked required in `.env.example`, including `SUPABASE_SECRET_KEY`.
2. Deploy.
3. Run `20261129000000_lock_down_public_writes.sql`. Doing this before step 1 stops lesson creation.
4. Check `/api/health`. It answers only `ok` or `error`; the logs name what is missing.

## How it works

1. `POST /api/lessons` checks the rate limits (per minute and per day), the monthly budget and the topic, then stores the lesson as `generating`.
2. `lib/lesson-generation-service.ts` queues it to Inngest, or writes it inline in local development.
3. `lib/ai/generator-json.ts` asks for the whole lesson in one request. `lib/ai/lesson-quality.ts` checks it: flawed answers are sent back up to twice with the reason, options are shuffled, and untrustworthy questions and visuals are dropped. The AI answers `refused` for topics that are not for children; such lessons are hidden and cannot be retried.
4. The result is saved. The home page updates live, and the lesson page opens by itself.

| Where | What |
|---|---|
| `lib/ai/unified-call.ts` | The only door to the AI: security rules, cache, cost, logging |
| `lib/ai/prompts-creative.ts` | Lesson formats and prompts |
| `types/diagram.ts` | What a diagram can say, and the names of all pictures. The AI never draws |
| `components/journey/diagram.tsx`, `components/picture.tsx` | How diagrams and pictures look |
| `lib/ai/tracing.ts` | LangSmith: every prompt, answer and reason for rejecting one |
| `lib/ai/cost-tracker.ts` | Prices, spend and the budget stop |
| `lib/api.ts` | Checks and errors shared by the API routes |
| `lib/db/` | Every database read and write |
| `lib/journey.ts` | Turns any lesson into stops, and decides what comes next. Pure, so it is easy to test |
| `components/journey/` | The train journey: landscape, stops, flashcards, matching, terminus |
| `components/stamp.tsx` | Stamp artwork |

A new lesson format needs a shape in `prompts-creative.ts`, a schema in `types/lesson-content-v2.ts`, a case in `toStops` (`lib/journey.ts`), a stamp, and examples in `postcard-form.tsx`. TypeScript points out most of what is missing.

A new picture needs one entry in `components/picture.tsx` and its name in `types/diagram.ts`; the AI can use it straight away.

## Check it

```bash
npm test
npm run lint
npm run build
```
