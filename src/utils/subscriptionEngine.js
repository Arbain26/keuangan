import { supabase } from '../lib/supabaseClient';
import {
    PLAN_CODES,
    DEFAULT_PLANS,
    PLANS_CONFIG,
    getPlanConfig,
} from '../config/plans.config';
import {
    resolveEffectiveSubscription,
    checkTransactionLimit,
    filterTransactionsByHistory,
    checkCustomCategoryAccess,
    checkBudgetAccess,
    checkOcrAccess,
    checkChartAccess,
    checkExportAccess,
    checkPdfExportAccess,
    getMonthKey,
    parseServerLimitError,
} from './planPolicy';

export { DEFAULT_PLANS, PLAN_CODES, getPlanConfig, parseServerLimitError };

export const SUPER_ADMIN_EMAIL = 'arbain@gmail.com';

export const isSuperAdmin = (emailOrUser) => {
    if (!emailOrUser) return false;
    let emailStr = '';
    if (typeof emailOrUser === 'string') {
        emailStr = emailOrUser;
    } else if (typeof emailOrUser === 'object' && emailOrUser !== null) {
        emailStr = emailOrUser.email || emailOrUser.user_email || '';
    }
    if (!emailStr || typeof emailStr !== 'string') return false;
    return emailStr.toLowerCase().trim() === SUPER_ADMIN_EMAIL;
};

export const DEFAULT_LIMITS = {
    free_max_transactions_monthly: PLANS_CONFIG[PLAN_CODES.FREE].limits.transactionsPerMonth,
    free_max_exports_monthly: 0,
    free_max_analytics_monthly: 0,
};

// 1. Fetch Plan configurations from Database (or default fallback)
export const fetchPlans = async () => {
    try {
        if (!supabase) return DEFAULT_PLANS;
        const { data, error } = await supabase.from('plans').select('*').order('price', { ascending: true });
        if (error || !data || data.length === 0) return DEFAULT_PLANS;
        return data;
    } catch {
        return DEFAULT_PLANS;
    }
};

// 2. Fetch Usage Limits for Free Users from Database
export const fetchUsageLimits = async () => {
    try {
        if (!supabase) return DEFAULT_LIMITS;
        const { data, error } = await supabase.from('usage_limits').select('*').limit(1).maybeSingle();
        if (error || !data) return DEFAULT_LIMITS;
        return data;
    } catch {
        return DEFAULT_LIMITS;
    }
};

// 3. Get Authoritative User Subscription Status & Grace Period / Expiration Check
export const getUserSubscriptionStatus = async (userId, userEmail = null) => {
    // Super Admin Arbain always has active lifetime access
    if (isSuperAdmin(userEmail)) {
        return resolveEffectiveSubscription(null, new Date(), { isAdmin: true });
    }

    if (!userId) {
        return resolveEffectiveSubscription(null);
    }

    try {
        if (supabase) {
            if (!userEmail) {
                try {
                    const { data: { user } } = await supabase.auth.getUser();
                    if (user && user.id === userId && isSuperAdmin(user.email)) {
                        return resolveEffectiveSubscription(null, new Date(), { isAdmin: true });
                    }
                } catch (e) { /* ignore */ }
            }

            // Prefer authoritative server RPC (evaluates grace period & entitlements in PostgreSQL)
            try {
                const { data: rpcData, error: rpcErr } = await supabase
                    .rpc('get_effective_subscription', { p_user_id: userId });
                const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
                if (!rpcErr && row?.effective_plan_code) {
                    return {
                        user_id: userId,
                        plan_code: row.effective_plan_code,
                        stored_plan_code: row.stored_plan_code,
                        subscription_status: row.subscription_status,
                        in_grace_period: Boolean(row.in_grace_period),
                        grace_days_remaining: Number(row.grace_days_remaining || 0),
                        is_expired_reverted_to_free:
                            row.subscription_status === 'EXPIRED' && row.effective_plan_code === PLAN_CODES.FREE,
                        subscription_end: row.subscription_end || null,
                        entitlements: getPlanConfig(row.effective_plan_code),
                    };
                }
            } catch (e) { /* fallback to table query when RPC not yet migrated */ }

            const { data, error } = await supabase
                .from('user_subscriptions')
                .select('*')
                .eq('user_id', userId)
                .maybeSingle();

            if (!error && data) {
                return resolveEffectiveSubscription(data);
            }
        }

        // LocalStorage fallback only when DB table is unavailable (never overrides DB)
        try {
            const localSub = localStorage.getItem(`local_sub_${userId}`);
            if (localSub) {
                return resolveEffectiveSubscription(JSON.parse(localSub));
            }
        } catch (e) { /* ignore */ }

        return resolveEffectiveSubscription(null);
    } catch (err) {
        console.error('Error getting user subscription status:', err);
        return resolveEffectiveSubscription(null);
    }
};

