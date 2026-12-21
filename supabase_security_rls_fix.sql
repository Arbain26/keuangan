-- ============================================================================
-- SECURITY & FREE PLAN ENFORCEMENT SQL
-- Jalankan script ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. AKTIFKAN RLS KETAT PADA TABEL TRANSACTIONS
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Hapus semua policy lama pada transactions (termasuk akses anon/publik)
DROP POLICY IF EXISTS "Enable read access for all users" ON public.transactions;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.transactions;
DROP POLICY IF EXISTS "Enable update for authenticated users only" ON public.transactions;
DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON public.transactions;
DROP POLICY IF EXISTS "Users can view own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can insert own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can update own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can delete own transactions" ON public.transactions;

-- Buat policy baru: HANYA pemilik data (auth.uid() = user_id)
CREATE POLICY "transactions_select_own"
ON public.transactions
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "transactions_insert_own"
ON public.transactions
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "transactions_update_own"
ON public.transactions
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "transactions_delete_own"
ON public.transactions
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- 2. AMANKAN TABEL USER_SUBSCRIPTIONS (User tidak boleh mengubah paketnya sendiri)
ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow users to insert subscription" ON public.user_subscriptions;
DROP POLICY IF EXISTS "Allow admin update subscription" ON public.user_subscriptions;
DROP POLICY IF EXISTS "Allow users to read their own subscription" ON public.user_subscriptions;

CREATE POLICY "user_subscriptions_select_own"
ON public.user_subscriptions
FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "user_subscriptions_admin_insert"
ON public.user_subscriptions
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "user_subscriptions_admin_update"
ON public.user_subscriptions
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "user_subscriptions_admin_delete"
ON public.user_subscriptions
FOR DELETE
TO authenticated
USING (public.is_admin());

-- 3. PENEGAKAN BATAS PAKET FREE DI DATABASE (30 transaksi/bulan & tanpa kategori kustom)
CREATE OR REPLACE FUNCTION public.enforce_free_plan_transaction_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_is_premium boolean := false;
    v_monthly_count integer := 0;
    v_allowed_categories text[] := ARRAY[
        'gaji', 'bonus', 'investasi', 'usaha', 'lainnya',
        'makanan & minuman', 'transportasi', 'belanja', 'tagihan',
        'hiburan', 'kesehatan', 'pendidikan', 'utilitas'
    ];
BEGIN
    -- Pastikan user_id selalu terisi sesuai auth.uid()
    IF NEW.user_id IS NULL THEN
        NEW.user_id := auth.uid();
    END IF;

    -- Cek apakah user memiliki langganan Premium aktif
    SELECT EXISTS (
        SELECT 1
        FROM public.user_subscriptions us
        WHERE us.user_id = NEW.user_id
          AND us.subscription_status = 'ACTIVE'
          AND us.plan_code IN ('PREMIUM_MONTHLY', 'PREMIUM_YEARLY', 'PREMIUM_LIFETIME')
          AND (us.subscription_end IS NULL OR us.subscription_end > now())
    ) INTO v_is_premium;

    IF NOT v_is_premium THEN
        -- Batas 1: Maksimal 30 transaksi per bulan kalender
        SELECT COUNT(*)
        INTO v_monthly_count
        FROM public.transactions t
        WHERE t.user_id = NEW.user_id
          AND date_trunc('month', t.date::timestamp) = date_trunc('month', NEW.date::timestamp);

        IF v_monthly_count >= 30 THEN
            RAISE EXCEPTION 'FREE_LIMIT_EXCEEDED: Paket Free maksimal 30 transaksi per bulan. Upgrade ke Premium untuk tanpa batas.';
        END IF;

        -- Batas 2: Tidak boleh menggunakan kategori kustom pada paket Free
        IF NOT (lower(trim(COALESCE(NEW.category, ''))) = ANY(v_allowed_categories)) THEN
            RAISE EXCEPTION 'FREE_CUSTOM_CATEGORY_LOCKED: Kategori kustom hanya tersedia untuk pengguna Premium.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_free_plan_limits ON public.transactions;
CREATE TRIGGER trg_enforce_free_plan_limits
BEFORE INSERT ON public.transactions
FOR EACH ROW
EXECUTE FUNCTION public.enforce_free_plan_transaction_limits();
