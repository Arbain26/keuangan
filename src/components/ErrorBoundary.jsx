import React from 'react';
import { LanguageContext } from '../context/languageContextInstance';
import {
  isChunkLoadError,
  shouldAttemptChunkReload,
  reloadPreservingUrl,
  clearChunkReloadMark,
} from '../utils/chunkRetry';

class ErrorBoundary extends React.Component {
  static contextType = LanguageContext;

  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);

    // Auto-reload once when a new deploy invalidates lazy chunk hashes
    if (isChunkLoadError(error) && shouldAttemptChunkReload()) {
      reloadPreservingUrl();
    }
  }

  render() {
    if (this.state.hasError) {
      const isChunkError = isChunkLoadError(this.state.error);
      const t = this.context?.t;

      return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-white text-gray-800 p-8 text-center">
          <h2 className="text-2xl font-bold mb-2 text-gray-900">
            {isChunkError
              ? (t ? t('errors.newVersionTitle') : 'Versi Baru Aplikasi Tersedia')
              : (t ? t('errors.crashTitle') : 'Terjadi Kesalahan (Crash)')}
          </h2>
          <p className="mb-4 text-gray-600 text-sm max-w-md">
            {isChunkError
              ? (t ? t('errors.newVersionDesc') : 'Aplikasi telah diperbarui ke versi terbaru di server. Halaman sedang dimuat ulang secara otomatis...')
              : (t ? t('errors.crashDesc') : 'Sistem mengalami kesalahan saat memuat komponen ini.')}
          </p>
          {!isChunkError && (
            <pre className="bg-gray-100 p-4 text-xs overflow-auto max-w-full rounded-xl border border-gray-200 text-left mb-4 text-gray-700 whitespace-pre-wrap break-words">
              {this.state.error?.toString()}
            </pre>
          )}
          <button
            type="button"
            onClick={async () => {
              clearChunkReloadMark();
              if ('caches' in window) {
                try {
                  const names = await caches.keys();
                  await Promise.all(names.map((name) => caches.delete(name)));
                } catch { /* ignore cache delete error */ }
              }
              reloadPreservingUrl();
            }}
            className="mt-4 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition active:scale-95"
          >
            {t ? t('errors.reloadButton') : 'Muat Ulang Halaman Versi Terbaru'}
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