// 4. Central Authorization Access Check backed by plans.config.js & DB subscription
export const checkFeatureAccess = async (user, featureType = 'transaction', contextOrUsage = 0) => {
    const isAdmin = Boolean(user && isSuperAdmin(user.email));
    const sub = isAdmin
        ? resolveEffectiveSubscription(null, new Date(), { isAdmin: true })
        : user?.id
            ? await getUserSubscriptionStatus(user.id, user.email)
            : resolveEffectiveSubscription(null);

    const planCode = sub.plan_code || PLAN_CODES.FREE;
    if (isAdmin) {
        return { allowed: true, isPremium: true, planCode: PLAN_CODES.LIFETIME, reason: 'SUPER_ADMIN', sub };
    }

    const ctx = typeof contextOrUsage === 'object' && contextOrUsage !== null
        ? contextOrUsage
        : { usage: Number(contextOrUsage) || 0 };

    let result = { allowed: true, code: null };
    if (featureType === 'transaction') {
        const transactions = Array.isArray(ctx.transactions)
            ? ctx.transactions
            : Array.from({ length: ctx.usage || 0 }, (_, i) => ({ id: i, date: new Date().toISOString().split('T')[0] }));
        result = checkTransactionLimit({ planCode, transactions, targetDate: ctx.targetDate || new Date() });
    } else if (featureType === 'custom_category') {
        result = checkCustomCategoryAccess({
            planCode,
            category: ctx.category,
            existingTransactions: ctx.transactions || [],
        });
    } else if (featureType === 'budget') {
        result = checkBudgetAccess({
            planCode,
            currentBudgetCount: ctx.currentBudgetCount ?? ctx.usage ?? 0,
            isEditingExisting: Boolean(ctx.isEditingExisting),
        });
    } else if (featureType === 'ocr') {
        result = checkOcrAccess({
            planCode,
            usageLogs: ctx.usageLogs || [],
            requestId: ctx.requestId || null,
        });
    } else if (featureType === 'chart') {
        result = checkChartAccess({ planCode, mode: ctx.mode || 'basic' });
    } else if (featureType === 'export') {
        result = checkExportAccess({ planCode, format: ctx.format || 'xlsx' });
    } else if (featureType === 'pdf') {
        result = checkPdfExportAccess({ planCode, period: ctx.period || 'month' });
    } else if (featureType === 'history') {
        const hist = filterTransactionsByHistory({ planCode, transactions: ctx.transactions || [] });
        result = { allowed: !hist.restricted, ...hist };
    }

    return {
        ...result,
        planCode,
        isPremium: planCode !== PLAN_CODES.FREE,
        sub,
    };
};

// 4b. Server-Side Quota Metering & Deduplication (OCR / Export / PDF / Chart Compare)
export const fetchMonthlyUsageLogs = async (userId, featureType = 'ocr') => {
    if (!userId || !supabase) return [];
    const currentMonth = getMonthKey(new Date());
    try {
        const { data, error } = await supabase
            .from('monthly_usage_logs')
            .select('id, feature_type, period_month, request_id, created_at')
            .eq('user_id', userId)
            .eq('feature_type', featureType)
            .eq('period_month', currentMonth);
        if (error || !data) return [];
        return data;
    } catch {
        return [];
    }
};

