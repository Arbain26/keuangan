import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Info } from 'lucide-react';

/**
 * Renders subscription grace period, expired-to-free, and hidden history range notices.
 */
export function PlanStatusBanners({ userSub, hiddenHistoryCount = 0, historyDays = null }) {
  return (
    <>
      {userSub?.in_grace_period && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-amber-900">
                Masa Tenggang Langganan ({userSub.grace_days_remaining} hari tersisa)
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Paket Anda telah kedaluwarsa. Perpanjang dalam {userSub.grace_days_remaining} hari sebelum akun kembali ke paket Free. Seluruh data Anda tetap aman.
              </p>
            </div>
          </div>
          <Link
            to="/pricing"
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold whitespace-nowrap self-start sm:self-center transition"
          >
            Perpanjang Paket
          </Link>
        </div>
      )}

      {userSub?.is_expired_reverted_to_free && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-blue-900">
                Paket berbayar Anda telah berakhir — akun kini menggunakan paket Free
              </p>
              <p className="text-xs text-blue-800 mt-0.5">
                Tidak ada data transaksi atau anggaran yang dihapus. Akses disesuaikan dengan batas paket Free hingga Anda mengaktifkan paket kembali.
              </p>
            </div>
          </div>
          <Link
            to="/pricing"
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap self-start sm:self-center transition"
          >
            Lihat Paket
          </Link>
        </div>
      )}

      {hiddenHistoryCount > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5 text-xs text-gray-700">
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              Menampilkan riwayat {historyDays} hari terakhir.{' '}
              <strong>{hiddenHistoryCount}</strong> transaksi lama tetap tersimpan aman —{' '}
              <Link to="/pricing" className="text-blue-600 font-bold hover:underline">
                tingkatkan paket
              </Link>{' '}
              untuk membuka seluruh riwayat.
            </span>
          </div>
        </div>
      )}
    </>
  );
}
