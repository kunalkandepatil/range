![banner](https://raw.githubusercontent.com/kunalkandepatil/.github/refs/heads/main/assets/range-banner.jpg)

# Range (Higher / Lower)

A simple, fast, **2‑player multiplayer number guessing game** built with Next.js + Supabase.

Create a room, share a 6‑character code, pick secret numbers (1–100), and take turns guessing. The defender answers **higher / lower / correct**.

## How to play

1. **Player 1** opens the home screen and clicks **CREATE A ROOM**.
2. Share the **6‑character room code** with **Player 2**.
3. **Player 2** clicks **JOIN A ROOM** and enters the code.
4. Both players set a **secret number** from **1 to 100**.
5. Take turns:
   - Attacker makes a guess.
   - Defender responds: **higher**, **lower**, or **correct**.
6. First player to get **correct** wins.

Note: The client validates feedback against the defender’s secret (basic “cheat detected” checks), but this project is intentionally lightweight and not hardened for adversarial play.

## Tech stack

- **Next.js (App Router)** + **React**
- **Supabase** (Postgres + Realtime `postgres_changes`)
- **CSS Modules**

## Quick setup (local)

### 1) Prerequisites

- Node.js **18+** (recommended: 20+)
- A Supabase project (free tier is fine)

### 2) Install dependencies

```bash
npm install
```

### 3) Create the Supabase table

1. Create a new Supabase project.
2. Open **SQL Editor** in the Supabase dashboard.
3. Run the SQL in `supabase/schema.sql`.

This creates a `public.rooms` table and (for MVP convenience) disables RLS on it.

### 4) Enable Realtime for the `rooms` table

This app listens to `postgres_changes` events for `public.rooms`.

In Supabase:

- Go to **Database → Replication** (or **Realtime** settings depending on the UI)
- Enable replication / realtime for the `public.rooms` table

If Realtime is not enabled, players may not see each other’s updates.

### 5) Add environment variables

Create a `.env.local` file in the project root:

```bash
NEXT_PUBLIC_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
```

You can find these in Supabase under **Project Settings → API**.

### 6) Run the app

```bash
npm run dev
```

Open http://localhost:3000

## Scripts

- `npm run dev` — start dev server (Turbopack)
- `npm run build` — production build
- `npm run start` — run production server
- `npm run lint` — lint

## Project notes

- Player identity is stored in **localStorage** as a UUID (no login/auth).
- The database schema in `supabase/schema.sql` disables RLS for ease of setup.
  - If you deploy publicly, you should enable RLS and add proper policies.

## Troubleshooting

- **“Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY”**
  - Make sure `.env.local` exists and has both variables.
  - Restart the dev server after changing env vars.

- **Room updates don’t appear for the other player**
  - Ensure Realtime/replication is enabled for `public.rooms` in Supabase.

## Link

- GitHub: https://github.com/kunalkandepatil/range

