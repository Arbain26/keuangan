import { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { recordUserLoginOrRegister } from '../utils/subscriptionEngine';
import { Lock, Mail, ArrowRight, LayoutDashboard, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { usePageTitle } from '../hooks/usePageTitle';
import { GoogleAuthButton } from '../components/auth/GoogleAuthButton';

const AdminLogin = () => {
    const { t } = useLanguage();
    usePageTitle('auth.loginButton');

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const rawRedirect = searchParams.get('redirect');
    const safeRedirect = rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
        ? rawRedirect
        : '/admin';

    const translateAuthError = (msg) => {
        if (!msg) return t('errors.generic');
        const key = `errors.${msg}`;
        const translated = t(key);
        return translated !== key ? translated : msg;
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const { data, error: signInError } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (signInError) {
                setError(translateAuthError(signInError.message));
                return;
            }

            if (data?.user) {
                await recordUserLoginOrRegister(data.user);
            }
            navigate(safeRedirect, { replace: true });
        } catch (err) {
            console.error('Login error:', err);
            setError(t('errors.network'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4 pt-16 pb-8 relative overflow-hidden">
            {/* Background Accents */}
            <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[120px] pointer-events-none"></div>
            <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none"></div>

            <div className="w-full max-w-md relative z-10">
                <div className="bg-white border border-gray-100 rounded-3xl p-6 sm:p-8 md:p-10 shadow-xl shadow-gray-200/50">
                    <div className="text-center mb-8">
                        <img src="/pwa-192x192.png" alt="Logo Keuangan" width="64" height="64" decoding="async" className="w-16 h-16 rounded-2xl mx-auto mb-6 shadow-lg shadow-blue-500/20 object-cover" />
                        <h2 className="text-3xl font-bold text-gray-900 mb-2 tracking-tight">{t('home.ctaLogin')}</h2>
                        <p className="text-gray-700 text-sm">{t('auth.loginSubtitle')}</p>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-6">
                        <div className="space-y-1.5">
                            <label htmlFor="login-email" className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">{t('auth.email')}</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Mail className="h-5 w-5 text-gray-500" />
                                </div>
                                <input
                                    id="login-email"
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="email@example.com"
                                    className="block w-full pl-11 pr-4 bg-gray-50 border border-gray-200 rounded-xl py-3.5 text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition text-sm"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="login-password" className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">{t('auth.password')}</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Lock className="h-5 w-5 text-gray-500" />
                                </div>
                                <input
                                    id="login-password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    className="block w-full pl-11 pr-11 bg-gray-50 border border-gray-200 rounded-xl py-3.5 text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition text-sm"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(prev => !prev)}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-500 hover:text-gray-800 transition"
                                >
                                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            </div>
                        </div>

                        {error && (
                            <div className="p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-3">
                                <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                                <p className="text-red-600 text-xs font-medium">{error}</p>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full flex justify-center items-center py-4 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition transform active:scale-95 shadow-lg shadow-blue-600/20 disabled:opacity-50 disabled:cursor-not-allowed group"
                        >
                            {loading ? t('processing') : t('auth.loginButton')}
                            {!loading && <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />}
                        </button>
                    </form>

                    <div className="my-5 flex items-center gap-3">
                        <div className="flex-1 h-px bg-gray-200" />
                        <span className="text-xs font-medium text-gray-500">atau</span>
                        <div className="flex-1 h-px bg-gray-200" />
                    </div>

                    <GoogleAuthButton
                        redirectTo={safeRedirect}
                        label="Masuk dengan Google"
                        onError={setError}
                        disabled={loading}
                    />

                    <div className="mt-8 pt-6 border-t border-gray-100 space-y-4 text-center">
                        <p className="text-sm text-gray-700">
                            {t('auth.noAccount')}{' '}
                            <Link to="/register" className="font-bold text-blue-600 hover:text-blue-700 transition">
                                {t('auth.registerNow')}
                            </Link>
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
                            <Link to="/" className="text-gray-600 hover:text-gray-900 transition font-medium">
                                ← {t('errors.backToHome')}
                            </Link>
                            <span className="text-gray-300">•</span>
                            <Link to="/dashboard-publik" className="inline-flex items-center font-bold text-blue-600 hover:text-blue-700 transition">
                                <LayoutDashboard className="w-3.5 h-3.5 mr-1" />
                                {t('auth.backToPublic')}
                            </Link>
                        </div>
                    </div>
                </div>

                <p className="text-center text-gray-600 text-xs mt-8">
                    {t('auth.copyright', { year: new Date().getFullYear() })}
                </p>
            </div>
        </main>
    );
};

export default AdminLogin;
