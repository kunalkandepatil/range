-- Range / Higher-Lower game schema
-- Run in Supabase SQL editor

-- If you previously created the table with `references auth.users(id)`,
-- drop the foreign keys first (constraint names are usually these):
alter table if exists rooms drop constraint if exists rooms_p1_id_fkey;
alter table if exists rooms drop constraint if exists rooms_p2_id_fkey;

-- MVP convenience: allow anon key access without policies.
-- (For production, enable RLS and add proper policies instead.)
alter table if exists rooms disable row level security;

create table if not exists rooms (
  id text primary key, -- 6-character code (e.g., CP4TFS)
  created_at timestamp with time zone default now(),
  p1_id uuid,
  p2_id uuid,
  p1_color text,
  p2_color text,
  p1_secret int check (p1_secret >= 1 and p1_secret <= 100),
  p2_secret int check (p2_secret >= 1 and p2_secret <= 100),
  current_turn text default 'p1', -- 'p1' or 'p2'
  last_guess int,
  last_feedback text, -- 'higher', 'lower', 'correct'
  status text default 'waiting' -- 'waiting', 'setup', 'playing', 'finished'
);

-- If the table already existed, add the columns (safe to re-run)
alter table if exists rooms add column if not exists p1_color text;
alter table if exists rooms add column if not exists p2_color text;
