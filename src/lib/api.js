import { supabase } from './supabaseClient';

export const fetchTransactions = async () => {
    try {
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData?.user?.id;

        if (!userId) return [];

        // Ambil semua baris milik user dengan pagination agar tidak terpotong batas 1000 baris Supabase
        const pageSize = 1000;
        let allData = [];
        let from = 0;

        while (true) {
            const { data, error } = await supabase
                .from('transactions')
                .select('*')
                .eq('user_id', userId)
                .order('date', { ascending: false })
                .range(from, from + pageSize - 1);

            if (error) throw error;
            if (!data || data.length === 0) break;

            allData = allData.concat(data);
            if (data.length < pageSize) break;
            from += pageSize;
        }

        return allData;
    } catch (error) {
        console.error('Error fetching transactions:', error.message);
        throw error;
    }
};

export const createTransaction = async (transaction) => {
    try {
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData?.user?.id;
        
        if (!userId) throw new Error("User not authenticated");

        const transactionWithUser = {
            ...transaction,
            user_id: userId // Otomatis masukkan ID user
        };

        const { data, error } = await supabase
            .from('transactions')
            .insert([transactionWithUser])
            .select();

        if (error) throw error;
        return data[0];
    } catch (error) {
        console.error('Error creating transaction:', error.message);
        return null;
    }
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
    try {
        const { data, error } = await supabase
            .from('transactions')
            .update(updates)
            .eq('id', id)
            .select();

        if (error) throw error;
        return data[0];
    } catch (error) {
        console.error('Error updating transaction:', error.message);
        return null;
    }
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