export const consumeFeatureQuota = async (user, featureType, requestId = null, metadata = {}) => {
    if (user && isSuperAdmin(user.email)) {
        return { allowed: true, planCode: PLAN_CODES.LIFETIME, reason: 'SUPER_ADMIN' };
    }

    if (supabase && user?.id) {
        try {
            const { data, error } = await supabase.rpc('consume_feature_quota', {
                p_feature_type: featureType,
                p_request_id: requestId,
                p_metadata: metadata,
            });
            if (!error && data) {
                return data;
            }
        } catch (e) { /* fallback if RPC not yet deployed */ }
    }

    const sub = user?.id
        ? await getUserSubscriptionStatus(user.id, user.email)
        : resolveEffectiveSubscription(null);
    const planCode = sub.plan_code || PLAN_CODES.FREE;

    if (featureType === 'ocr') {
        const logs = await fetchMonthlyUsageLogs(user?.id, 'ocr');
        return checkOcrAccess({ planCode, usageLogs: logs, requestId });
    }
    if (featureType === 'export_xlsx' || featureType === 'export_csv') {
        return checkExportAccess({ planCode, format: featureType === 'export_csv' ? 'csv' : 'xlsx' });
    }
    if (featureType === 'export_pdf_monthly' || featureType === 'export_pdf_yearly') {
        return checkPdfExportAccess({
            planCode,
            period: featureType === 'export_pdf_yearly' ? 'year' : 'month',
        });
    }
    if (featureType === 'chart_compare') {
        return checkChartAccess({ planCode, mode: 'compare' });
    }
    return { allowed: true, planCode };
};

export const fetchHistorySummary = async (user, rawTransactions = []) => {
    if (user && isSuperAdmin(user.email)) {
        return { total: rawTransactions.length, hidden: 0, history_days: null, effective_plan_code: PLAN_CODES.LIFETIME };
    }
    if (supabase && user?.id) {
        try {
            const { data, error } = await supabase.rpc('get_history_summary');
            if (!error && data) return data;
        } catch (e) { /* fallback */ }
    }
    const sub = user?.id
        ? await getUserSubscriptionStatus(user.id, user.email)
        : resolveEffectiveSubscription(null);
    const filtered = filterTransactionsByHistory({ planCode: sub.plan_code, transactions: rawTransactions });
    return {
        total: rawTransactions.length,
        hidden: filtered.hiddenCount,
        history_days: filtered.historyDays,
        effective_plan_code: sub.plan_code,
    };
};

// 5. Renewal Date Accumulation Logic
export const calculateRenewalDates = (currentSubscription, newPlanCode) => {
    if (currentSubscription && currentSubscription.plan_code === 'PREMIUM_LIFETIME') {
        throw new Error('Pengguna sudah memiliki Premium Unlimited.');
    }

    let baseDate = new Date();
    
    // If currently active fixed duration and end date is in the future, accumulate from previous expiration date
    if (
        currentSubscription &&
        currentSubscription.subscription_status === 'ACTIVE' &&
        currentSubscription.subscription_end
    ) {
        const activeEndDate = new Date(currentSubscription.subscription_end);
        if (activeEndDate > baseDate) {
            baseDate = activeEndDate;
        }
    }

    const startDate = new Date();

    if (newPlanCode === 'PREMIUM_LIFETIME') {
        return {
            subscription_start: startDate.toISOString(),
            subscription_end: null
        };
    }

    const addedDays = newPlanCode === 'PREMIUM_YEARLY' ? 365 : 30;
    const endDate = new Date(baseDate.getTime() + addedDays * 24 * 60 * 60 * 1000);

    return {
        subscription_start: startDate.toISOString(),
        subscription_end: endDate.toISOString()
    };
};

