import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import {
  ArrowRight, BarChart3, Shield, Zap, TrendingUp, PieChart,
  Wallet, CheckCircle, Star, ChevronRight,
  Sparkles, Receipt, Users, Globe, Lock, Smartphone, Download
} from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { FeedbackSection } from '../components/home/FeedbackSection';
import { MobilePwaHero } from '../components/home/MobilePwaHero';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { fetchTransactions, fetchPlatformStats } from '../lib/api';
import { calculateStats } from '../utils/calculations';
import { normalizeCategory, capitalizeText } from '../utils/format';
import { supabase } from '../lib/supabaseClient';
import { useLanguage } from '../hooks/useLanguage';
import { usePageTitle } from '../hooks/usePageTitle';
import { PLANS_CONFIG, PLAN_CODES } from '../config/plans.config';

// ─── Animated Counter ────────────────────────────────────
const AnimatedCounter = ({ end, suffix = '', prefix = '', duration = 2000, lang = 'id' }) => {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-50px' });
  const hasDecimal = end % 1 !== 0;

  useEffect(() => {
    if (!isInView || !end || end <= 0) return;
    let start = 0;
    const step = end / (duration / 16);
    const timer = setInterval(() => {
      start += step;
      if (start >= end) {
        setCount(end);
        clearInterval(timer);
      } else {
        setCount(hasDecimal ? Number(start.toFixed(1)) : Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [isInView, end, duration, hasDecimal]);

  const displayVal = !end || end <= 0 ? 0 : count;

  return (
    <span ref={ref}>
      {prefix}{displayVal.toLocaleString(lang === 'en' ? 'en-US' : 'id-ID')}{suffix}
    </span>
  );
};

// ─── Section Wrapper ────────────────────────────────────
const Section = ({ children, className = '', id }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });
  return (
    <motion.section
      ref={ref}
      id={id}
      initial={{ opacity: 0, y: 35 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.section>
  );
};

// ═══════════════════════════════════════════════════════════
// ███  HOMEPAGE COMPONENT
// ═══════════════════════════════════════════════════════════
const HomePage = () => {
  const { t, lang, formatCurrency, formatDate } = useLanguage();
  const { isStandalone, triggerInstall } = usePwaInstall();
  usePageTitle('appName');

  const scrollToSection = (sectionId) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [platformStats, setPlatformStats] = useState({
    totalUsers: 0,
    totalTransactions: 0,
    totalFeedback: 0,
    avgRating: 0,
    satisfactionPct: 0,
  });
  const [liveData, setLiveData] = useState({
    balance: 0,
    monthlyIncome: 0,
    monthlyExpense: 0,
    count: 0,
    recent: [],
    monthlyChartIncome: Array(12).fill(0),
    monthlyChartExpense: Array(12).fill(0),
    hasYearlyData: false,
    loading: true
  });

  useEffect(() => {
    let isMounted = true;
    const fetchLive = async () => {
      try {
        let loggedIn = false;
        if (supabase) {
          const { data: userData } = await supabase.auth.getUser();
          loggedIn = Boolean(userData?.user?.id);
        }
        if (isMounted) setIsAuthenticated(loggedIn);

        const statsPromise = fetchPlatformStats();
        const transPromise = fetchTransactions();
        const [pStats, trans] = await Promise.all([statsPromise, transPromise]);
        if (isMounted && pStats) {
          setPlatformStats(pStats);
        }
        if (!isMounted) return;

        if (trans && trans.length > 0) {
          const allInc = trans
            .filter(item => item.type === 'pemasukan')
            .reduce((a, b) => a + Number(b.amount || 0), 0);
          const allExp = trans
            .filter(item => item.type === 'pengeluaran')
            .reduce((a, b) => a + Number(b.amount || 0), 0);
          const stats = calculateStats(trans, new Date());
          const hasYearlyData =
            stats.monthlyChartDataIncome.some(v => v > 0) ||
            stats.monthlyChartDataExpense.some(v => v > 0);

          setLiveData({
            balance: allInc - allExp,
            monthlyIncome: stats.monthlyIncome,
            monthlyExpense: stats.monthlyExpense,
            count: trans.length,
            recent: trans.slice(0, 4),
            monthlyChartIncome: stats.monthlyChartDataIncome,
            monthlyChartExpense: stats.monthlyChartDataExpense,
            hasYearlyData,
            loading: false
          });
        } else {
          setLiveData(prev => ({ ...prev, loading: false }));
        }
      } catch {
        if (isMounted) setLiveData(prev => ({ ...prev, loading: false }));
      }
    };
    fetchLive();
    return () => { isMounted = false; };
  }, []);

  const getCategoryLabel = (cat, type) => {
    const raw = normalizeCategory(cat, type);
    const key = `categories.${raw}`;
    const translated = t(key);
    return translated !== key ? translated : capitalizeText(cat || raw);
  };

  const maxMonthlyValue = Math.max(
    1,
    ...liveData.monthlyChartIncome,
    ...liveData.monthlyChartExpense
  );
  const targetDashboardPath = isAuthenticated ? '/admin' : '/dashboard-publik';

  const features = [
    { icon: BarChart3, title: t('home.feat1Title'), desc: t('home.feat1Desc'), color: 'from-blue-500 to-indigo-600' },
    { icon: Receipt, title: t('home.feat2Title'), desc: t('home.feat2Desc'), color: 'from-violet-500 to-purple-600', premium: true },
    { icon: PieChart, title: t('home.feat3Title'), desc: t('home.feat3Desc'), color: 'from-emerald-500 to-teal-600' },
    { icon: Shield, title: t('home.feat4Title'), desc: t('home.feat4Desc'), color: 'from-amber-500 to-orange-600' },
    { icon: Smartphone, title: t('home.feat5Title'), desc: t('home.feat5Desc'), color: 'from-rose-500 to-pink-600' },
    { icon: TrendingUp, title: t('home.feat6Title'), desc: t('home.feat6Desc'), color: 'from-blue-600 to-cyan-600' },
  ];

  return (
    <div className="public-dark-scope min-h-screen bg-white text-gray-900 font-sans selection:bg-blue-100 selection:text-blue-900 transition-colors duration-200">
      {/* ─── NAVBAR (Desktop & Tablet >= md) ─────────────── */}
      <div className="hidden md:block">
        <PublicNavbar />
      </div>

      {/* ─── MOBILE / PWA NATIVE HERO (< md) ────────────── */}
      <MobilePwaHero
        isAuthenticated={isAuthenticated}
        isStandalone={isStandalone}
        onTriggerInstall={triggerInstall}
        onSkipToContent={() => scrollToSection('features')}
      />

      {/* ─── DESKTOP HERO SECTION (>= md) ───────────────── */}
      <section className="hidden md:block relative pt-32 pb-20 md:pt-40 md:pb-28 overflow-hidden bg-gradient-to-b from-blue-50/40 via-white to-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
          <div className="text-center max-w-3xl mx-auto">
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-xs font-semibold text-blue-700 tracking-wide uppercase shadow-sm">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600" />
                </span>
                {t('home.badge')}
              </span>
            </motion.div>

            {/* Heading */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-gray-900 mt-6 mb-6 leading-[1.15]"
            >
              {t('home.heroTitle1')}
              <br />
              <span className="text-blue-600">
                {t('home.heroTitle2')}
              </span>
            </motion.h1>

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-base sm:text-lg md:text-xl text-gray-600 mb-8 max-w-2xl mx-auto leading-relaxed"
            >
              {t('home.heroSubtitle')}
            </motion.p>

            {/* Direct PWA Download Button */}
            {!isStandalone && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="flex justify-center"
              >
                <button
                  type="button"
                  onClick={triggerInstall}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm sm:text-base shadow-lg shadow-blue-600/25 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <Download className="w-5 h-5" />
                  <span>Download Aplikasi (PWA)</span>
                </button>
              </motion.div>
            )}

            {/* Trust Badges */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.45 }}
              className="mt-12 flex flex-wrap items-center justify-center gap-6 text-gray-600 text-xs sm:text-sm font-medium"
            >
              <div className="flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-600" />
                <span>{t('home.trustEncryption')}</span>
              </div>
              <div className="w-1.5 h-1.5 rounded-full bg-gray-300 hidden sm:block" />
              <div className="flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-500" />
                <span>{t('home.trustEasy')}</span>
              </div>
              <div className="w-1.5 h-1.5 rounded-full bg-gray-300 hidden sm:block" />
              <div className="flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-blue-600" />
                <span>{t('home.trustAccess')}</span>
              </div>
            </motion.div>
          </div>

          {/* Dashboard Preview Mockup */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="mt-16 max-w-5xl mx-auto"
          >
            <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xl shadow-gray-200/50">
              {/* Browser bar */}
              <div className="flex items-center gap-2 px-5 py-3.5 border-b border-gray-200 bg-gray-50">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-rose-400" />
                  <div className="w-3 h-3 rounded-full bg-amber-400" />
                  <div className="w-3 h-3 rounded-full bg-emerald-400" />
                </div>
                <div className="flex-1 ml-4">
                  <Link to={targetDashboardPath} className="max-w-xs mx-auto bg-white hover:bg-blue-50 border border-gray-200 hover:border-blue-300 rounded-md px-4 py-1 text-xs text-gray-600 hover:text-blue-600 text-center font-mono flex items-center justify-center gap-1.5 transition">
                    <span>{t('home.mockUrl')}</span>
                    <ArrowRight className="w-3 h-3 text-blue-500" />
                  </Link>
                </div>
              </div>

              {/* Mock Dashboard Content */}
              <div className="p-6 md:p-8 bg-white">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  {[
                    {
                      label: t('home.mockBalance'),
                      value: liveData.loading ? t('loading') : formatCurrency(liveData.balance),
                      color: liveData.balance < 0 ? 'text-rose-700' : 'text-blue-700',
                      bg: 'bg-blue-50/60 border-blue-100',
                      badge: liveData.count > 0 ? 'Live' : null
                    },
                    {
                      label: t('home.mockIncome'),
                      value: liveData.loading ? t('loading') : formatCurrency(liveData.monthlyIncome),
                      color: 'text-emerald-700',
                      bg: 'bg-emerald-50/60 border-emerald-100'
                    },
                    {
                      label: `${t('home.mockExpense')} (${t('period.month')})`,
                      value: liveData.loading ? t('loading') : formatCurrency(liveData.monthlyExpense),
                      color: 'text-rose-700',
                      bg: 'bg-rose-50/60 border-rose-100'
                    },
                    {
                      label: t('home.statTransactions'),
                      value: liveData.loading ? t('loading') : `${liveData.count} ${t('records')}`,
                      color: 'text-amber-700',
                      bg: 'bg-amber-50/60 border-amber-100'
                    },
                  ].map((card, i) => (
                    <div key={i} className={`${card.bg} border rounded-xl p-4 transition-all hover:shadow-sm`}>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <p className="text-xs text-gray-600 font-medium truncate">{card.label}</p>
                        {card.badge && (
                          <span className="text-[10px] font-bold text-blue-600 bg-blue-100/70 px-1.5 py-0.5 rounded-full shrink-0">
                            {card.badge}
                          </span>
                        )}
                      </div>
                      <p className={`text-base md:text-lg font-bold ${card.color} truncate`} title={card.value}>{card.value}</p>
                    </div>
                  ))}
                </div>

                {/* Live Monthly Chart Area */}
                <div className="bg-gray-50/60 border border-gray-100 rounded-xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <span className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      {t('home.mockChartTitle', { year: new Date().getFullYear() })}
                    </span>
                    <div className="flex items-center gap-3 text-[11px] font-medium">
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                        {t('type.income')}
                      </span>
                      <span className="inline-flex items-center gap-1 text-rose-700">
                        <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                        {t('type.expense')}
                      </span>
                      <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded shrink-0">
                        {liveData.hasYearlyData ? 'Live' : t('home.mockChartLatest')}
                      </span>
                    </div>
                  </div>
                  {liveData.loading ? (
                    <div className="h-44 md:h-52 flex items-center justify-center text-xs text-gray-500">
                      {t('loading')}
                    </div>
                  ) : !liveData.hasYearlyData ? (
                    <div className="h-44 md:h-52 flex flex-col items-center justify-center gap-2 text-center px-4">
                      <p className="text-xs text-gray-500 font-medium">{t('chart.noData')}</p>
                      {!isAuthenticated && (
                        <Link to="/login" className="text-xs font-semibold text-blue-600 hover:text-blue-700 underline">
                          {t('home.ctaLogin')}
                        </Link>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="h-44 md:h-52 flex items-end gap-1.5 sm:gap-2 pt-10">
                        {liveData.monthlyChartIncome.map((incVal, i) => {
                          const expVal = liveData.monthlyChartExpense[i] || 0;
                          const incPct = incVal > 0 ? Math.max(4, Math.round((incVal / maxMonthlyValue) * 100)) : 0;
                          const expPct = expVal > 0 ? Math.max(4, Math.round((expVal / maxMonthlyValue) * 100)) : 0;
                          return (
                            <div
                              key={i}
                              className="flex-1 h-full flex items-end justify-center gap-0.5 sm:gap-1 relative group cursor-pointer"
                            >
                              <motion.div
                                initial={{ height: 0 }}
                                animate={{ height: `${incPct}%` }}
                                transition={{ duration: 0.6, delay: 0.4 + i * 0.03 }}
                                className="flex-1 bg-emerald-500 group-hover:bg-emerald-600 rounded-t-sm transition-colors"
                              />
                              <motion.div
                                initial={{ height: 0 }}
                                animate={{ height: `${expPct}%` }}
                                transition={{ duration: 0.6, delay: 0.45 + i * 0.03 }}
                                className="flex-1 bg-rose-500 group-hover:bg-rose-600 rounded-t-sm transition-colors"
                              />
                              <div className="absolute -top-11 left-1/2 -translate-x-1/2 bg-gray-900 text-[10px] text-white px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition pointer-events-none shadow-sm z-10 text-left">
                                <div className="font-bold">{t(`monthsShort.${i}`)}</div>
                                <div className="text-emerald-300">+ {formatCurrency(incVal)}</div>
                                <div className="text-rose-300">- {formatCurrency(expVal)}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex gap-1.5 sm:gap-2 mt-2">
                        {liveData.monthlyChartIncome.map((_, i) => (
                          <span key={i} className="flex-1 text-center text-[10px] text-gray-500 font-medium">
                            {t(`monthsShort.${i}`)}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Live Recent Transactions in Mockup */}
                {liveData.recent.length > 0 && (
                  <div className="mt-6 border-t border-gray-100 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5 text-blue-600" />
                        <span>{t('public.recentTransactions')} (Live)</span>
                      </span>
                      <Link to={targetDashboardPath} className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition">
                        <span>
                          {lang === 'en'
                            ? `Open Full Dashboard (${liveData.count} ${t('records')})`
                            : `Buka Dashboard Lengkap (${liveData.count} transaksi)`}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                    <div className="divide-y divide-gray-100 rounded-xl border border-gray-100 overflow-hidden text-xs bg-white">
                      {liveData.recent.map(item => (
                        <div key={item.id} className="flex items-center justify-between px-3.5 py-2.5 hover:bg-gray-50/80 transition">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${item.type === 'pemasukan' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                            <span className="font-medium text-gray-900 truncate">{getCategoryLabel(item.category, item.type)}</span>
                            {item.description && <span className="text-gray-500 truncate hidden sm:inline">• {item.description}</span>}
                          </div>
                          <div className="flex items-center gap-3 shrink-0 ml-2">
                            <span className="text-gray-500 text-[11px]">{formatDate(item.date)}</span>
                            <span className={`font-bold ${item.type === 'pemasukan' ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {item.type === 'pemasukan' ? '+' : '-'} {formatCurrency(item.amount)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── STATS COUNTER ───────────────────────────────── */}
      <Section className="py-16 border-y border-gray-100 bg-gray-50/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12">
            {[
              { value: platformStats.totalUsers, suffix: '', label: 'Pengguna Terdaftar', icon: Users },
              { value: platformStats.totalTransactions, suffix: '', label: 'Total Transaksi Tercatat', icon: Receipt },
              { value: platformStats.satisfactionPct, suffix: '%', label: 'Tingkat Kepuasan', icon: Zap },
              { value: platformStats.avgRating, suffix: '/5', label: `Rating (${platformStats.totalFeedback} ulasan)`, icon: Star },
            ].map((stat, i) => (
              <div key={i} className="text-center group">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 mb-3 group-hover:bg-blue-100/70 transition">
                  <stat.icon className="w-5 h-5" />
                </div>
                <div className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-1">
                  <AnimatedCounter end={stat.value} suffix={stat.suffix} lang={lang} />
                </div>
                <p className="text-gray-600 text-sm font-medium">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* ─── FEATURES SECTION ────────────────────────────── */}
      <Section id="features" className="scroll-mt-20 py-20 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="text-center mb-16">
            <span className="inline-block px-4 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-bold tracking-wider uppercase mb-4">
              {t('home.featuresBadge')}
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight mb-4">
              {t('home.featuresTitle')}
            </h2>
            <p className="text-gray-600 max-w-2xl mx-auto text-base sm:text-lg">
              {t('home.featuresSubtitle')}
            </p>
          </div>

          {/* Feature Cards */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="group relative p-7 rounded-2xl border border-gray-200 bg-white hover:border-blue-300 hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 hover:-translate-y-1"
              >
                {feat.premium && (
                  <span className="absolute top-5 right-5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    Premium
                  </span>
                )}
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feat.color} flex items-center justify-center mb-5 shadow-sm text-white group-hover:scale-105 transition-transform`}>
                  <feat.icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">{feat.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{feat.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      {/* ─── HOW IT WORKS ────────────────────────────────── */}
      <Section id="how-it-works" className="scroll-mt-20 py-20 md:py-28 border-t border-gray-100 bg-gray-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="inline-block px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold tracking-wider uppercase mb-4">
              {t('home.howBadge')}
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight mb-4">
              {t('home.howTitle')}
            </h2>
            <p className="text-gray-600 max-w-xl mx-auto text-base">
              {t('home.howSubtitle')}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 relative">
            {[
              { step: '01', title: t('home.step1Title'), desc: t('home.step1Desc'), icon: Users },
              { step: '02', title: t('home.step2Title'), desc: t('home.step2Desc'), icon: Wallet },
              { step: '03', title: t('home.step3Title'), desc: t('home.step3Desc'), icon: TrendingUp },
            ].map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.12 }}
                className="bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-sm hover:shadow-md transition-all relative"
              >
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 mb-6 relative">
                  <item.icon className="w-7 h-7" />
                  <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-emerald-600 text-[10px] font-bold flex items-center justify-center text-white shadow-sm">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed max-w-xs mx-auto">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      {/* ─── PRICING PREVIEW ─────────────────────────────── */}
      <Section id="pricing" className="scroll-mt-20 py-20 md:py-28 bg-white border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="inline-block px-4 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold tracking-wider uppercase mb-4">
              {t('home.pricingBadge')}
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight mb-4">
              {t('home.pricingTitle')}
            </h2>
            <p className="text-gray-600 max-w-xl mx-auto text-base">
              {t('home.pricingSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            {/* 1. Free Plan */}
            <div className="p-6 rounded-2xl border border-gray-200 bg-white shadow-sm hover:border-gray-300 transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5 text-gray-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">{PLANS_CONFIG[PLAN_CODES.FREE].name}</h3>
                    <p className="text-xs text-gray-500">{PLANS_CONFIG[PLAN_CODES.FREE].subtitle}</p>
                  </div>
                </div>

                <div className="mb-5">
                  <span className="text-3xl font-extrabold text-gray-900">Rp 0</span>
                  <span className="text-gray-500 text-xs ml-1.5">selamanya</span>
                </div>

                <ul className="space-y-2.5 mb-7">
                  {[
                    `Maks ${PLANS_CONFIG[PLAN_CODES.FREE].limits.transactionsPerMonth} transaksi/bulan`,
                    `Riwayat ${PLANS_CONFIG[PLAN_CODES.FREE].limits.historyDays} hari terakhir`,
                    'Saldo & total pemasukan/pengeluaran',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs text-gray-700">
                      <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/register"
                className="block w-full text-center py-3 rounded-xl border border-gray-300 text-gray-800 text-xs font-bold hover:bg-gray-50 transition-all"
              >
                Mulai Gratis
              </Link>
            </div>

            {/* 2. Premium 1 Bulan */}
            <div className="p-6 rounded-2xl border border-gray-200 bg-white shadow-sm hover:border-blue-300 transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">{PLANS_CONFIG[PLAN_CODES.MONTHLY].name}</h3>
                    <p className="text-xs text-gray-500">Fleksibel 30 hari</p>
                  </div>
                </div>

                <div className="mb-5">
                  <span className="text-3xl font-extrabold text-blue-600">
                    {formatCurrency(PLANS_CONFIG[PLAN_CODES.MONTHLY].defaultPrice)}
                  </span>
                  <span className="text-gray-500 text-xs ml-1">/30 hari</span>
                </div>

                <ul className="space-y-2.5 mb-7">
                  {[
                    'Transaksi tanpa batas & riwayat 12 bulan',
                    `Maks ${PLANS_CONFIG[PLAN_CODES.MONTHLY].limits.customCategoriesMax} kategori kustom & ${PLANS_CONFIG[PLAN_CODES.MONTHLY].limits.budgetsMax} anggaran`,
                    'Grafik dasar (bulanan) & ekspor Excel (.xlsx)',
                    `OCR scan AI (${PLANS_CONFIG[PLAN_CODES.MONTHLY].limits.ocrScansPerMonth}/bln) & PDF bulanan`,
                    'Dukungan via email',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs text-gray-700">
                      <CheckCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/pricing"
                className="block w-full text-center py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm"
              >
                Pilih 1 Bulan
              </Link>
            </div>

            {/* 3. Premium 1 Tahun (Paling Populer) */}
            <div className="relative p-6 rounded-2xl border-2 border-blue-600 bg-gradient-to-b from-blue-50/50 via-white to-white shadow-lg shadow-blue-500/10 flex flex-col justify-between">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap">
                <span className="px-3.5 py-1 rounded-full bg-blue-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                  Paling Populer
                </span>
              </div>

              <div>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                    <Zap className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-blue-600">{PLANS_CONFIG[PLAN_CODES.YEARLY].name}</h3>
                    <p className="text-xs text-blue-700 font-medium">Akses 365 hari • Hemat</p>
                  </div>
                </div>

                <div className="mb-5">
                  <span className="text-3xl font-extrabold text-blue-700">
                    {formatCurrency(PLANS_CONFIG[PLAN_CODES.YEARLY].defaultPrice)}
                  </span>
                  <span className="text-gray-500 text-xs ml-1">/tahun</span>
                </div>

                <ul className="space-y-2.5 mb-7">
                  {[
                    'Transaksi, riwayat & anggaran tanpa batas',
                    `Maks ${PLANS_CONFIG[PLAN_CODES.YEARLY].limits.customCategoriesMax} kategori kustom`,
                    'Grafik lengkap + bandingkan periode',
                    'Ekspor Excel & CSV + PDF bulanan/tahunan',
                    `OCR scan AI (${PLANS_CONFIG[PLAN_CODES.YEARLY].limits.ocrScansPerMonth}/bln) & dukungan prioritas`,
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs text-gray-800">
                      <CheckCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/pricing"
                className="block w-full text-center py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md shadow-blue-500/20"
              >
                Pilih 1 Tahun
              </Link>
            </div>

            {/* 4. Unlimited */}
            <div className="relative p-6 rounded-2xl border border-gray-800 bg-gradient-to-b from-slate-900 to-gray-900 text-white shadow-xl flex flex-col justify-between">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap">
                <span className="px-3.5 py-1 rounded-full bg-orange-500 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                  Best Value • Sekali Bayar
                </span>
              </div>

              <div>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5 text-orange-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-orange-400">{PLANS_CONFIG[PLAN_CODES.LIFETIME].name}</h3>
                    <p className="text-xs text-gray-300">Seumur hidup</p>
                  </div>
                </div>

                <div className="mb-5">
                  <span className="text-3xl font-extrabold text-orange-300">
                    {formatCurrency(PLANS_CONFIG[PLAN_CODES.LIFETIME].defaultPrice)}
                  </span>
                  <span className="text-gray-400 text-xs ml-1">sekali bayar</span>
                </div>

                <ul className="space-y-2.5 mb-7">
                  {[
                    'Semua fitur paket 1 Tahun tanpa perpanjangan',
                    'Kategori kustom, anggaran & riwayat tanpa batas',
                    `OCR tanpa batas (pemakaian wajar ${PLANS_CONFIG[PLAN_CODES.LIFETIME].limits.ocrScansPerMonth}/bln)`,
                    'Ekspor Excel, CSV & PDF bulanan/tahunan',
                    'Dukungan prioritas selamanya',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs text-gray-200">
                      <CheckCircle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/pricing"
                className="block w-full text-center py-3 rounded-xl bg-gradient-to-r from-orange-400 to-amber-500 hover:from-orange-500 hover:to-amber-600 text-slate-950 text-xs font-extrabold transition-all shadow-lg shadow-orange-500/20"
              >
                Pilih Unlimited
              </Link>
            </div>
          </div>

          <div className="text-center mt-10">
            <Link
              to="/pricing"
              className="inline-flex items-center gap-2 text-sm font-bold text-blue-600 hover:text-blue-700 hover:underline"
            >
              <span>Lihat Perbandingan Lengkap Semua Paket</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </Section>

      {/* ─── USER FEEDBACK & STAR RATING ─────────────────── */}
      <FeedbackSection />

      {/* ─── FINAL CTA ───────────────────────────────────── */}
      <Section className="py-20 md:py-24 bg-gray-50/60 border-t border-gray-100">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="p-10 md:p-16 rounded-3xl border border-gray-200 bg-white shadow-md">
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight mb-4">
              {t('home.ctaTitle')}
            </h2>
            <p className="text-gray-600 text-base md:text-lg mb-8 max-w-xl mx-auto leading-relaxed">
              {t('home.ctaSubtitle')}
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-base transition-all shadow-md shadow-blue-500/20 active:scale-[0.98]"
              >
                {t('home.ctaRegister')}
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                to="/pricing"
                className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl border border-gray-300 text-gray-700 hover:text-gray-900 hover:bg-gray-50 font-semibold transition-all active:scale-[0.98]"
              >
                <Sparkles className="w-4 h-4 text-amber-500" />
                {t('home.ctaViewPremium')}
              </Link>
              {!isStandalone && (
                <button
                  type="button"
                  onClick={triggerInstall}
                  className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold transition-all active:scale-[0.98] cursor-pointer"
                >
                  <Download className="w-5 h-5" />
                  <span>Download Aplikasi</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </Section>

      {/* ─── FOOTER ──────────────────────────────────────── */}
      <footer className="border-t border-gray-200 bg-gray-50 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-10 mb-12">
            {/* Brand */}
            <div className="md:col-span-1">
              <div className="flex items-center gap-2.5 mb-4">
                <img src="/pwa-192x192.png" alt="Logo Keuangan" className="w-8 h-8 rounded-lg object-cover ring-1 ring-gray-200" />
                <span className="text-lg font-bold text-gray-900">{t('appName')}</span>
              </div>
              <p className="text-gray-600 text-sm leading-relaxed">
                {t('home.footerDesc')}
              </p>
            </div>

            {/* Links */}
            <div>
              <h4 className="text-gray-900 font-semibold text-sm mb-4">{t('home.footerNav')}</h4>
              <ul className="space-y-2.5">
                <li><button type="button" onClick={() => scrollToSection('features')} className="text-gray-600 hover:text-blue-600 text-sm transition cursor-pointer">{t('home.navFeatures')}</button></li>
                <li><button type="button" onClick={() => scrollToSection('how-it-works')} className="text-gray-600 hover:text-blue-600 text-sm transition cursor-pointer">{t('home.navHowItWorks')}</button></li>
                <li><Link to="/pricing" className="text-gray-600 hover:text-blue-600 text-sm transition">{t('home.navPricing')}</Link></li>
                <li><Link to="/dashboard-publik" className="text-blue-600 hover:text-blue-700 font-medium text-sm transition">Laporan Keuangan</Link></li>
                <li><button type="button" onClick={() => scrollToSection('testimonials')} className="text-gray-600 hover:text-blue-600 text-sm transition cursor-pointer">Masukan &amp; Saran</button></li>
              </ul>
            </div>

            <div>
              <h4 className="text-gray-900 font-semibold text-sm mb-4">{t('home.footerAccount')}</h4>
              <ul className="space-y-2.5">
                <li><Link to="/login" className="text-gray-600 hover:text-blue-600 text-sm transition">{t('home.footerLoginLink')}</Link></li>
                <li><Link to="/register" className="text-gray-600 hover:text-blue-600 text-sm transition">{t('home.footerRegisterLink')}</Link></li>
                <li><Link to="/admin" className="text-gray-600 hover:text-blue-600 text-sm transition">{t('home.footerDashboardLink')}</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-gray-900 font-semibold text-sm mb-4">{t('home.footerSecurity')}</h4>
              <ul className="space-y-2.5">
                <li className="flex items-center gap-2 text-gray-600 text-sm">
                  <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                  {t('home.footerEncryption')}
                </li>
                <li className="flex items-center gap-2 text-gray-600 text-sm">
                  <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
                  {t('home.footerRLS')}
                </li>
                <li className="flex items-center gap-2 text-gray-600 text-sm">
                  <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                  {t('home.footerCloud')}
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom */}
          <div className="pt-8 border-t border-gray-200 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-gray-500">
            <p>
              {t('home.footerCopyright', { year: new Date().getFullYear() })}
            </p>
            <p className="font-mono text-gray-500">
              {t('home.footerTech')}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
