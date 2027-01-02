import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

const DISMISS_KEY = 'keuangan_pwa_dismissed';

/**
 * Mobile & desktop PWA install prompt banner.
 * Supports Chromium beforeinstallprompt and iOS Safari add-to-home instructions.
 */
export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosGuide, setShowIosGuide] = useState(() => {
    if (typeof window === 'undefined') return false;
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true;
    if (isStandalone) return false;
    const ua = window.navigator.userAgent || '';
    const isIos = /iphone|ipad|ipod/i.test(ua);
    const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    return isIos && isSafari;
  });
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true;
    if (isStandalone) return;

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  if (dismissed || (!deferredPrompt && !showIosGuide)) {
    return null;
  }

  return (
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
        {deferredPrompt ? (
          <>
            <p className="text-[11px] text-gray-600 dark:text-slate-300 mt-0.5 leading-snug">
              Akses lebih cepat dari layar utama HP Anda tanpa membuka browser.
            </p>
            <button
              type="button"
              onClick={handleInstall}
              className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install Aplikasi</span>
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
  );
}