// 6. Verify Promo Code and Calculate Discount
export const verifyPromoCode = async (code, originalPrice) => {
    if (!code || !code.trim()) {
        return { valid: false, discount_amount: 0, total_amount: originalPrice };
    }

    const cleanCode = code.trim().toUpperCase();

    // Fallback promos if table not created yet in Supabase SQL editor
    const FALLBACK_PROMOS = {
        'HEMAT20': { discount_type: 'PERCENTAGE', discount_value: 20 },
        'PROMO50': { discount_type: 'PERCENTAGE', discount_value: 50 }
    };

    try {
        let promo = null;

        if (supabase) {
            const { data, error } = await supabase
                .from('promo_codes')
                .select('*')
                .eq('code', cleanCode)
                .eq('is_active', true)
                .maybeSingle();

            if (!error && data) {
                promo = data;
            }
        }

        if (!promo && FALLBACK_PROMOS[cleanCode]) {
            promo = FALLBACK_PROMOS[cleanCode];
        }

        if (!promo) {
            return { valid: false, discount_amount: 0, total_amount: originalPrice, message: 'Kode promo tidak ditemukan atau tidak aktif' };
        }

        let discount = 0;
        if (promo.discount_type === 'PERCENTAGE') {
            discount = Math.round((originalPrice * promo.discount_value) / 100);
        } else {
            discount = promo.discount_value;
        }

        discount = Math.min(discount, originalPrice);
        const total = Math.max(0, originalPrice - discount);

        return {
            valid: true,
            code: cleanCode,
            discount_type: promo.discount_type,
            discount_value: promo.discount_value,
            discount_amount: discount,
            total_amount: total
        };
    } catch {
        if (FALLBACK_PROMOS[cleanCode]) {
            const promo = FALLBACK_PROMOS[cleanCode];
            const discount = Math.round((originalPrice * promo.discount_value) / 100);
            return {
                valid: true,
                code: cleanCode,
                discount_type: promo.discount_type,
                discount_value: promo.discount_value,
                discount_amount: discount,
                total_amount: originalPrice - discount
            };
        }
        return { valid: false, discount_amount: 0, total_amount: originalPrice, message: 'Gagal memverifikasi kode promo' };
    }
};

// 7. Create Subscription Checkout Order
// ⚠️ IMPORTANT: This function ONLY creates a PENDING order.
// It NEVER activates Premium or changes subscription status.
// Premium is only activated by adminConfirmPayment() after manual verification.
export const createCheckoutOrder = async ({ 
    userId, 
    userEmail, 
    planCode, 
    paymentMethod = 'QRIS', 
    promoCode, 
    customerPhone = '', 
    notes = '' 
}) => {
    const plans = await fetchPlans();
    const targetPlan = plans.find(p => p.code === planCode);
    
    if (!targetPlan || targetPlan.code === 'FREE') {
        throw new Error('Paket tidak valid untuk pembelian.');
    }

    // Check if user already has Unlimited
    const currentSub = await getUserSubscriptionStatus(userId, userEmail);
    if (currentSub && currentSub.plan_code === 'PREMIUM_LIFETIME') {
        throw new Error('Anda sudah memiliki Premium Unlimited.');
    }

    const promoRes = await verifyPromoCode(promoCode, targetPlan.price);
    const orderId = 'ORD-' + Date.now() + '-' + Math.floor(Math.random() * 1000);

    // Payment expired at 24 hours from now
    const expiredAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const orderData = {
        order_id: orderId,
        user_id: userId,
        user_email: (typeof userEmail === 'string' ? userEmail : userEmail?.email || '').toLowerCase().trim(),
        plan_code: targetPlan.code,
        price: targetPlan.price,
        promo_code: promoRes.valid ? promoRes.code : null,
        discount_amount: promoRes.discount_amount || 0,
        total_amount: promoRes.total_amount,
        payment_method: paymentMethod || 'QRIS',
        status: 'PENDING',  // Always PENDING. Requires Admin Approval.
        notes: notes || (customerPhone ? `No HP: ${customerPhone}` : null),
        expired_at: expiredAt,
        created_at: new Date().toISOString()
    };

    if (supabase) {
        let { error } = await supabase.from('orders').insert([orderData]);
        if (error && error.message?.includes('user_email')) {
            // Fallback if user_email column is not yet in DB schema
            const { user_email: _user_email, ...fallbackOrder } = orderData;
            await supabase.from('orders').insert([fallbackOrder]);
        }
    }

    // Save to local orders cache
    try {
        const localOrdersStr = localStorage.getItem('local_user_orders') || '[]';
        const localOrders = JSON.parse(localOrdersStr);
        localOrders.unshift(orderData);
        localStorage.setItem('local_user_orders', JSON.stringify(localOrders.slice(0, 50)));
    } catch (e) { /* ignore */ }

    return orderData;
};

// 7b. Check Payment Status (for frontend polling)
export const checkPaymentStatus = async (orderId) => {
    if (!orderId) return null;

    if (supabase) {
        try {
            const { data, error } = await supabase
                .from('orders')
                .select('*')
                .eq('order_id', orderId)
                .maybeSingle();

            if (!error && data) return data;
        } catch (e) { /* ignore */ }
    }

    // Fallback: check localStorage
    try {
        const localOrdersStr = localStorage.getItem('local_user_orders') || '[]';
        const localOrders = JSON.parse(localOrdersStr);
        return localOrders.find(o => o.order_id === orderId) || null;
    } catch {
        return null;
    }
};

