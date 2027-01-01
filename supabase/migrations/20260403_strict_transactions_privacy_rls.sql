-- ==============================================================================
-- Migration: Strict Per-User Transaction Privacy (No Cross-User / Anon Read)
-- Ensures only the authenticated owner (auth.uid() = user_id) can read their
-- own transactions, including when viewing public/home dashboard pages.
-- ==============================================================================

alter table public.transactions enable row level security;

-- Drop any legacy public/anon read policies that might expose transactions
drop policy if exists "Public can read transactions" on public.transactions;
drop policy if exists "Allow anon read transactions" on public.transactions;
drop policy if exists "Allow public read on transactions" on public.transactions;
drop policy if exists "Enable read access for all users" on public.transactions;
drop policy if exists "Users can read own transactions" on public.transactions;

create policy "Users can read own transactions"
on public.transactions
for select
to authenticated
using (
  auth.uid() = user_id
  and exists (
    select 1 from public.get_effective_subscription(auth.uid()) ent
    where ent.history_days is null
       or transactions.date >= (current_date - make_interval(days => ent.history_days))::date
  )
);
