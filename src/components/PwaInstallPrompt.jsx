import { useState } from 'react';
import { Download, Share, X, MoreVertical, MonitorSmartphone, CheckCircle2 } from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';

const DISMISS_KEY = 'keuangan_pwa_dismissed';

/**
 * Global PWA floating install banner + fallback installation modal
 * triggered when clicking any "Download Aplikasi" button on public pages.
 */
export function PwaInstallPrompt() {
  const {
    canPromptNatively,
    isStandalone,
    isIos,
    showGuideModal,
    triggerInstall,
    closeGuideModal,
  } = usePwaInstall();

  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const showFloatingBanner = !isStandalone && !dismissed && (canPromptNatively || isIos);

  return (
    <>
      {showFloatingBanner && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-50 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-2xl shadow-xl p-4 flex items-start gap-3">
          <img
            src="/pwa-192x192.png"
            alt="Keuangan"
            className="w-11 h-11 rounded-xl object-cover shrink-0 ring-1 ring-gray-200 dark:ring-slate-700"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-extrabold text-gray-900 dark:text-white">
                Pasang Aplikasi Keuangan
              </p>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Tutup banner instalasi"
                className="text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 p-0.5 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {canPromptNatively ? (
              <>
                <p className="text-[11px] text-gray-600 dark:text-slate-300 mt-0.5 leading-snug">
                  Akses lebih cepat langsung dari layar utama HP atau komputer Anda.
                </p>
                <button
                  type="button"
                  onClick={triggerInstall}
                  className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Sekarang</span>
                </button>
              </>
            ) : (
              <p className="text-[11px] text-gray-600 dark:text-slate-300 mt-1 leading-snug flex flex-wrap items-center gap-1">
                Ketuk ikon <Share className="w-3.5 h-3.5 inline text-blue-600" /> lalu pilih{' '}
                <strong>Tambah ke Layar Utama</strong>.
              </p>
            )}
          </div>
        </div>
      )}

      {showGuideModal && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeGuideModal}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-2xl shadow-2xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Keuangan"
                  className="w-12 h-12 rounded-xl object-cover ring-1 ring-gray-200 dark:ring-slate-700"
                />
                <div>
                  <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                    {isStandalone ? 'Aplikasi Sudah Terpasang' : 'Pasang Aplikasi Keuangan (PWA)'}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-slate-400">
                    Ringan, cepat, tanpa lewat App Store / Play Store
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeGuideModal}
                aria-label="Tutup panduan instalasi"
                className="text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isStandalone ? (
              <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Aplikasi Keuangan sudah terpasang di perangkat Anda.</span>
              </div>
            ) : isIos ? (
              <div className="space-y-3 text-xs text-gray-700 dark:text-slate-300">
                <p className="font-semibold text-gray-900 dark:text-white">
                  Cara pasang di iPhone / iPad (Safari):
                </p>
                <ol className="list-decimal list-inside space-y-2 leading-relaxed">
                  <li>
                    Ketuk tombol <strong>Bagikan</strong>{' '}
                    <Share className="w-3.5 h-3.5 inline text-blue-600 mx-0.5" /> di bagian bawah browser Safari.
                  </li>
                  <li>
                    Gulir ke bawah lalu pilih <strong>Tambah ke Layar Utama</strong> (<em>Add to Home Screen</em>).
                  </li>
                  <li>
                    Ketuk <strong>Tambah</strong> di pojok kanan atas.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-gray-700 dark:text-slate-300">
                <p className="font-semibold text-gray-900 dark:text-white">
                  Cara pasang langsung dari browser Anda:
                </p>
                <ol className="list-decimal list-inside space-y-2 leading-relaxed">
                  <li>
                    Di HP Android (Chrome): ketuk menu{' '}
                    <MoreVertical className="w-3.5 h-3.5 inline text-blue-600" /> di pojok kanan atas, lalu pilih{' '}
                    <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.
                  </li>
                  <li>
                    Di Laptop/PC (Chrome / Edge): klik ikon{' '}
                    <MonitorSmartphone className="w-3.5 h-3.5 inline text-blue-600 mx-0.5" />{' '}
                    <strong>Instal Keuangan</strong> di sebelah kanan kolom alamat (URL).
                  </li>
                </ol>
                <p className="text-[11px] text-gray-500 dark:text-slate-400 pt-1">
                  Catatan: Jika aplikasi sudah terpasang sebelumnya, Anda dapat membukanya langsung dari layar utama atau menu aplikasi perangkat Anda.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={closeGuideModal}
              className="mt-5 w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
