import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import { PwaInstallPrompt } from './components/PwaInstallPrompt';
import { supabase } from './lib/supabaseClient';
import { useLanguage } from './hooks/useLanguage';
import { usePageTitle } from './hooks/usePageTitle';
import {
  isChunkLoadError,
  shouldAttemptChunkReload,
  clearChunkReloadMark,
  reloadPreservingUrl,
  cleanReloadParam,
} from './utils/chunkRetry';

// Helper to auto-retry dynamic import once if a new deploy replaces chunk hashes
const lazyWithRetry = (componentImport) =>
  lazy(async () => {
    try {
      const component = await componentImport();
      clearChunkReloadMark();
      return component;
    } catch (error) {
      if (isChunkLoadError(error) && shouldAttemptChunkReload()) {
        reloadPreservingUrl();
        return new Promise((_resolve, reject) => {
          setTimeout(() => reject(error), 5000);
        });
      }
      throw error;
    }
  });

const HomePage = lazyWithRetry(() => import('./pages/HomePage'));
const PublicDashboard = lazyWithRetry(() => import('./pages/PublicDashboard'));
const AdminDashboard = lazyWithRetry(() => import('./pages/AdminDashboard'));
const AdminLogin = lazyWithRetry(() => import('./pages/AdminLogin'));
const Register = lazyWithRetry(() => import('./pages/Register'));
const PricingPage = lazyWithRetry(() => import('./pages/PricingPage'));
const UserOrdersPage = lazyWithRetry(() => import('./pages/UserOrdersPage'));

const LoadingFallback = () => {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen flex flex-col items-center justify-center bg-gray-50 text-gray-700"
    >
      <div
        aria-hidden="true"
        className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3"
      ></div>
      <p className="text-xs font-semibold tracking-wider text-gray-500 uppercase">{t('loadingPage')}</p>
    </div>
  );
};

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return null;
};

const ConfigErrorPage = () => {
  const { t } = useLanguage();
  usePageTitle('errors.configIncomplete');

  return (
    <main className="relative flex items-center justify-center min-h-screen bg-gray-50 p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-md border-l-4 border-red-500">
        <h1 className="text-xl font-bold text-red-600 mb-4">{t('errors.configIncomplete')}</h1>
        <p className="text-gray-700 mb-4">{t('errors.configDesc')}</p>
        {import.meta.env.DEV && (
          <>
            <div className="bg-gray-100 p-4 rounded text-sm text-gray-800 font-mono mb-4">
              VITE_SUPABASE_URL<br />
              VITE_SUPABASE_ANON_KEY
            </div>
            <p className="text-gray-600 text-sm">{t('errors.configHint')}</p>
            <p className="text-gray-500 text-xs mt-4">{t('errors.configRestart')}</p>
          </>
        )}
      </div>
    </main>
  );
};

const NotFoundPage = () => {
  const { t } = useLanguage();
  usePageTitle('errors.notFound');

  return (
    <div className="relative min-h-screen bg-white text-gray-800 flex flex-col items-center justify-center p-6 text-center">
      <h1 className="text-7xl font-extrabold text-blue-600 mb-3 tracking-tight">404</h1>
      <h2 className="text-2xl font-bold text-gray-900 mb-2">{t('errors.notFound')}</h2>
      <p className="text-gray-500 max-w-sm mb-6 text-sm">{t('errors.notFoundDesc')}</p>
      <Link
        to="/"
        className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition shadow-sm"
      >
        {t('errors.backToHome')}
      </Link>
    </div>
  );
};

const AppRoutes = () => {
  const location = useLocation();

  useEffect(() => {
    cleanReloadParam();
  }, []);

  return (
    <>
      <ScrollToTop />
      <ErrorBoundary resetKey={location.pathname}>
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/dashboard-publik" element={<PublicDashboard />} />
            <Route path="/login" element={<AdminLogin />} />
            <Route path="/register" element={<Register />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/premium" element={<Navigate to="/pricing" replace />} />
            <Route
              path="/my-orders"
              element={
                <ProtectedRoute>
                  <UserOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </>
  );
};

function App() {
  if (!supabase) {
    return (
      <ErrorBoundary>
        <ConfigErrorPage />
      </ErrorBoundary>
    );
  }

  return (
    <Router>
      <div className="min-h-screen bg-white text-gray-900 font-sans">
        <AppRoutes />
        <PwaInstallPrompt />
      </div>
    </Router>
  );
}

export default App;
