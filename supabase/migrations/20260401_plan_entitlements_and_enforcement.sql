-- ==============================================================================
-- Migration: Plan Entitlements & Server-Side Capacity Enforcement
-- Keep in sync with src/config/plans.config.js (single source of truth).
-- Safe for existing users: never deletes user data on downgrade or expiration.
-- ==============================================================================

-- 0. Ensure helper function public.is_admin() exists before RLS policies
create or replace function public.is_admin()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  return lower(coalesce(auth.jwt() ->> 'email', '')) = 'arbain@gmail.com';
end;
$$;

-- 1. Authoritative Entitlements Table per Plan
create table if not exists public.plan_entitlements (
  plan_code text primary key references public.plans(code) on update cascade on delete cascade,
  transactions_per_month integer,         -- null = unlimited
  history_days integer,                   -- null = unlimited
  custom_categories_max integer,          -- 0 = disabled, null = unlimited
  ocr_scans_per_month integer not null default 0,
  ocr_is_soft_limit boolean not null default false,
  budgets_max integer,                    -- 0 = disabled, null = unlimited
  charts_level text not null check (charts_level in ('none', 'basic', 'full')) default 'none',
  compare_periods boolean not null default false,
  export_formats text[] not null default '{}',
  pdf_mode text not null check (pdf_mode in ('none', 'monthly', 'monthly_yearly')) default 'none',
  support_level text not null check (support_level in ('none', 'email', 'priority')) default 'none',
  grace_period_days integer not null default 3,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

insert into public.plan_entitlements (
  plan_code,
  transactions_per_month,
  history_days,
  custom_categories_max,
  ocr_scans_per_month,
  ocr_is_soft_limit,
  budgets_max,
  charts_level,
  compare_periods,
  export_formats,
  pdf_mode,
  support_level,
  grace_period_days
)
values
  ('FREE', 30, 30, 0, 0, false, 0, 'none', false, '{}', 'none', 'none', 3),
  ('PREMIUM_MONTHLY', null, 365, 15, 30, false, 5, 'basic', false, array['xlsx'], 'monthly', 'email', 3),
  ('PREMIUM_YEARLY', null, null, 50, 100, false, null, 'full', true, array['xlsx', 'csv'], 'monthly_yearly', 'priority', 3),
  ('PREMIUM_LIFETIME', null, null, null, 500, true, null, 'full', true, array['xlsx', 'csv'], 'monthly_yearly', 'priority', 3)
on conflict (plan_code) do update set
  transactions_per_month = excluded.transactions_per_month,
  history_days = excluded.history_days,
  custom_categories_max = excluded.custom_categories_max,
  ocr_scans_per_month = excluded.ocr_scans_per_month,
  ocr_is_soft_limit = excluded.ocr_is_soft_limit,
  budgets_max = excluded.budgets_max,
  charts_level = excluded.charts_level,
  compare_periods = excluded.compare_periods,
  export_formats = excluded.export_formats,
  pdf_mode = excluded.pdf_mode,
  support_level = excluded.support_level,
  grace_period_days = excluded.grace_period_days,
  updated_at = timezone('utc'::text, now());

-- Keep legacy usage_limits aligned for backward compatibility
update public.usage_limits
set free_max_transactions_monthly = 30,
    updated_at = timezone('utc'::text, now());

alter table public.plan_entitlements enable row level security;

drop policy if exists "Allow public read on plan_entitlements" on public.plan_entitlements;
create policy "Allow public read on plan_entitlements"
on public.plan_entitlements for select to anon, authenticated using (true);

drop policy if exists "Allow admin write on plan_entitlements" on public.plan_entitlements;
create policy "Allow admin write on plan_entitlements"
on public.plan_entitlements for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- 2. Monthly Feature Usage Logs (OCR, Export, PDF, Chart Compare) with Idempotency
create table if not exists public.monthly_usage_logs (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  feature_type text not null,
  period_month text not null, -- YYYY-MM
  request_id text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_monthly_usage_lookup
  on public.monthly_usage_logs(user_id, feature_type, period_month);

create unique index if not exists idx_monthly_usage_idempotency
  on public.monthly_usage_logs(user_id, feature_type, request_id)
  where request_id is not null;

alter table public.monthly_usage_logs enable row level security;

drop policy if exists "Users can read own usage logs" on public.monthly_usage_logs;
create policy "Users can read own usage logs"
on public.monthly_usage_logs for select to authenticated
using (auth.uid() = user_id or public.is_admin());

-- 3. Lock Down user_subscriptions RLS so users cannot self-upgrade
drop policy if exists "Allow users to write subscription" on public.user_subscriptions;
drop policy if exists "Allow users to insert subscription" on public.user_subscriptions;
drop policy if exists "Allow admin insert subscription" on public.user_subscriptions;
create policy "Allow admin insert subscription"
on public.user_subscriptions for insert to authenticated
with check (public.is_admin());

drop policy if exists "Allow admin update subscription" on public.user_subscriptions;
create policy "Allow admin update subscription"
on public.user_subscriptions for update to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Map any unknown legacy plan codes safely to FREE without breaking existing users
update public.user_subscriptions
set plan_code = 'FREE',
    subscription_status = 'FREE'
where plan_code not in ('FREE', 'PREMIUM_MONTHLY', 'PREMIUM_YEARLY', 'PREMIUM_LIFETIME');

-- Ensure user_email column & unique user_id index exist for safe upsert
alter table public.user_subscriptions add column if not exists user_email text;
create unique index if not exists idx_user_subscriptions_user_id_unique on public.user_subscriptions(user_id);

-- Safe RPC to initialize FREE subscription row for logged-in user
create or replace function public.ensure_user_subscription()
returns public.user_subscriptions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_row public.user_subscriptions;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select * into v_row from public.user_subscriptions where user_id = v_user_id;
  if found then
    return v_row;
  end if;

  insert into public.user_subscriptions (user_id, user_email, plan_code, subscription_status, source)
  values (
    v_user_id,
    v_email,
    case when v_email = 'arbain@gmail.com' then 'PREMIUM_LIFETIME' else 'FREE' end,
    case when v_email = 'arbain@gmail.com' then 'ACTIVE' else 'FREE' end,
    case when v_email = 'arbain@gmail.com' then 'ADMIN_GRANTED' else 'PAID' end
  )
  on conflict (user_id) do update set user_email = excluded.user_email
  returning * into v_row;

  return v_row;
end;
$$;

-- 4. Authoritative Server-Side Effective Subscription Evaluation (with 3-day Grace Period)
create or replace function public.get_effective_subscription(p_user_id uuid default auth.uid())
returns table (
  effective_plan_code text,
  stored_plan_code text,
  subscription_status text,
  in_grace_period boolean,
  grace_days_remaining integer,
  subscription_end timestamp with time zone,
  transactions_per_month integer,
  history_days integer,
  custom_categories_max integer,
  ocr_scans_per_month integer,
  ocr_is_soft_limit boolean,
  budgets_max integer,
  charts_level text,
  compare_periods boolean,
  export_formats text[],
  pdf_mode text,
  support_level text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.user_subscriptions;
  v_email text;
  v_effective_code text := 'FREE';
  v_status text := 'FREE';
  v_in_grace boolean := false;
  v_grace_left integer := 0;
  v_grace_days integer := 3;
  v_now timestamp with time zone := timezone('utc'::text, now());
  v_grace_until timestamp with time zone;
begin
  if p_user_id is null then
    v_effective_code := 'FREE';
  else
    select email into v_email from auth.users where id = p_user_id;
    if lower(coalesce(v_email, '')) = 'arbain@gmail.com' then
      v_effective_code := 'PREMIUM_LIFETIME';
      v_status := 'ACTIVE';
    else
      select * into v_sub from public.user_subscriptions where user_id = p_user_id;
      if not found then
        v_effective_code := 'FREE';
        v_status := 'FREE';
      elsif v_sub.subscription_status = 'CANCELLED' then
        v_effective_code := 'FREE';
        v_status := 'CANCELLED';
      elsif v_sub.plan_code = 'PREMIUM_LIFETIME' and v_sub.subscription_status = 'ACTIVE' then
        v_effective_code := 'PREMIUM_LIFETIME';
        v_status := 'ACTIVE';
      elsif v_sub.plan_code in ('PREMIUM_MONTHLY', 'PREMIUM_YEARLY') then
        select coalesce(pe.grace_period_days, 3) into v_grace_days
        from public.plan_entitlements pe where pe.plan_code = v_sub.plan_code;

        if v_sub.subscription_status = 'ACTIVE' and (v_sub.subscription_end is null or v_sub.subscription_end >= v_now) then
          v_effective_code := v_sub.plan_code;
          v_status := 'ACTIVE';
        elsif v_sub.subscription_end is not null and v_sub.subscription_status in ('ACTIVE', 'EXPIRED') then
          v_grace_until := v_sub.subscription_end + make_interval(days => v_grace_days);
          if v_now <= v_grace_until then
            v_effective_code := v_sub.plan_code;
            v_status := 'GRACE_PERIOD';
            v_in_grace := true;
            v_grace_left := greatest(1, ceil(extract(epoch from (v_grace_until - v_now)) / 86400.0)::integer);
          else
            v_effective_code := 'FREE';
            v_status := 'EXPIRED';
          end if;
        else
          v_effective_code := 'FREE';
          v_status := coalesce(v_sub.subscription_status, 'FREE');
        end if;
      else
        v_effective_code := 'FREE';
        v_status := coalesce(v_sub.subscription_status, 'FREE');
      end if;
    end if;
  end if;

  return query
  select
    v_effective_code,
    coalesce(v_sub.plan_code, 'FREE'),
    v_status,
    v_in_grace,
    v_grace_left,
    v_sub.subscription_end,
    pe.transactions_per_month,
    pe.history_days,
    pe.custom_categories_max,
    pe.ocr_scans_per_month,
    pe.ocr_is_soft_limit,
    pe.budgets_max,
    pe.charts_level,
    pe.compare_periods,
    pe.export_formats,
    pe.pdf_mode,
    pe.support_level
  from public.plan_entitlements pe
  where pe.plan_code = v_effective_code;
end;
$$;

-- 5. Standard Categories Helper & Transaction Enforcement Trigger
create or replace function public.is_standard_category(p_cat text)
returns boolean
language sql
immutable
as $$
  select lower(trim(coalesce(p_cat, ''))) = any(array[
    'makanan & minuman',
    'transportasi',
    'pendidikan',
    'belanja',
    'hiburan',
    'utilitas',
    'kesehatan',
    'gaji',
    'investasi',
    'lainnya'
  ]);
$$;

create or replace function public.enforce_transaction_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ent record;
  v_month_start date;
  v_month_end date;
  v_tx_count integer;
  v_clean_cat text := lower(trim(coalesce(NEW.category, '')));
  v_custom_exists boolean;
  v_custom_count integer;
begin
  -- Allow Super Admin operations without restriction
  if public.is_admin() then
    return NEW;
  end if;

  select * into v_ent from public.get_effective_subscription(NEW.user_id);

  -- A. Monthly Transaction Limit (on INSERT only)
  if TG_OP = 'INSERT' and v_ent.transactions_per_month is not null then
    v_month_start := date_trunc('month', NEW.date)::date;
    v_month_end := (date_trunc('month', NEW.date) + interval '1 month')::date;

    select count(*) into v_tx_count
    from public.transactions
    where user_id = NEW.user_id
      and date >= v_month_start
      and date < v_month_end;

    if v_tx_count >= v_ent.transactions_per_month then
      raise exception 'PLAN_LIMIT_EXCEEDED:TX_MONTHLY_LIMIT_REACHED:Batas transaksi bulan ini (% transaksi/bulan) telah tercapai. Tingkatkan paket untuk transaksi tanpa batas.', v_ent.transactions_per_month
        using errcode = 'P0001';
    end if;
  end if;

  -- B. Custom Category Limit (on INSERT or category change)
  if v_clean_cat <> '' and not public.is_standard_category(v_clean_cat) then
    if v_ent.custom_categories_max is not null and v_ent.custom_categories_max = 0 then
      raise exception 'PLAN_LIMIT_EXCEEDED:CUSTOM_CATEGORY_NOT_ALLOWED:Kategori kustom tidak tersedia pada paket Free. Tingkatkan paket untuk membuat kategori kustom.'
        using errcode = 'P0001';
    end if;

    if v_ent.custom_categories_max is not null then
      select exists (
        select 1 from public.transactions
        where user_id = NEW.user_id
          and lower(trim(category)) = v_clean_cat
          and (TG_OP = 'INSERT' or id <> NEW.id)
      ) into v_custom_exists;

      if not v_custom_exists then
        select count(distinct lower(trim(category))) into v_custom_count
        from public.transactions
        where user_id = NEW.user_id
          and not public.is_standard_category(category)
          and (TG_OP = 'INSERT' or id <> NEW.id);

        if v_custom_count >= v_ent.custom_categories_max then
          raise exception 'PLAN_LIMIT_EXCEEDED:CUSTOM_CATEGORY_LIMIT_REACHED:Batas maksimal % kategori kustom untuk paket Anda telah tercapai. Tingkatkan paket untuk menambah kategori.', v_ent.custom_categories_max
            using errcode = 'P0001';
        end if;
      end if;
    end if;
  end if;

  return NEW;
end;
$$;

drop trigger if exists trg_enforce_transaction_limits on public.transactions;
create trigger trg_enforce_transaction_limits
before insert or update on public.transactions
for each row
execute function public.enforce_transaction_limits();

-- 6. History Range Enforcement via Transactions SELECT RLS (Data Never Deleted)
drop policy if exists "Users can read own transactions" on public.transactions;
create policy "Users can read own transactions"
on public.transactions
for select
to authenticated
using (
  public.is_admin()
  or (
    auth.uid() = user_id
    and exists (
      select 1 from public.get_effective_subscription(auth.uid()) ent
      where ent.history_days is null
         or transactions.date >= (current_date - make_interval(days => ent.history_days))::date
    )
  )
);

create or replace function public.get_history_summary()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_ent record;
  v_hidden integer := 0;
  v_total integer := 0;
begin
  if v_user_id is null then
    return jsonb_build_object('total', 0, 'hidden', 0, 'history_days', 30);
  end if;

  select * into v_ent from public.get_effective_subscription(v_user_id);
  select count(*) into v_total from public.transactions where user_id = v_user_id;

  if v_ent.history_days is not null then
    select count(*) into v_hidden
    from public.transactions
    where user_id = v_user_id
      and date < (current_date - make_interval(days => v_ent.history_days))::date;
  end if;

  return jsonb_build_object(
    'total', v_total,
    'hidden', v_hidden,
    'history_days', v_ent.history_days,
    'effective_plan_code', v_ent.effective_plan_code
  );
end;
$$;

-- 7. Ensure category_budgets exists, then attach Monthly Budget Limit Enforcement Trigger
create table if not exists public.category_budgets (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  category text not null,
  monthly_limit numeric not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, category)
);

create index if not exists idx_category_budgets_user_id on public.category_budgets(user_id);

alter table public.category_budgets enable row level security;

drop policy if exists "Users can manage own budgets" on public.category_budgets;
create policy "Users can manage own budgets"
on public.category_budgets
for all
to authenticated
using (auth.uid() = user_id or public.is_admin())
with check (auth.uid() = user_id or public.is_admin());

create or replace function public.enforce_budget_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ent record;
  v_count integer;
begin
  if public.is_admin() then
    return NEW;
  end if;

  select * into v_ent from public.get_effective_subscription(NEW.user_id);

  if v_ent.budgets_max is not null and v_ent.budgets_max = 0 then
    raise exception 'PLAN_LIMIT_EXCEEDED:BUDGET_NOT_ALLOWED:Fitur anggaran bulanan tidak tersedia di paket Free. Tingkatkan paket untuk mengatur anggaran.'
      using errcode = 'P0001';
  end if;

  if TG_OP = 'INSERT' and v_ent.budgets_max is not null then
    select count(*) into v_count
    from public.category_budgets
    where user_id = NEW.user_id;

    if v_count >= v_ent.budgets_max then
      raise exception 'PLAN_LIMIT_EXCEEDED:BUDGET_LIMIT_REACHED:Batas maksimal % anggaran bulanan untuk paket Anda telah tercapai. Tingkatkan paket untuk menambah anggaran.', v_ent.budgets_max
        using errcode = 'P0001';
    end if;
  end if;

  return NEW;
end;
$$;

drop trigger if exists trg_enforce_budget_limits on public.category_budgets;
create trigger trg_enforce_budget_limits
before insert or update on public.category_budgets
for each row
execute function public.enforce_budget_limits();

-- 8. Server-Side Quota & Feature Enforcement RPC (OCR Deduplicated + Export + PDF + Charts)
create or replace function public.consume_feature_quota(
  p_feature_type text,
  p_request_id text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_ent record;
  v_month text := to_char(timezone('UTC', now()), 'YYYY-MM');
  v_used integer := 0;
  v_existing_id uuid;
begin
  if v_user_id is null then
    return jsonb_build_object(
      'allowed', false,
      'code', 'UNAUTHORIZED',
      'message', 'Silakan masuk terlebih dahulu.',
      'upgrade_url', '/login'
    );
  end if;

  select * into v_ent from public.get_effective_subscription(v_user_id);

  -- Lock per user+feature+month to prevent race condition on concurrent requests
  perform pg_advisory_xact_lock(hashtext(v_user_id::text || ':' || p_feature_type || ':' || v_month));

  -- Check idempotency key so duplicate requests are never double-counted
  if p_request_id is not null and length(trim(p_request_id)) > 0 then
    select id into v_existing_id
    from public.monthly_usage_logs
    where user_id = v_user_id
      and feature_type = p_feature_type
      and request_id = p_request_id
    limit 1;

    if v_existing_id is not null then
      select count(*) into v_used
      from public.monthly_usage_logs
      where user_id = v_user_id
        and feature_type = p_feature_type
        and period_month = v_month;

      return jsonb_build_object(
        'allowed', true,
        'deduplicated', true,
        'plan_code', v_ent.effective_plan_code,
        'used', v_used,
        'limit', v_ent.ocr_scans_per_month,
        'period_month', v_month
      );
    end if;
  end if;

  if p_feature_type = 'ocr' then
    if v_ent.ocr_scans_per_month = 0 then
      return jsonb_build_object(
        'allowed', false,
        'code', 'OCR_NOT_ALLOWED',
        'message', 'OCR scan nota hanya tersedia untuk paket berbayar. Tingkatkan paket untuk mulai memindai nota.',
        'plan_code', v_ent.effective_plan_code,
        'used', 0,
        'limit', 0,
        'upgrade_url', '/pricing'
      );
    end if;

    select count(*) into v_used
    from public.monthly_usage_logs
    where user_id = v_user_id
      and feature_type = 'ocr'
      and period_month = v_month;

    if v_used >= v_ent.ocr_scans_per_month then
      return jsonb_build_object(
        'allowed', false,
        'code', case when v_ent.ocr_is_soft_limit then 'OCR_FAIR_USE_EXCEEDED' else 'OCR_QUOTA_EXCEEDED' end,
        'message', case
          when v_ent.ocr_is_soft_limit then format('Batas pemakaian wajar %s scan bulan ini telah tercapai. Hubungi dukungan prioritas jika butuh kapasitas lebih.', v_ent.ocr_scans_per_month)
          else 'Kuota scan bulan ini habis. Tingkatkan paket untuk menambah kuota.'
        end,
        'plan_code', v_ent.effective_plan_code,
        'used', v_used,
        'limit', v_ent.ocr_scans_per_month,
        'period_month', v_month,
        'upgrade_url', '/pricing'
      );
    end if;

    insert into public.monthly_usage_logs (user_id, feature_type, period_month, request_id, metadata)
    values (v_user_id, 'ocr', v_month, nullif(trim(coalesce(p_request_id, '')), ''), coalesce(p_metadata, '{}'::jsonb));

    return jsonb_build_object(
      'allowed', true,
      'deduplicated', false,
      'plan_code', v_ent.effective_plan_code,
      'used', v_used + 1,
      'limit', v_ent.ocr_scans_per_month,
      'remaining', v_ent.ocr_scans_per_month - (v_used + 1),
      'period_month', v_month
    );
  elsif p_feature_type = 'export_xlsx' or p_feature_type = 'export_csv' then
    if array_length(v_ent.export_formats, 1) is null then
      return jsonb_build_object(
        'allowed', false,
        'code', 'EXPORT_NOT_ALLOWED',
        'message', 'Ekspor laporan tidak tersedia di paket Free. Tingkatkan paket untuk mengekspor laporan.',
        'plan_code', v_ent.effective_plan_code,
        'upgrade_url', '/pricing'
      );
    end if;

    if (p_feature_type = 'export_xlsx' and not ('xlsx' = any(v_ent.export_formats)))
       or (p_feature_type = 'export_csv' and not ('csv' = any(v_ent.export_formats))) then
      return jsonb_build_object(
        'allowed', false,
        'code', 'EXPORT_FORMAT_NOT_ALLOWED',
        'message', 'Ekspor CSV tersedia mulai paket 1 Tahun. Tingkatkan paket Anda.',
        'plan_code', v_ent.effective_plan_code,
        'upgrade_url', '/pricing'
      );
    end if;

    insert into public.monthly_usage_logs (user_id, feature_type, period_month, request_id, metadata)
    values (v_user_id, p_feature_type, v_month, nullif(trim(coalesce(p_request_id, '')), ''), coalesce(p_metadata, '{}'::jsonb));

    return jsonb_build_object('allowed', true, 'plan_code', v_ent.effective_plan_code);
  elsif p_feature_type = 'export_pdf_monthly' or p_feature_type = 'export_pdf_yearly' then
    if v_ent.pdf_mode = 'none' then
      return jsonb_build_object(
        'allowed', false,
        'code', 'PDF_NOT_ALLOWED',
        'message', 'Ekspor PDF hanya tersedia untuk paket berbayar. Tingkatkan paket Anda.',
        'plan_code', v_ent.effective_plan_code,
        'upgrade_url', '/pricing'
      );
    end if;

    if p_feature_type = 'export_pdf_yearly' and v_ent.pdf_mode <> 'monthly_yearly' then
      return jsonb_build_object(
        'allowed', false,
        'code', 'PDF_YEARLY_NOT_ALLOWED',
        'message', 'Ekspor PDF laporan tahunan tersedia mulai paket 1 Tahun. Tingkatkan paket Anda.',
        'plan_code', v_ent.effective_plan_code,
        'upgrade_url', '/pricing'
      );
    end if;

    insert into public.monthly_usage_logs (user_id, feature_type, period_month, request_id, metadata)
    values (v_user_id, p_feature_type, v_month, nullif(trim(coalesce(p_request_id, '')), ''), coalesce(p_metadata, '{}'::jsonb));

    return jsonb_build_object('allowed', true, 'plan_code', v_ent.effective_plan_code);
  elsif p_feature_type = 'chart_compare' then
    if not v_ent.compare_periods then
      return jsonb_build_object(
        'allowed', false,
        'code', 'CHART_COMPARE_NOT_ALLOWED',
        'message', 'Fitur bandingkan periode grafik tersedia mulai paket 1 Tahun.',
        'plan_code', v_ent.effective_plan_code,
        'upgrade_url', '/pricing'
      );
    end if;
    return jsonb_build_object('allowed', true, 'plan_code', v_ent.effective_plan_code);
  end if;

  return jsonb_build_object('allowed', true, 'plan_code', v_ent.effective_plan_code);
end;
$$;
