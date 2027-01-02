import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Menu, X, Moon, Sun, Download } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDarkMode } from '../../hooks/useDarkMode';
import { usePwaInstall } from '../../hooks/usePwaInstall';

/**
 * Shared navigation bar for all public pages (HomePage, PublicDashboard, PricingPage).
 */
export function PublicNavbar({ user = null }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isDark, toggleDarkMode } = useDarkMode();
  const { isStandalone, triggerInstall } = usePwaInstall();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSectionLink = (sectionId) => {
    setMobileMenuOpen(false);
    if (location.pathname === '/') {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(`/#${sectionId}`);
    }
  };

  const isPublicDashboard = location.pathname === '/dashboard-publik';
  const isPricing = location.pathname === '/pricing';

  return (
    <nav
      className={cn(
        'fixed top-0 left-0 w-full z-50 transition-all duration-300 border-b',
        scrolled
          ? 'bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-gray-200/80 dark:border-slate-800 shadow-sm'
          : 'bg-white/85 dark:bg-slate-950/85 backdrop-blur-sm border-gray-100 dark:border-slate-800'
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center gap-4">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <img
              src="/pwa-192x192.png"
              alt="Logo Keuangan"
              width="36"
              height="36"
              decoding="async"
              className="w-9 h-9 rounded-xl object-cover ring-1 ring-gray-200 shadow-sm group-hover:scale-105 transition-transform"
            />
            <span className="text-lg sm:text-xl font-bold tracking-tight text-gray-900 dark:text-white">
              Keuangan
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-5 xl:gap-6">
            <Link
              to="/"
              className={cn(
                'text-sm font-medium transition-colors whitespace-nowrap',
                location.pathname === '/' ? 'text-blue-600 font-semibold' : 'text-gray-600 hover:text-blue-600'
              )}
            >
              Beranda
            </Link>
            <button
              type="button"
              onClick={() => handleSectionLink('features')}
              className="text-gray-600 hover:text-blue-600 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Fitur
            </button>
            <Link
              to="/pricing"
              className={cn(
                'text-sm font-medium transition-colors whitespace-nowrap',
                isPricing ? 'text-blue-600 font-semibold' : 'text-gray-600 hover:text-blue-600'
              )}
            >
              Harga
            </Link>
            <button
              type="button"
              onClick={() => handleSectionLink('testimonials')}
              className="text-gray-600 hover:text-blue-600 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Masukan &amp; Saran
            </button>
            <Link
              to="/dashboard-publik"
              className={cn(
                'text-sm font-medium transition-colors whitespace-nowrap',
                isPublicDashboard ? 'text-blue-600 font-semibold' : 'text-gray-600 hover:text-blue-600'
              )}
            >
              Laporan Keuangan
            </Link>
          </div>

          {/* Desktop CTA */}
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            {!isStandalone && (
              <button
                type="button"
                onClick={triggerInstall}
                title="Download & Install Aplikasi (PWA)"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-bold transition cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download App</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
              className="p-2 rounded-xl border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-amber-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {user ? (
              <Link
                to="/admin"
                className="text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 px-5 py-2 rounded-xl shadow-sm transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                Dashboard Saya
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-gray-700 hover:text-gray-900 text-sm font-medium px-4 py-2 rounded-xl hover:bg-gray-100 transition-all whitespace-nowrap"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 px-5 py-2 rounded-xl shadow-sm hover:shadow transition-all inline-flex items-center gap-1.5 active:scale-[0.98] whitespace-nowrap"
                >
                  Daftar Gratis
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Actions */}
          <div className="flex items-center gap-1.5 lg:hidden">
            {!isStandalone && (
              <button
                type="button"
                onClick={triggerInstall}
                aria-label="Download Aplikasi"
                title="Download Aplikasi"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>App</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
              className="p-2 rounded-lg text-gray-600 dark:text-amber-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition"
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="p-2 text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white dark:bg-slate-950 border-t border-gray-200 dark:border-slate-800 shadow-lg max-h-[calc(100vh-4rem)] overflow-y-auto">
          <div className="px-4 py-4 space-y-1.5">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-left px-4 py-2.5 text-gray-700 hover:bg-gray-50 rounded-lg transition font-medium text-sm"
            >
              Beranda
            </Link>
            <button
              type="button"
              onClick={() => handleSectionLink('features')}
              className="block w-full text-left px-4 py-2.5 text-gray-700 hover:bg-gray-50 rounded-lg transition font-medium text-sm"
            >
              Fitur
            </button>
            <Link
              to="/pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-left px-4 py-2.5 text-gray-700 hover:bg-gray-50 rounded-lg transition font-medium text-sm"
            >
              Harga
            </Link>
            <button
              type="button"
              onClick={() => handleSectionLink('testimonials')}
              className="block w-full text-left px-4 py-2.5 text-gray-700 hover:bg-gray-50 rounded-lg transition font-medium text-sm"
            >
              Masukan &amp; Saran
            </button>
            <Link
              to="/dashboard-publik"
              onClick={() => setMobileMenuOpen(false)}
              className={cn(
                'block w-full text-left px-4 py-2.5 hover:bg-gray-50 rounded-lg transition font-medium text-sm',
                isPublicDashboard ? 'text-blue-600 font-semibold' : 'text-gray-700'
              )}
            >
              Laporan Keuangan
            </Link>

            <div className="pt-3 mt-2 border-t border-gray-100 flex flex-col gap-2">
              {!isStandalone && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    triggerInstall();
                  }}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold text-sm transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Aplikasi (PWA)</span>
                </button>
              )}
              {user ? (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-center px-4 py-2.5 bg-blue-600 text-white font-semibold rounded-lg shadow-sm text-sm"
                >
                  Dashboard Saya
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-center px-4 py-2.5 text-gray-700 hover:bg-gray-50 rounded-lg font-medium border border-gray-200 text-sm"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-center px-4 py-2.5 bg-blue-600 text-white font-semibold rounded-lg shadow-sm text-sm"
                  >
                    Daftar Gratis
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
