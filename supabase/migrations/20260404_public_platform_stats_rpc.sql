-- ==============================================================================
-- Migration: Public Aggregate Platform Statistics RPC
-- Exposes ONLY aggregate counts (total users, total transactions, feedback rating)
-- without leaking any personal user or transaction rows.
-- ==============================================================================

create or replace function public.get_public_platform_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total_users bigint := 0;
  v_total_transactions bigint := 0;
  v_total_feedback bigint := 0;
  v_avg_rating numeric := 0;
  v_satisfaction_pct integer := 0;
begin
  select count(*) into v_total_users from auth.users;
  select count(*) into v_total_transactions from public.transactions;

  if to_regclass('public.user_feedback') is not null then
    select
      count(*),
      coalesce(round(avg(rating)::numeric, 1), 0),
      case
        when count(*) = 0 then 0
        else round((count(*) filter (where rating >= 4)::numeric / count(*)::numeric) * 100)::integer
      end
    into v_total_feedback, v_avg_rating, v_satisfaction_pct
    from public.user_feedback;
  end if;

  return jsonb_build_object(
    'total_users', coalesce(v_total_users, 0),
    'total_transactions', coalesce(v_total_transactions, 0),
    'total_feedback', coalesce(v_total_feedback, 0),
    'avg_rating', coalesce(v_avg_rating, 0),
    'satisfaction_pct', coalesce(v_satisfaction_pct, 0)
  );
end;
$$;

grant execute on function public.get_public_platform_stats() to anon, authenticated;
