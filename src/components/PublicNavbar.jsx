import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, BarChart3, LogOut, LogIn, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '../hooks/useLanguage';
import LanguageSwitcher from './LanguageSwitcher';

export function PublicNavbar({ user = null, onLogout }) {
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [clickedHash, setClickedHash] = useState('');

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const activeHash = clickedHash || location.hash || '';
  const isDashboardPage = location.pathname === '/dashboard-publik';

  const navSections = [
    { id: 'features', label: t('home.navFeatures') },
    { id: 'how-it-works', label: t('home.navHowItWorks') },
    { id: 'pricing', label: t('home.navPricing') },
    { id: 'testimonials', label: t('home.navTestimonials') },
    { id: 'faq', label: t('home.navFaq') },
  ];

  const handleSectionClick = (id) => {
    setMobileMenuOpen(false);
    setClickedHash(`#${id}`);
    if (location.pathname === '/') {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(`/#${id}`);
    }
  };

  const dashboardLabel = user ? t('public.myDashboard') : t('public.demoNav');

  return (
    <nav className={`fixed w-full z-50 transition-all duration-300 ${scrolled ? 'bg-white/95 backdrop-blur-md border-b border-gray-200/80 shadow-xs' : 'bg-white/90 backdrop-blur-xs border-b border-gray-100'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <img
              src="/logo.jpg"
              alt="Logo Keuangan"
              width="36"
              height="36"
              className="w-9 h-9 rounded-xl object-cover ring-1 ring-gray-200 shadow-xs group-hover:scale-105 transition-transform"
            />
            <span className="text-lg sm:text-xl font-bold tracking-tight text-gray-900">
              {t('appName')}
            </span>
          </Link>

          {/* Desktop Menu */}
          <div className="hidden lg:flex items-center gap-5">
            {navSections.map((item) => {
              const isActive = location.pathname === '/' && activeHash === `#${item.id}`;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSectionClick(item.id)}
                  className={`text-sm font-medium transition-colors cursor-pointer ${
                    isActive ? 'text-blue-600 font-semibold' : 'text-gray-600 hover:text-blue-600'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            <Link
              to="/dashboard-publik"
              className={`text-sm font-semibold transition-colors flex items-center gap-1.5 px-3 py-1.5 rounded-xl border ${
                isDashboardPage
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'text-blue-600 bg-blue-50/80 hover:bg-blue-100/80 border-blue-200/80'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>{dashboardLabel}</span>
            </Link>
          </div>

          {/* Desktop Right Actions */}
          <div className="hidden lg:flex items-center gap-2.5">
            <LanguageSwitcher variant="header" />
            {user ? (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-700 hover:text-rose-600 border border-gray-300 hover:border-rose-300 bg-white hover:bg-rose-50/50 px-4 py-2 rounded-xl transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('public.logout')}</span>
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-gray-700 hover:text-gray-900 text-sm font-medium px-3.5 py-2 rounded-xl hover:bg-gray-100 transition"
                >
                  {t('home.login')}
                </Link>
                <Link
                  to="/register"
                  className="text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5"
                >
                  <span>{t('home.register')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Hamburger */}
          <div className="flex items-center gap-2 lg:hidden">
            <LanguageSwitcher variant="minimal" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-gray-600 hover:text-gray-900 rounded-lg hover:bg-gray-100 transition cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-white border-t border-gray-200 shadow-lg"
          >
            <div className="px-4 py-4 space-y-1.5">
              {navSections.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSectionClick(item.id)}
                  className="block w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 rounded-lg transition font-medium"
                >
                  {item.label}
                </button>
              ))}
              <Link
                to="/dashboard-publik"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2 w-full px-4 py-2.5 rounded-lg text-sm font-semibold transition ${
                  isDashboardPage ? 'bg-blue-600 text-white' : 'text-blue-600 bg-blue-50'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>{dashboardLabel}</span>
              </Link>

              <div className="pt-3 mt-2 border-t border-gray-100 flex flex-col gap-2">
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (onLogout) onLogout();
                    }}
                    className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t('public.logout')}</span>
                  </button>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 rounded-lg font-medium border border-gray-200"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{t('home.login')}</span>
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block text-center px-4 py-2.5 text-sm bg-blue-600 text-white font-semibold rounded-lg shadow-xs"
                    >
                      {t('home.register')}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
