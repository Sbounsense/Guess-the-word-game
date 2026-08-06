-- Anti-cheat: students who leave the page during a weekly/monthly test get a
-- block row here. The teacher is notified (realtime) and must flip `blocked`
-- to false before the student can continue. Students can only INSERT their
-- own rows — they cannot unblock themselves.

create table if not exists public.test_blocks (
  id text primary key,
  test_id text not null,
  test_type text not null check (test_type in ('weekly','monthly')),
  student_id uuid not null,
  blocked boolean not null default true,
  reason text,
  time_left integer,
  left_at timestamptz not null default now(),
  unblocked_by uuid,
  unblocked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.test_blocks enable row level security;

-- Everyone signed in can read (teacher dashboards + student checking own block state)
create policy "authenticated_read_test_blocks" on public.test_blocks
  for select to authenticated using (true);

-- Students may only report violations for themselves
create policy "students_insert_own_blocks" on public.test_blocks
  for insert to authenticated with check (auth.uid() = student_id);

-- Only teachers can update (unblock); students cannot unblock themselves
create policy "teachers_update_test_blocks" on public.test_blocks
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'teacher'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'teacher'));

-- Live updates for teacher notification + student auto-resume on unblock
alter publication supabase_realtime add table public.test_blocks;
