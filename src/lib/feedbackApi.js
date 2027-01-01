import { supabase } from './supabaseClient';

const LOCAL_FEEDBACK_KEY = 'keuangan_public_feedback';

function readLocalFeedback() {
  try {
    const raw = localStorage.getItem(LOCAL_FEEDBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalFeedback(items) {
  try {
    localStorage.setItem(LOCAL_FEEDBACK_KEY, JSON.stringify(items.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchUserFeedback(limit = 12) {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('user_feedback')
        .select('id, name, role, rating, message, created_at')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (!error && Array.isArray(data)) {
        return data;
      }
    } catch {
      // Fallback to local cache below
    }
  }

  return readLocalFeedback().slice(0, limit);
}

export async function submitUserFeedback({ name, role = '', rating, message }) {
  const cleanName = String(name || '').trim();
  const cleanRole = String(role || '').trim();
  const cleanMessage = String(message || '').trim();
  const numericRating = Number(rating);

  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new Error('Nama harus diisi (2–80 karakter).');
  }
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    throw new Error('Silakan pilih rating 1 sampai 5 bintang.');
  }
  if (cleanMessage.length < 5 || cleanMessage.length > 600) {
    throw new Error('Masukan dan saran minimal 5 karakter (maks 600 karakter).');
  }

  const payload = {
    name: cleanName,
    role: cleanRole || 'Pengguna',
    rating: numericRating,
    message: cleanMessage,
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('user_feedback')
      .insert([payload])
      .select('id, name, role, rating, message, created_at')
      .single();

    if (!error && data) {
      return data;
    }
    if (error && !/does not exist|relation/i.test(error.message || '')) {
      throw new Error(error.message || 'Gagal mengirim masukan.');
    }
  }

  const fallbackItem = {
    id: `local-${Date.now()}`,
    ...payload,
    created_at: new Date().toISOString(),
  };
  const existing = readLocalFeedback();
  writeLocalFeedback([fallbackItem, ...existing]);
  return fallbackItem;
}

export async function deleteUserFeedback(id) {
  if (!id) {
    throw new Error('ID masukan tidak valid.');
  }

  if (supabase && !String(id).startsWith('local-')) {
    const { error } = await supabase
      .from('user_feedback')
      .delete()
      .eq('id', id);

    if (error) {
      throw new Error(error.message || 'Gagal menghapus masukan.');
    }
  }

  const remaining = readLocalFeedback().filter((item) => item.id !== id);
  writeLocalFeedback(remaining);
  return true;
}
