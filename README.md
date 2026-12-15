# Board Game Collection

A shared board-game shelf and play-history web application built with the Next.js App Router, TypeScript, Tailwind CSS, Prisma 7, and PostgreSQL.

## What the project does

Board Game Collection helps a group keep track of their shared board games and game-night results:

- **Browse and filter the shelf (`/`)**: Displays collection summaries (games count and play sessions logged) and filters games live by player count (`1–6`) and complexity (`Light`, `Medium`, `Heavy`).
- **Add games (`/games/new`)**: Provides a validated form to add a new game (title, description, min/max players, play time, complexity, optional cover image URL) with automatic unique slug generation.
- **View, edit, delete, and log plays (`/games/[slug]`)**: Displays a game's specifications and play history, supports inline editing (`PUT`) and safe deletion (`DELETE`, blocked when play sessions exist), and lets players record new play sessions (`POST`) with per-player scores, winner, and notes.
- **Review the global play log (`/sessions`)**: Lists all recorded play sessions across the collection, newest first.

## Project milestones

### Milestone 1 (`milestone-1`): App Router structure, Server vs. Client Components, and UX states

- **Goal & concept**: Build the multi-page Next.js App Router foundation with nested layouts, dynamic routes, Server/Client Component boundaries, metadata, and resilient loading/error/404 UI using static in-memory sample data.
- **Implemented in this project**:
  - **Layouts & navigation**: `app/layout.tsx` provides the shared header and page-title template; `components/nav-link.tsx` uses `usePathname()` to set `aria-current`; `app/games/layout.tsx` wraps `/games/new` and `/games/[slug]`.
  - **Pages & dynamic routes**: `/` (`app/page.tsx`) and `/sessions` (`app/sessions/page.tsx`) render as Server Components; `/games/[slug]` (`app/games/[slug]/page.tsx`) awaits `params`, generates dynamic metadata (`generateMetadata`), prerenders known slugs (`generateStaticParams`), and calls `notFound()` for unknown slugs.
  - **Client interactivity & error/loading boundaries**: `components/game-shelf.tsx` handles client-side player-count and complexity filtering; `app/games/[slug]/loading.tsx`, `app/games/[slug]/error.tsx` (with `reset()`), and `app/not-found.tsx` handle loading and error states.

### Milestone 2 (`milestone-2`): API Route Handlers, server validation, and JSON persistence

- **Goal & concept**: Connect the front end to real HTTP Route Handlers, enforce a `server-only` data boundary, validate untrusted JSON inputs before writing, handle loading/error states in Client Components, and persist data across restarts in `data/games.json` with cache revalidation (`revalidatePath`).
- **Implemented in this project**:
  - **Server-only boundary & HTTP helpers**: `lib/games.ts` imported `"server-only"` to read/write `data/games.json`; `lib/http.ts` added `readJson` (`400` on malformed JSON), `jsonError`, and `serverError` (`500`).
  - **Read/write API**: `app/api/games/route.ts` added `GET /api/games` (with optional `?complexity=` validation) and `POST /api/games` (`400` malformed JSON, `422` per-field errors, `201` with `Location` header, and `revalidatePath`).
  - **Connected UI**: `components/game-shelf.tsx` switched to fetching `/api/games` with loading, error, and retry states; `app/games/new/page.tsx` submitted to `POST /api/games`, displayed per-field validation errors, and linked to the created `/games/[slug]`.

### Milestone 3 (`milestone-3`): PostgreSQL, Prisma 7, full CRUD, and concurrency safety

