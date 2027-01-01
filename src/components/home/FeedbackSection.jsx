import { useEffect, useState } from 'react';
import { Star, Send, MessageSquarePlus, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { fetchUserFeedback, submitUserFeedback, deleteUserFeedback } from '../../lib/feedbackApi';
import { supabase } from '../../lib/supabaseClient';
import { isSuperAdmin } from '../../utils/subscriptionEngine';

/**
 * Interactive visitor feedback & star rating section for HomePage.
 */
export function FeedbackSection() {
  const [feedbackList, setFeedbackList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [statusNotice, setStatusNotice] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      const [items, authRes] = await Promise.all([
        fetchUserFeedback(9),
        supabase ? supabase.auth.getUser().catch(() => ({ data: { user: null } })) : Promise.resolve({ data: { user: null } }),
      ]);
      if (active) {
        setFeedbackList(items);
        setIsAdmin(isSuperAdmin(authRes?.data?.user?.email));
        setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const averageRating =
    feedbackList.length > 0
      ? (feedbackList.reduce((sum, item) => sum + (Number(item.rating) || 0), 0) / feedbackList.length).toFixed(1)
      : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusNotice(null);
    setIsSubmitting(true);

    try {
      const created = await submitUserFeedback({ name, role, rating, message });
      setFeedbackList((prev) => [created, ...prev].slice(0, 9));
      setName('');
      setRole('');
      setRating(5);
      setMessage('');
      setStatusNotice({
        type: 'success',
        text: 'Terima kasih! Masukan, saran, dan rating Anda berhasil dikirim.',
      });
    } catch (err) {
      setStatusNotice({
        type: 'error',
        text: err?.message || 'Gagal mengirim masukan. Silakan coba lagi.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!isAdmin) return;
    if (!window.confirm('Hapus masukan dan saran ini?')) return;
    setDeletingId(id);
    setStatusNotice(null);
    try {
      await deleteUserFeedback(id);
      setFeedbackList((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setStatusNotice({
        type: 'error',
        text: err?.message || 'Gagal menghapus masukan.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const activeStarValue = hoverRating || rating;

  return (
    <section id="testimonials" className="scroll-mt-20 py-20 md:py-28 border-t border-gray-100 bg-gray-50/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <span className="inline-block px-4 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold tracking-wider uppercase mb-4">
            MASUKAN &amp; SARAN
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight mb-3">
            Masukan, Saran &amp; Rating Pengguna
          </h2>
          <p className="text-gray-600 text-sm md:text-base max-w-2xl mx-auto">
            Bagikan pengalaman, saran perbaikan, atau rating bintang Anda untuk membantu kami mengembangkan Keuangan menjadi lebih baik.
          </p>

          {averageRating && (
            <div className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-full bg-white border border-gray-200 shadow-sm text-xs font-bold text-gray-800">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden="true" />
              <span>{averageRating} / 5.0</span>
              <span className="text-gray-400">•</span>
              <span className="text-gray-600 font-medium">{feedbackList.length} masukan pengguna</span>
            </div>
          )}
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Submission Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-white rounded-3xl border border-gray-200 p-6 sm:p-7 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2.5 pb-2 border-b border-gray-100">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <MessageSquarePlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Tulis Masukan &amp; Saran</h3>
                <p className="text-xs text-gray-500">Terbuka untuk seluruh pengunjung website</p>
              </div>
            </div>

            {/* Interactive Star Rating */}
            <div>
              <span className="block text-xs font-bold text-gray-700 mb-2">
                Beri Rating Bintang ({rating}/5)
              </span>
              <div
                className="inline-flex items-center gap-1.5 bg-amber-50/60 border border-amber-200/70 px-3.5 py-2 rounded-xl"
                role="radiogroup"
                aria-label="Rating bintang"
              >
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const filled = starVal <= activeStarValue;
                  return (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setRating(starVal)}
                      onMouseEnter={() => setHoverRating(starVal)}
                      onMouseLeave={() => setHoverRating(0)}
                      aria-label={`Beri ${starVal} bintang`}
                      aria-pressed={rating === starVal}
                      className="p-0.5 transition-transform hover:scale-110 focus:outline-none"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          filled ? 'fill-amber-400 text-amber-400' : 'text-gray-300'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="feedback-name" className="block text-xs font-bold text-gray-700 mb-1">
                  Nama <span className="text-rose-500">*</span>
                </label>
                <input
                  id="feedback-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama Anda"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label htmlFor="feedback-role" className="block text-xs font-bold text-gray-700 mb-1">
                  Profesi / Peran (Opsional)
                </label>
                <input
                  id="feedback-role"
                  type="text"
                  maxLength={60}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Contoh: Mahasiswa / UMKM"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="feedback-message" className="block text-xs font-bold text-gray-700 mb-1">
                Masukan &amp; Saran <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="feedback-message"
                rows={4}
                required
                minLength={5}
                maxLength={600}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tuliskan pendapat, kendala, atau fitur yang Anda harapkan..."
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            {statusNotice && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
                  statusNotice.type === 'success'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {statusNotice.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{statusNotice.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Mengirim...' : 'Kirim Masukan & Rating'}</span>
            </button>
          </form>

          {/* Submitted Feedback List */}
          <div className="lg:col-span-7">
            {isLoading ? (
              <div className="grid sm:grid-cols-2 gap-4">
                {[1, 2].map((n) => (
                  <div key={n} className="h-40 rounded-2xl bg-white border border-gray-200 animate-pulse p-6" />
                ))}
              </div>
            ) : feedbackList.length === 0 ? (
              <div className="bg-white rounded-3xl border border-dashed border-gray-300 p-10 text-center">
                <Star className="w-10 h-10 text-amber-400 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-gray-900 mb-1">Belum ada masukan pengguna</h4>
                <p className="text-xs text-gray-500">
                  Jadilah yang pertama memberikan masukan, saran, dan rating bintang melalui formulir di samping!
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {feedbackList.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 rounded-2xl border border-gray-200 bg-white shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex gap-0.5" aria-label={`Rating ${item.rating} dari 5 bintang`}>
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={`w-4 h-4 ${
                                idx < (Number(item.rating) || 0)
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-gray-200'
                              }`}
                            />
                          ))}
                        </div>
                        {item.created_at && (
                          <span className="text-[10px] text-gray-400">
                            {new Date(item.created_at).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        )}
                      </div>

                      <p className="text-gray-700 text-xs sm:text-sm leading-relaxed mb-4">
                        &ldquo;{item.message}&rdquo;
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-gray-100">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-xs shrink-0">
                          {String(item.name || 'P').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-gray-900 font-semibold text-xs truncate">{item.name}</p>
                          <p className="text-gray-500 text-[11px] truncate">{item.role || 'Pengguna'}</p>
                        </div>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          disabled={deletingId === item.id}
                          title="Hapus masukan ini"
                          aria-label={`Hapus masukan dari ${item.name}`}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition disabled:opacity-50 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
