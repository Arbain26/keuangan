import { supabase } from './supabaseClient';

export const fetchPlatformStats = async () => {
    const emptyStats = {
        totalUsers: 0,
        totalTransactions: 0,
        totalFeedback: 0,
        avgRating: 0,
        satisfactionPct: 0,
    };

    try {
        if (supabase) {
            const { data, error } = await supabase.rpc('get_public_platform_stats');
            if (!error && data) {
                return {
                    totalUsers: Number(data.total_users) || 0,
                    totalTransactions: Number(data.total_transactions) || 0,
                    totalFeedback: Number(data.total_feedback) || 0,
                    avgRating: Number(data.avg_rating) || 0,
                    satisfactionPct: Number(data.satisfaction_pct) || 0,
                };
            }
        }
    } catch {
        // Fallback below
    }

    return emptyStats;
};

export const fetchPublicTransactions = async () => {
    try {
        if (!supabase) return [];
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData?.user?.id;

        // Privasi ketat: pengunjung yang belum login tidak boleh melihat transaksi user mana pun
        if (!userId) {
            return [];
        }

        const { data, error } = await supabase
            .from('transactions')
            .select('*')
            .eq('user_id', userId)
            .order('date', { ascending: false });

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching public transactions:', error.message);
        return [];
    }
};

export const fetchTransactions = async () => {
    try {
        if (!supabase) return [];
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData?.user?.id;

        // Jika belum login, kembalikan array kosong agar data user lain tidak pernah bocor
        if (!userId) {
            return [];
        }

        const { data, error } = await supabase
            .from('transactions')
            .select('*')
            .eq('user_id', userId) // Filter hanya milik user ini
            .order('date', { ascending: false });

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching transactions:', error.message);
        return [];
    }
};

export const createTransaction = async (transaction) => {
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData?.user?.id;

    if (!userId) throw new Error("User not authenticated");

    const transactionWithUser = {
        ...transaction,
        user_id: userId
    };

    const { data, error } = await supabase
        .from('transactions')
        .insert([transactionWithUser])
        .select();

    if (error) {
        console.error('Error creating transaction:', error.message);
        throw error;
    }
    return data?.[0] || null;
};

export const createBulkTransactions = async (transactions) => {
    try {
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData?.user?.id;
        
        if (!userId) throw new Error("User not authenticated");
        if (!Array.isArray(transactions) || transactions.length === 0) return [];

        const transactionsWithUser = transactions.map(t => ({
            ...t,
            user_id: userId
        }));

        const { data, error } = await supabase
            .from('transactions')
            .insert(transactionsWithUser)
            .select();

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error creating bulk transactions:', error.message);
        throw error;
    }
};

export const deleteTransaction = async (id) => {
    try {
        const { error } = await supabase
            .from('transactions')
            .delete()
            .eq('id', id);

        if (error) throw error;
        return true;
    } catch (error) {
        console.error('Error deleting transaction:', error.message);
        return false;
    }
};

export const updateTransaction = async (id, updates) => {
    const { data, error } = await supabase
        .from('transactions')
        .update(updates)
        .eq('id', id)
        .select();

    if (error) {
        console.error('Error updating transaction:', error.message);
        throw error;
    }
    return data?.[0] || null;
};

export const deleteAllTransactions = async () => {
    try {
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData?.user?.id;
        
        if (!userId) throw new Error("User not authenticated");

        const { error } = await supabase
            .from('transactions')
            .delete()
            .eq('user_id', userId);

        if (error) throw error;
        return true;
    } catch (error) {
        console.error('Error deleting all transactions:', error.message);
        return false;
    }
};