- **Goal & concept**: Replace the local JSON store with a relational PostgreSQL database through Prisma 7—modeling foreign-key delete rules deliberately, preventing lost updates with atomic increments and transactions, mapping Prisma errors (`P2025`, `P2003`, `P2002`) to HTTP status codes, completing full CRUD + session logging across API and UI, and verifying a reproducible fresh-clone setup.
- **Implemented in this project**:
  - **Database & seed setup**: `compose.yaml` (PostgreSQL 17 on port `5433`), `.env.example` (`.env` gitignored), `prisma7.config.ts`, pinned Prisma `7.10.1` packages, `postinstall`/`db:migrate`/`reset-data` scripts, and `prisma/seed.ts` seeding from `data/seed/games.json` and `data/seed/sessions.json`.
  - **Relational schema & migrations (`prisma/schema.prisma`)**: `BoardGame` (`slug @unique`, `Complexity` enum, `playCount`) → `PlaySession` (`onDelete: Restrict` to protect play history) → `Score` (`onDelete: Cascade`, `@@unique([playSessionId, playerName])`), applied via committed migrations in `prisma/migrations/`.
  - **Data layer & concurrency (`lib/prisma.ts`, `lib/games.ts`)**: `lib/prisma.ts` exports a `server-only` `PrismaClient` singleton (`@prisma/adapter-pg` + `globalThis`). `createPlaySession` wraps session creation and `playCount: { increment: 1 }` in `prisma.$transaction` so concurrent requests never lose counts. `P2025` and `P2003` map to `undefined` or typed failure results in `lib/games.ts`, and `P2002` maps to `409 Conflict` in Route Handlers.
  - **Full CRUD & UI refresh**: `lib/validation.ts` validates games and play sessions; `app/api/games/[slug]/route.ts` (`GET`, `PUT`, `DELETE`) and `app/api/games/[slug]/sessions/route.ts` (`POST`) enforce `200`/`201`/`204`/`400`/`404`/`409`/`422`; `components/game-actions.tsx` and `components/play-session-form.tsx` provide edit, delete, and session-logging flows with loading/error states and `router.refresh()` / `revalidatePath` for fresh data.

## Architecture

```text
board-game-collection/
├── app/
│   ├── api/
│   │   └── games/
│   │       ├── [slug]/
│   │       │   ├── sessions/
│   │       │   │   └── route.ts  POST /api/games/[slug]/sessions
│   │       │   └── route.ts      GET, PUT, and DELETE /api/games/[slug]
│   │       └── route.ts          GET and POST /api/games
│   ├── games/
│   │   ├── [slug]/
│   │   │   ├── error.tsx         Game-detail error boundary
│   │   │   ├── loading.tsx       Game-detail loading UI
│   │   │   └── page.tsx          Game details, edit/delete actions, and play history
│   │   ├── new/
│   │   │   └── page.tsx          Add-game form UI
│   │   └── layout.tsx            Layout shared by /games routes
│   ├── sessions/
│   │   └── page.tsx              Global play log
│   ├── globals.css               Global styles
│   ├── layout.tsx                Root layout and site navigation
│   ├── not-found.tsx             Shared 404 page
│   └── page.tsx                  Game shelf
├── components/
│   ├── game-actions.tsx          Edit and delete controls on /games/[slug]
│   ├── game-shelf.tsx            Player-count and complexity filters
│   ├── nav-link.tsx              Navigation link with active-page state
│   └── play-session-form.tsx     Record play-session form
├── data/
│   └── seed/
│       ├── games.json            Seed board games
│       └── sessions.json         Seed play sessions and scores
├── lib/
│   ├── games.ts                  Server-only Prisma queries and transactions
│   ├── http.ts                   Shared API error and JSON body helpers
│   ├── prisma.ts                 Server-only PrismaClient singleton
│   └── validation.ts             Request validation for games and sessions
├── prisma/
│   ├── migrations/               Committed SQL migrations
│   ├── schema.prisma             BoardGame, PlaySession, and Score models
│   └── seed.ts                   Database seed script (npm run reset-data)
├── public/                       Static assets
├── generated/                    Generated Prisma Client (npm postinstall; not committed)
├── .next/                        Generated by Next.js; not committed
├── node_modules/                 Installed by npm ci; not committed
├── .env                          Local DATABASE_URL copied from .env.example; not committed
├── .env.example                  Example environment variables
├── .gitignore
├── AGENTS.md
├── compose.yaml                  PostgreSQL 17 service on port 5433
├── eslint.config.mjs
├── next-env.d.ts                 Generated by Next.js
├── next.config.ts
├── package-lock.json
├── package.json
├── prisma7.config.ts             Prisma 7 schema, migrations, and seed configuration
├── README.md
└── tsconfig.json
```

