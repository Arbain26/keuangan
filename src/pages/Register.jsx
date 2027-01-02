import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useNavigate, Link } from 'react-router-dom';
import { recordUserLoginOrRegister } from '../utils/subscriptionEngine';
import {
  Lock,
  Mail,
  ArrowLeft,
  LayoutDashboard,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Moon,
  Sun,
} from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { usePageTitle } from '../hooks/usePageTitle';
import { useDarkMode } from '../hooks/useDarkMode';
import { GoogleAuthButton } from '../components/auth/GoogleAuthButton';
import { AuthPlanetGraphic } from '../components/auth/AuthPlanetGraphic';

const Register = () => {
  const { t } = useLanguage();
  const { isDark, toggleDarkMode } = useDarkMode();
  usePageTitle('auth.registerTitle');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const navigate = useNavigate();
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const translateAuthError = (msg) => {
    if (!msg) return t('errors.generic');
    const key = `errors.${msg}`;
    const translated = t(key);
    return translated !== key ? translated : msg;
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage('');

    if (password !== confirmPassword) {
      setError(t('auth.passwordMismatch'));
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError(t('auth.passwordTooShort'));
      setLoading(false);
      return;
    }

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (signUpError) {
        setError(translateAuthError(signUpError.message));
      } else {
        if (data?.user) {
          await recordUserLoginOrRegister(data.user);
        }
        setSuccessMessage(t('auth.registerSuccess'));
        redirectTimerRef.current = setTimeout(() => {
          navigate('/login');
        }, 1500);
      }
    } catch (err) {
      console.error('Register error:', err);
      setError(t('errors.network'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0b0d17] text-gray-900 dark:text-white flex flex-col items-center justify-center sm:p-4 relative overflow-hidden transition-colors duration-200">
      {/* Ambient Glow */}
      <div className="absolute top-[-15%] right-[-10%] w-[420px] h-[420px] bg-violet-600/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-15%] left-[-10%] w-[420px] h-[420px] bg-blue-600/15 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full sm:max-w-md min-h-screen sm:min-h-0 flex flex-col justify-between sm:justify-center relative z-10">
        <div className="flex-1 sm:flex-initial bg-white dark:bg-[#0f111d] sm:border border-gray-200 dark:border-white/10 sm:rounded-3xl px-6 py-7 sm:p-8 md:p-10 sm:shadow-2xl flex flex-col justify-between">
          <div>
            {/* Top Bar: Back + Theme Toggle */}
            <div className="flex items-center justify-between mb-6">
              <Link
                to="/"
                aria-label="Kembali ke Beranda"
                className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-[#171926] border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-700 dark:text-slate-200 hover:bg-gray-200 dark:hover:bg-[#222538] transition"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>

              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label={isDark ? 'Mode Terang' : 'Mode Gelap'}
                className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-[#171926] border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-700 dark:text-amber-300 hover:bg-gray-200 dark:hover:bg-[#222538] transition cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>

            {/* Header + 3D Planet Graphic */}
            <div className="flex items-center justify-between gap-3 mb-7">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white leading-tight">
                  Buat Akun
                  <br />
                  Baru!
                </h1>
                <p className="text-gray-500 dark:text-slate-400 text-xs sm:text-sm mt-2">
                  Mulai kelola keuangan dengan cerdas
                </p>
              </div>
              <AuthPlanetGraphic />
            </div>

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label htmlFor="reg-email" className="sr-only">
                  {t('auth.email')}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-violet-500 dark:text-violet-400" />
                  </div>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email aktif Anda"
                    className="block w-full pl-12 pr-4 bg-gray-50 dark:bg-[#171926] border border-gray-200 dark:border-white/10 rounded-2xl py-3.5 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500 outline-none transition text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="sr-only">
                  {t('auth.password')}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-violet-500 dark:text-violet-400" />
                  </div>
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('auth.passwordMinLength')}
                    className="block w-full pl-12 pr-12 bg-gray-50 dark:bg-[#171926] border border-gray-200 dark:border-white/10 rounded-2xl py-3.5 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500 outline-none transition text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 transition cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reg-confirm-password" className="sr-only">
                  {t('auth.confirmPassword')}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-violet-500 dark:text-violet-400" />
                  </div>
                  <input
                    id="reg-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t('auth.repeatPassword')}
                    className="block w-full pl-12 pr-4 bg-gray-50 dark:bg-[#171926] border border-gray-200 dark:border-white/10 rounded-2xl py-3.5 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500 outline-none transition text-sm"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
                  <p className="text-rose-600 dark:text-rose-300 text-xs font-medium">{error}</p>
                </div>
              )}

              {successMessage && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                  <p className="text-emerald-600 dark:text-emerald-300 text-xs font-medium">
                    {successMessage}
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !!successMessage}
                className="w-full py-4 px-4 mt-2 bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-600 hover:from-blue-600 hover:to-violet-700 text-white rounded-2xl font-bold text-sm transition transform active:scale-[0.98] shadow-lg shadow-indigo-500/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? t('processing') : 'Daftar Sekarang'}
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="flex-1 h-px bg-gray-200 dark:bg-white/10" />
              <span className="text-xs font-medium text-gray-400 dark:text-slate-500">
                atau lanjutkan dengan
              </span>
              <div className="flex-1 h-px bg-gray-200 dark:bg-white/10" />
            </div>

            <GoogleAuthButton
              redirectTo="/admin"
              label="Daftar dengan Google"
              onError={setError}
              disabled={loading || !!successMessage}
            />
          </div>

          <div className="mt-8 pt-5 border-t border-gray-100 dark:border-white/10 space-y-3 text-center">
            <p className="text-xs sm:text-sm text-gray-600 dark:text-slate-400">
              {t('auth.hasAccount')}{' '}
              <Link
                to="/login"
                className="font-bold text-violet-600 dark:text-violet-400 hover:underline transition"
              >
                Masuk di sini
              </Link>
            </p>
            <div className="flex items-center justify-center gap-3 text-xs">
              <Link
                to="/dashboard-publik"
                className="inline-flex items-center font-semibold text-blue-600 dark:text-blue-400 hover:underline transition"
              >
                <LayoutDashboard className="w-3.5 h-3.5 mr-1" />
                Laporan Keuangan
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default Register;