// 8. Admin Confirm Payment (ADMIN-ONLY — called from Admin Dashboard to APPROVE order)
export const adminConfirmPayment = async (orderId) => {
    if (!orderId) throw new Error('Order ID diperlukan.');
    if (!supabase) throw new Error('Database tidak tersedia.');

    // Fetch order from DB
    const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('*')
        .eq('order_id', orderId)
        .maybeSingle();

    if (orderError || !order) throw new Error('Order tidak ditemukan.');

    // Idempotency: if already PAID, skip activation
    if (order.status === 'PAID') {
        return { success: true, message: 'Order sudah berstatus PAID sebelumnya.', alreadyPaid: true };
    }

    const now = new Date().toISOString();

    // Mark Order as PAID
    await supabase
        .from('orders')
        .update({ status: 'PAID', paid_at: now })
        .eq('order_id', orderId);

    // Activate subscription
    const currentSub = await getUserSubscriptionStatus(order.user_id, order.user_email);
    const newDates = calculateRenewalDates(currentSub, order.plan_code);

    const subPayload = {
        user_id: order.user_id,
        user_email: order.user_email || null,
        plan_code: order.plan_code,
        subscription_status: 'ACTIVE',
        subscription_start: newDates.subscription_start,
        subscription_end: newDates.subscription_end,
        source: 'PAID',
        updated_at: now
    };

    const { data: existingSub } = await supabase
        .from('user_subscriptions')
        .select('id')
        .eq('user_id', order.user_id)
        .maybeSingle();

    if (existingSub) {
        let updateRes = await supabase
            .from('user_subscriptions')
            .update(subPayload)
            .eq('id', existingSub.id);
        if (updateRes.error && updateRes.error.message?.includes('user_email')) {
            const { user_email: _user_email, ...fallbackSub } = subPayload;
            await supabase.from('user_subscriptions').update(fallbackSub).eq('id', existingSub.id);
        }
    } else {
        let insertRes = await supabase
            .from('user_subscriptions')
            .insert([subPayload]);
        if (insertRes.error && insertRes.error.message?.includes('user_email')) {
            const { user_email: _user_email, ...fallbackSub } = subPayload;
            await supabase.from('user_subscriptions').insert([fallbackSub]);
        }
    }

    // Update local cache if available
    try {
        const localKey = `local_sub_${order.user_id}`;
        localStorage.setItem(localKey, JSON.stringify(subPayload));
    } catch (e) { /* ignore */ }

    return { success: true, order: { ...order, status: 'PAID', paid_at: now }, subPayload };
};

// 8b. Admin Reject/Cancel Payment (ADMIN-ONLY)
export const adminCancelPayment = async (orderId, reason = '') => {
    if (!orderId) throw new Error('Order ID diperlukan.');
    if (!supabase) throw new Error('Database tidak tersedia.');

    const { error } = await supabase
        .from('orders')
        .update({ status: 'CANCELLED', notes: reason || 'Dibatalkan oleh Admin Utama' })
        .eq('order_id', orderId)
        .neq('status', 'PAID'); // Cannot cancel already PAID orders

    if (error) throw new Error('Gagal membatalkan order.');
    return { success: true };
};