The root layout provides the site-wide navigation and page-title template. `NavLink` uses the current pathname to set `aria-current`. `lib/prisma.ts` exports a single `server-only` `PrismaClient` instance using `@prisma/adapter-pg`. `lib/games.ts` is `server-only` and uses Prisma for all game and session operations, including an atomic `playCount` `increment` inside a transaction when a session is recorded.

## Routes

| URL | Page |
|---|---|
| `/` | Game shelf loaded from `GET /api/games`, with game-count and play-count summaries and filters |
| `/games/new` | Validated add-game form; submits to `POST /api/games` and links to the created game |
| `/games/[slug]` | A game's details, edit/delete actions (`PUT`/`DELETE`), session logger (`POST`), and play-session history |
| `/sessions` | All play sessions from PostgreSQL, newest first |

## API routes

| Method and URL | Request | Success | Errors |
|---|---|---|---|
| `GET /api/games` | Optional `?complexity=Light`, `Medium`, or `Heavy` | `200`, JSON array of games | `400` invalid complexity; `500` server error |
| `POST /api/games` | JSON object with `title`, `description`, `minPlayers`, `maxPlayers`, `playTimeMinutes`, `complexity`, and optional `coverImageUrl` | `201`, `{ "game": ... }`, with `Location` header | `400` malformed JSON; `422` field errors; `409` duplicate slug (`P2002`); `500` server error |
| `GET /api/games/[slug]` | — | `200`, `{ "game": ... }` | `404` game not found; `500` server error |
| `PUT /api/games/[slug]` | Same JSON body as `POST /api/games` | `200`, `{ "game": ... }` | `400` malformed JSON; `404` not found (`P2025`); `422` field errors; `409` duplicate slug; `500` server error |
| `DELETE /api/games/[slug]` | — | `204` No Content | `404` not found (`P2025`); `409` game has play sessions (`P2003` / `Restrict`); `500` server error |
| `POST /api/games/[slug]/sessions` | JSON object with `playedAt`, `playerCount`, `winnerName`, `scores`, and optional `notes` | `201`, `{ "session": ... }`, with `Location` header | `400` malformed JSON; `404` game not found; `422` field errors; `409` duplicate score (`P2002`); `500` server error |

Example requests (once the server is running):

```bash
curl -i http://localhost:3000/api/games
curl -i -X POST http://localhost:3000/api/games \
  -H "Content-Type: application/json" \
  -d '{"title":"Cedar Grove","description":"Build a woodland sanctuary for curious creatures.","minPlayers":2,"maxPlayers":4,"playTimeMinutes":45,"complexity":"Medium","coverImageUrl":null}'
```

## Requirements

- Docker (with `docker compose`)
- Node.js 20.9 or newer
- npm
- Git

Dependencies are pinned by `package-lock.json`. Use `npm ci` to install the locked versions.

## Fresh clone and run

Replace `<owner>` with the GitHub account (or use your repository URL), then change into the cloned folder.

```bash
git clone https://github.com/<owner>/board-game-collection.git
cd board-game-collection
docker compose up -d
cp .env.example .env
npm ci
npx prisma migrate deploy
npm run reset-data
npm run build
npm start
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp .env.example .env`.

`npm ci` automatically runs the `postinstall` script (`prisma generate`) to generate the Prisma Client into `generated/prisma`. `npx prisma migrate deploy` applies the committed migrations to PostgreSQL on `localhost:5433`, and `npm run reset-data` runs the Prisma seed (`data/seed/games.json` and `data/seed/sessions.json`).

Open [http://localhost:3000](http://localhost:3000).

## Development and checks

```bash
npm run lint
npm run dev
npm run db:migrate
npm run reset-data
```
