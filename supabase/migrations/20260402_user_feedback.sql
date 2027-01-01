-- ==============================================================================
-- Migration: Public User Feedback & Star Ratings
-- Allows every visitor to read and submit feedback with a 1-5 star rating.
-- ==============================================================================

create extension if not exists "uuid-ossp";

create table if not exists public.user_feedback (
  id uuid default uuid_generate_v4() primary key,
  name text not null check (length(trim(name)) between 2 and 80),
  role text check (role is null or length(trim(role)) <= 60),
  rating integer not null check (rating between 1 and 5),
  message text not null check (length(trim(message)) between 5 and 600),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_user_feedback_created_at
  on public.user_feedback(created_at desc);

alter table public.user_feedback enable row level security;

drop policy if exists "Allow public read on user_feedback" on public.user_feedback;
create policy "Allow public read on user_feedback"
on public.user_feedback
for select
to anon, authenticated
using (true);

drop policy if exists "Allow public insert on user_feedback" on public.user_feedback;
create policy "Allow public insert on user_feedback"
on public.user_feedback
for insert
to anon, authenticated
with check (
  rating between 1 and 5
  and length(trim(name)) between 2 and 80
  and length(trim(message)) between 5 and 600
);

drop policy if exists "Allow admin delete on user_feedback" on public.user_feedback;
create policy "Allow admin delete on user_feedback"
on public.user_feedback
for delete
to authenticated
using (public.is_admin());
