-- Applied 2026-06-12 via Supabase MCP (migration: add_card_reviews_and_streak_freezes)

-- Spaced repetition: per-student per-card review schedule (SM-2 lite)
create table if not exists public.card_reviews (
  id text primary key,
  student_id uuid not null,
  deck_id text not null,
  card_index integer not null,
  ease double precision not null default 2.5,
  reps integer not null default 0,
  interval_days double precision not null default 0,
  due_date text not null,
  last_reviewed timestamptz not null default now(),
  unique (student_id, deck_id, card_index)
);

alter table public.card_reviews enable row level security;

create policy "read_own_or_staff_card_reviews" on public.card_reviews
  for select to authenticated
  using (auth.uid() = student_id or get_my_role() in ('teacher','admin'));

create policy "students_insert_own_card_reviews" on public.card_reviews
  for insert to authenticated with check (auth.uid() = student_id);

create policy "students_update_own_card_reviews" on public.card_reviews
  for update to authenticated
  using (auth.uid() = student_id) with check (auth.uid() = student_id);

-- Streak freezes: earned every 7-day milestone, auto-consumed on a missed day
alter table public.gamification add column if not exists "streakFreezes" integer not null default 0;