// 9. Admin Grant / Modify Premium Directly
export const adminGrantPremium = async ({ adminUserId, targetUserId, targetUserEmail, planCode, note = '' }) => {
    if (!['PREMIUM_MONTHLY', 'PREMIUM_YEARLY', 'PREMIUM_LIFETIME'].includes(planCode)) {
        throw new Error('Paket grant admin hanya boleh Premium 1 Bulan, Premium 1 Tahun, atau Premium Unlimited.');
    }

    const currentSub = await getUserSubscriptionStatus(targetUserId, targetUserEmail);
    const newDates = calculateRenewalDates(currentSub, planCode);

    const subPayload = {
        user_id: targetUserId,
        user_email: targetUserEmail || null,
        plan_code: planCode,
        subscription_status: 'ACTIVE',
        subscription_start: newDates.subscription_start,
        subscription_end: newDates.subscription_end,
        source: 'ADMIN_GRANTED',
        granted_by: adminUserId || 'SUPER_ADMIN',
        granted_at: new Date().toISOString(),
        note: note || 'Diberikan langsung oleh Admin Utama arbain@gmail.com',
        updated_at: new Date().toISOString()
    };

    if (supabase) {
        const { data: existingSub } = await supabase
            .from('user_subscriptions')
            .select('id')
            .eq('user_id', targetUserId)
            .maybeSingle();

        if (existingSub) {
            let res = await supabase
                .from('user_subscriptions')
                .update(subPayload)
                .eq('id', existingSub.id);
            if (res.error && res.error.message?.includes('user_email')) {
                const { user_email: _user_email, ...fallbackSub } = subPayload;
                await supabase.from('user_subscriptions').update(fallbackSub).eq('id', existingSub.id);
            }
        } else {
            let res = await supabase
                .from('user_subscriptions')
                .insert([subPayload]);
            if (res.error && res.error.message?.includes('user_email')) {
                const { user_email: _user_email, ...fallbackSub } = subPayload;
                await supabase.from('user_subscriptions').insert([fallbackSub]);
            }
        }
    }

    try {
        const localKey = `local_sub_${targetUserId}`;
        localStorage.setItem(localKey, JSON.stringify(subPayload));
    } catch (e) { /* ignore */ }

    return subPayload;
};

// 10. Admin Revoke Premium (Revert to FREE)
export const adminRevokePremium = async (targetUserId) => {
    if (!targetUserId) throw new Error('User ID diperlukan.');
    if (!supabase) throw new Error('Database tidak tersedia.');

    const subPayload = {
        plan_code: 'FREE',
        subscription_status: 'FREE',
        subscription_end: new Date().toISOString(),
        note: 'Dicabut oleh Admin Utama',
        updated_at: new Date().toISOString()
    };

    await supabase
        .from('user_subscriptions')
        .update(subPayload)
        .eq('user_id', targetUserId);

    try {
        const localKey = `local_sub_${targetUserId}`;
        localStorage.removeItem(localKey);
    } catch (e) { /* ignore */ }

    return { success: true };
};

// 10b. Admin Edit User (Email, Plan, Status, End Date, Note)
export const adminEditUserSubscription = async ({ userId, userEmail, planCode, subscriptionStatus, subscriptionEnd, note }) => {
    if (!userId) throw new Error('User ID diperlukan.');
    if (!supabase) throw new Error('Database tidak tersedia.');

    if (isSuperAdmin(userEmail) && planCode !== 'PREMIUM_LIFETIME') {
        throw new Error('Akun Admin Utama (arbain@gmail.com) harus selalu memiliki paket PREMIUM_LIFETIME.');
    }

    const payload = {
        user_email: userEmail || null,
        plan_code: planCode || 'FREE',
        subscription_status: subscriptionStatus || 'FREE',
        subscription_end: planCode === 'PREMIUM_LIFETIME' ? null : (subscriptionEnd || null),
        note: note || '',
        updated_at: new Date().toISOString()
    };

    let res = await supabase
        .from('user_subscriptions')
        .update(payload)
        .eq('user_id', userId);

    if (res.error && res.error.message?.includes('user_email')) {
        const { user_email: _user_email, ...fallbackPayload } = payload;
        await supabase
            .from('user_subscriptions')
            .update(fallbackPayload)
            .eq('user_id', userId);
    }

    // Synchronize Supabase Auth user email if changed
    if (userEmail && supabase.auth?.admin?.updateUserById) {
        try {
            await supabase.auth.admin.updateUserById(userId, { email: userEmail });
        } catch (e) {
            console.warn('Supabase Auth user email update warning:', e);
        }
    }

    try {
        const localKey = `local_sub_${userId}`;
        localStorage.setItem(localKey, JSON.stringify({ ...payload, user_id: userId }));
    } catch (e) { /* ignore */ }

    return { success: true };
};

// 10c. Admin Delete User completely (from subscriptions, orders, and Supabase Auth)
export const adminDeleteUserSubscription = async (userId, userEmail) => {
    if (!userId) throw new Error('User ID diperlukan.');
    if (!supabase) throw new Error('Database tidak tersedia.');

    if (isSuperAdmin(userEmail)) {
        throw new Error('Akun Admin Utama (arbain@gmail.com) diproteksi dan TIDAK BISA dihapus.');
    }

    // 1. Delete subscription record
    const { error: subErr } = await supabase
        .from('user_subscriptions')
        .delete()
        .eq('user_id', userId);

    if (subErr) {
        throw new Error(`Gagal menghapus langganan: ${subErr.message}`);
    }

    // 2. Delete orders record
    try {
        await supabase
            .from('orders')
            .delete()
            .eq('user_id', userId);
    } catch (e) {
        console.warn('Orders cleanup non-critical error:', e);
    }

    // 3. Delete from Supabase Auth so user account is completely removed
    try {
        if (supabase.auth?.admin?.deleteUser) {
            await supabase.auth.admin.deleteUser(userId);
        }
    } catch (e) {
        console.warn('Auth user delete warning:', e);
    }

    // 4. Clean up cache
    try {
        const localKey = `local_sub_${userId}`;
        localStorage.removeItem(localKey);
    } catch (e) { /* ignore */ }

    return { success: true };
};

// 11. Sync User Profile upon Registration or Login
// Uses server-side ensure_user_subscription RPC when available so regular users cannot self-upgrade
export const recordUserLoginOrRegister = async (user) => {
    if (!user || !user.id || !supabase) return;
    try {
        try {
            const { error: rpcErr } = await supabase.rpc('ensure_user_subscription');
            if (!rpcErr) return;
        } catch (e) { /* fallback for unmigrated schemas */ }

        const email = typeof user?.email === 'string' ? user.email.toLowerCase().trim() : '';
        const isAdmin = isSuperAdmin(email);

        const { data: existingList } = await supabase
            .from('user_subscriptions')
            .select('id, user_email, plan_code')
            .eq('user_id', user.id);

        if (!existingList || existingList.length === 0) {
            const initialSub = {
                user_id: user.id,
                user_email: email,
                plan_code: isAdmin ? 'PREMIUM_LIFETIME' : 'FREE',
                subscription_status: isAdmin ? 'ACTIVE' : 'FREE',
                subscription_start: new Date().toISOString(),
                subscription_end: null,
                source: isAdmin ? 'ADMIN_GRANTED' : 'PAID',
                granted_by: isAdmin ? 'SYSTEM' : null,
                note: isAdmin ? 'Admin Utama System Account' : 'Pengguna Terdaftar',
                updated_at: new Date().toISOString()
            };

            let res = await supabase.from('user_subscriptions').insert([initialSub]);
            if (res.error && res.error.message?.includes('user_email')) {
                const { user_email: _user_email, ...fallbackSub } = initialSub;
                await supabase.from('user_subscriptions').insert([fallbackSub]);
            }
        }
    } catch (e) {
        console.warn('recordUserLoginOrRegister non-blocking warning:', e);
    }
};

// 12. Fetch All Subscriptions & Orders exclusively for Admin Utama
// Automatically syncs with auth.admin.listUsers() to guarantee 100% of registered emails are visible and mapped
export const fetchAdminData = async () => {
    if (!supabase) return { subscriptions: [], orders: [] };

    try {
        // 1. Fetch Auth Users (all registered accounts in Supabase Auth)
        let authUsers = [];
        try {
            if (supabase.auth?.admin?.listUsers) {
                const { data: authData, error: authErr } = await supabase.auth.admin.listUsers();
                if (!authErr && authData?.users) {
                    authUsers = authData.users;
                }
            }
        } catch (e) {
            console.warn('Could not list auth users directly:', e);
        }

        const authUserMap = new Map();
        authUsers.forEach(u => {
            if (u.id && u.email) {
                authUserMap.set(u.id, u.email.toLowerCase().trim());
            }
        });

        // 2. Fetch user_subscriptions and orders
        const [subRes, orderRes] = await Promise.all([
            supabase.from('user_subscriptions').select('*').order('updated_at', { ascending: false }),
            supabase.from('orders').select('*').order('created_at', { ascending: false })
        ]);

        const rawSubs = subRes.data || [];
        const rawOrders = orderRes.data || [];

        // Also map emails from orders if any
        rawOrders.forEach(ord => {
            if (ord.user_id && ord.user_email && !authUserMap.has(ord.user_id)) {
                authUserMap.set(ord.user_id, ord.user_email.toLowerCase().trim());
            }
        });

        // 3. Deduplicate user_subscriptions (pick active over free, or latest updated)
        const subsByUserId = new Map();
        const duplicateSubIdsToDelete = [];

        rawSubs.forEach(sub => {
            const uid = sub.user_id;
            if (!subsByUserId.has(uid)) {
                subsByUserId.set(uid, sub);
            } else {
                const existing = subsByUserId.get(uid);
                const isSubBetter = (sub.subscription_status === 'ACTIVE' && existing.subscription_status !== 'ACTIVE') ||
                    (new Date(sub.updated_at || 0) > new Date(existing.updated_at || 0));
                if (isSubBetter) {
                    duplicateSubIdsToDelete.push(existing.id);
                    subsByUserId.set(uid, sub);
                } else {
                    duplicateSubIdsToDelete.push(sub.id);
                }
            }
        });

        // Clean up duplicates in database asynchronously
        if (duplicateSubIdsToDelete.length > 0) {
            supabase.from('user_subscriptions').delete().in('id', duplicateSubIdsToDelete).then(() => {}).catch(() => {});
        }

        // 4. Update existing subscriptions missing email and backfill in background
        const finalSubs = [];
        for (const sub of subsByUserId.values()) {
            let email = sub.user_email;
            if ((!email || email !== authUserMap.get(sub.user_id)) && authUserMap.has(sub.user_id)) {
                email = authUserMap.get(sub.user_id);
                sub.user_email = email;
                // update in background
                supabase.from('user_subscriptions').update({ user_email: email }).eq('id', sub.id).catch(() => {});
            }
            finalSubs.push(sub);
        }

        // 5. If there are registered auth users that don't have a record in user_subscriptions yet, create and add them!
        const existingUserIds = new Set(finalSubs.map(s => s.user_id));
        for (const u of authUsers) {
            if (!existingUserIds.has(u.id)) {
                const email = (u.email || '').toLowerCase().trim();
                const isSuper = isSuperAdmin(email);
                const newSub = {
                    user_id: u.id,
                    user_email: email,
                    plan_code: isSuper ? 'PREMIUM_LIFETIME' : 'FREE',
                    subscription_status: isSuper ? 'ACTIVE' : 'FREE',
                    subscription_start: u.created_at || new Date().toISOString(),
                    subscription_end: null,
                    source: isSuper ? 'ADMIN_GRANTED' : 'PAID',
                    granted_by: isSuper ? 'SYSTEM' : null,
                    note: isSuper ? 'Admin Utama System Account' : 'Pengguna Terdaftar',
                    updated_at: u.created_at || new Date().toISOString()
                };

                // Insert into DB in background
                supabase.from('user_subscriptions').insert([newSub]).then(() => {}).catch(() => {});

                finalSubs.push(newSub);
                existingUserIds.add(u.id);
            }
        }

        // 6. Ensure orders also have email populated
        const finalOrders = rawOrders.map(order => {
            if (!order.user_email && authUserMap.has(order.user_id)) {
                const email = authUserMap.get(order.user_id);
                order.user_email = email;
                supabase.from('orders').update({ user_email: email }).eq('id', order.id).catch(() => {});
            }
            return order;
        });

        // Sort subscriptions: Super Admin first, then ACTIVE, then newest
        finalSubs.sort((a, b) => {
            const isSuperA = isSuperAdmin(a.user_email || a);
            const isSuperB = isSuperAdmin(b.user_email || b);
            if (isSuperA && !isSuperB) return -1;
            if (!isSuperA && isSuperB) return 1;
            if (a.subscription_status === 'ACTIVE' && b.subscription_status !== 'ACTIVE') return -1;
            if (b.subscription_status === 'ACTIVE' && a.subscription_status !== 'ACTIVE') return 1;
            return new Date(b.updated_at || b.subscription_start || 0) - new Date(a.updated_at || a.subscription_start || 0);
        });

        return {
            subscriptions: finalSubs,
            orders: finalOrders
        };
    } catch (err) {
        console.error('Error fetching admin data:', err);
        return { subscriptions: [], orders: [] };
    }
};
