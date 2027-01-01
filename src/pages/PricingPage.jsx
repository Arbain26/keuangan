import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { 
    fetchPlans, 
    getUserSubscriptionStatus, 
    verifyPromoCode, 
    createCheckoutOrder, 
    checkPaymentStatus,
    DEFAULT_PLANS 
} from '../utils/subscriptionEngine';
import {
    PLAN_CODES,
    SUPPORT_EMAIL,
    getPlanConfig,
    getComparisonTableSections,
} from '../config/plans.config';
import { PlanComparisonTable } from '../components/pricing/PlanComparisonTable';
import { CheckoutModal } from '../components/pricing/CheckoutModal';
import { useLanguage } from '../hooks/useLanguage';
import { usePageTitle } from '../hooks/usePageTitle';
import { 
    Check, X, Sparkles, Shield, Award, ArrowLeft
} from 'lucide-react';

const PricingPage = () => {
    const { t, lang, formatCurrency } = useLanguage();
    usePageTitle('premium.pricingTitle');

    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [userSub, setUserSub] = useState(null);
    const [plans, setPlans] = useState(DEFAULT_PLANS);
    const [_loading, setLoading] = useState(true);

    // Modal Checkout State
    const [selectedPlan, setSelectedPlan] = useState(null);
    const [promoCodeInput, setPromoCodeInput] = useState('');
    const [promoResult, setPromoResult] = useState(null);
    const [promoError, setPromoError] = useState('');
    const [isVerifyingPromo, setIsVerifyingPromo] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState('QRIS');
    const [customerPhone, setCustomerPhone] = useState('');
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);
    
    // Payment flow state
    const [pendingOrder, setPendingOrder] = useState(null);   // Created PENDING order
    const [paymentConfirmed, setPaymentConfirmed] = useState(false); // PAID confirmed
    const [isCheckingStatus, setIsCheckingStatus] = useState(false);
    const [copiedField, setCopiedField] = useState('');
    const [countdown, setCountdown] = useState(null); // seconds remaining

    const handleCopyText = (text, fieldName) => {
        navigator.clipboard.writeText(text);
        setCopiedField(fieldName);
        setTimeout(() => setCopiedField(''), 2500);
    };

    // Lock body scroll when checkout modal is open
    useEffect(() => {
        if (!selectedPlan) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, [selectedPlan]);

    // Countdown timer for pending orders
    useEffect(() => {
        if (!pendingOrder?.expired_at) return;
        const tick = () => {
            const secs = Math.max(0, Math.floor((new Date(pendingOrder.expired_at) - Date.now()) / 1000));
            setCountdown(secs);
        };
        tick();
        const interval = setInterval(tick, 1000);
        return () => clearInterval(interval);
    }, [pendingOrder]);

    // Polling: check payment status every 5 seconds while pendingOrder exists
    useEffect(() => {
        if (!pendingOrder?.order_id || paymentConfirmed) return;
        const poll = setInterval(async () => {
            try {
                const status = await checkPaymentStatus(pendingOrder.order_id);
                if (status?.status === 'PAID') {
                    setPaymentConfirmed(true);
                    // Refresh user subscription
                    if (user) {
                        const updatedSub = await getUserSubscriptionStatus(user.id);
                        setUserSub(updatedSub);
                    }
                    clearInterval(poll);
                } else if (status?.status === 'CANCELLED' || status?.status === 'EXPIRED') {
                    setPendingOrder(prev => ({ ...prev, status: status.status }));
                    clearInterval(poll);
                }
            } catch (e) { /* ignore polling error */ }
        }, 5000);
        return () => clearInterval(poll);
    }, [pendingOrder, paymentConfirmed, user]);

    useEffect(() => {
        const loadInitialData = async () => {
            setLoading(true);
            try {
                const planData = await fetchPlans();
                setPlans(planData);
                if (supabase) {
                    const { data: { user: currentUser } } = await supabase.auth.getUser();
                    setUser(currentUser);
                    if (currentUser) {
                        const sub = await getUserSubscriptionStatus(currentUser.id, currentUser.email);
                        setUserSub(sub);
                    }
                }
            } catch (err) {
                console.error('Error loading pricing data:', err);
            } finally {
                setLoading(false);
            }
        };
        loadInitialData();
    }, []);

    const handleOpenCheckout = (plan) => {
        if (plan.code === 'FREE') return;
        if (!user) {
            navigate('/login?redirect=/pricing');
            return;
        }
        if (userSub && userSub.plan_code === 'PREMIUM_LIFETIME') {
            alert('Anda sudah memiliki Premium Unlimited.');
            return;
        }
        setSelectedPlan(plan);
        setPromoCodeInput('');
        setPromoResult(null);
        setPromoError('');
        setPaymentMethod('QRIS');
        setCustomerPhone('');
        setPendingOrder(null);
        setPaymentConfirmed(false);
    };

    const handleApplyPromo = async () => {
        if (!selectedPlan || !promoCodeInput.trim()) return;
        setIsVerifyingPromo(true);
        setPromoError('');
        setPromoResult(null);
        try {
            const res = await verifyPromoCode(promoCodeInput, selectedPlan.price);
            if (res.valid) {
                setPromoResult(res);
            } else {
                setPromoError(res.message || 'Kode promo tidak valid');
            }
        } catch {
            setPromoError('Gagal memverifikasi kode promo');
        } finally {
            setIsVerifyingPromo(false);
        }
    };

    // CRITICAL: This ONLY creates a PENDING order.
    // It does NOT activate Premium. Premium is activated only by Admin Utama (arbain@gmail.com) after verifying payment.
    const handlePayNow = async () => {
        if (!selectedPlan || !user) return;
        setIsProcessingPayment(true);
        try {
            const order = await createCheckoutOrder({
                userId: user.id,
                userEmail: user.email,
                planCode: selectedPlan.code,
                paymentMethod,
                promoCode: promoResult ? promoResult.code : null,
                customerPhone
            });
            // Order is now PENDING. Show waiting-for-payment screen.
            setPendingOrder(order);
        } catch (err) {
            console.error('Error creating order:', err);
            alert(err.message || 'Gagal membuat pesanan.');
        } finally {
            setIsProcessingPayment(false);
        }
    };

    const handleCheckStatus = async () => {
        if (!pendingOrder?.order_id) return;
        setIsCheckingStatus(true);
        try {
            const status = await checkPaymentStatus(pendingOrder.order_id);
            if (status?.status === 'PAID') {
                setPaymentConfirmed(true);
                if (user) {
                    const updatedSub = await getUserSubscriptionStatus(user.id);
                    setUserSub(updatedSub);
                }
            } else {
                setPendingOrder(prev => ({ ...prev, status: status?.status || prev.status }));
                alert(`Status pembayaran: ${status?.status || 'PENDING'}. Mohon selesaikan pembayaran terlebih dahulu.`);
            }
        } catch {
            alert('Gagal memeriksa status. Silakan coba lagi.');
        } finally {
            setIsCheckingStatus(false);
        }
    };

    const formatCountdown = (secs) => {
        if (!secs && secs !== 0) return '--:--:--';
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        const s = secs % 60;
        return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    };

    // Helper: Calculate current plan status for buttons & table highlight
    const isCurrentPlan = (planCode) => {
        if (!userSub) return planCode === PLAN_CODES.FREE;
        return (userSub.plan_code || PLAN_CODES.FREE) === planCode;
    };

    const comparisonSections = getComparisonTableSections();
    const freeCfg = getPlanConfig(PLAN_CODES.FREE);
    const monthlyCfg = getPlanConfig(PLAN_CODES.MONTHLY);
    const yearlyCfg = getPlanConfig(PLAN_CODES.YEARLY);
    const lifetimeCfg = getPlanConfig(PLAN_CODES.LIFETIME);

    const getPlanPrice = (code, defaultVal) => {
        const found = plans.find(p => p.code === code);
        return found ? found.price : defaultVal;
    };

    return (
        <main className="min-h-screen bg-gray-50 text-gray-900 pb-20">
            {/* Header / Navbar */}
            <header className="bg-white border-b border-gray-200 sticky top-0 z-30 shadow-sm">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <Link to="/dashboard-publik" className="flex items-center text-gray-600 hover:text-blue-600 font-medium text-xs sm:text-sm transition whitespace-nowrap">
                            <ArrowLeft className="w-4 h-4 mr-1.5 shrink-0" />
                            <span className="truncate">{t('auth.backToPublic')}</span>
                        </Link>
                        <span className="text-gray-300 hidden sm:inline">•</span>
                        <Link to="/" className="hidden sm:inline text-xs text-gray-500 hover:text-gray-800 font-medium transition whitespace-nowrap">
                            {lang === 'en' ? 'Home' : 'Beranda'}
                        </Link>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                        {user ? (
                            <Link to="/admin" className="text-xs font-bold px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition whitespace-nowrap">
                                {t('nav.dashboard')}
                            </Link>
                        ) : (
                            <Link to="/login" className="text-xs font-bold px-3.5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition shadow-sm whitespace-nowrap">
                                {t('home.login')}
                            </Link>
                        )}
                    </div>
                </div>
            </header>

            {/* Banner Section */}
            <section className="pt-12 pb-8 text-center max-w-4xl mx-auto px-4">
                <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 mb-4">
                    <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                    SISTEM PAKET PREMIUM
                </span>
                <h1 className="text-3xl md:text-5xl font-extrabold text-gray-900 tracking-tight mb-4">
                    Pilih Paket Terbaik untuk Keuangan Anda
                </h1>
                <p className="text-gray-600 text-sm md:text-base max-w-2xl mx-auto">
                    Tingkatkan pengelolaan arus kas Anda dengan fitur analisis penuh, tanpa batas penggunaan, serta export laporan siap cetak.
                </p>
            </section>

            {/* 4 Pricing Cards Grid */}
            {(() => {
                const monthlyPrice = getPlanPrice('PREMIUM_MONTHLY', 29000);
                const yearlyPrice = getPlanPrice('PREMIUM_YEARLY', 79000);
                const lifetimePrice = getPlanPrice('PREMIUM_LIFETIME', 119999);
                const yearlyPerMonth = Math.round(yearlyPrice / 12);
                const yearlySavingsPct = monthlyPrice > 0
                    ? Math.max(0, Math.round((1 - yearlyPrice / (monthlyPrice * 12)) * 100))
                    : 0;
                const breakEvenMonths = monthlyPrice > 0
                    ? Math.max(1, Math.round(lifetimePrice / monthlyPrice))
                    : 4;

                return (
                <>
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-8 items-stretch">
                    
                    {/* 1. FREE PLAN */}
                    <div className={`bg-white rounded-3xl p-6 border flex flex-col justify-between transition-all ${
                        isCurrentPlan(PLAN_CODES.FREE) ? 'border-gray-400 ring-2 ring-gray-400/25 shadow-md' : 'border-gray-200 shadow-sm hover:shadow-md'
                    }`}>
                        <div>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold text-gray-900">{freeCfg.name.toUpperCase()}</h3>
                                {isCurrentPlan(PLAN_CODES.FREE) && (
                                    <span className="text-[10px] font-bold bg-gray-100 text-gray-700 px-2.5 py-0.5 rounded-full">
                                        Paket kamu
                                    </span>
                                )}
                            </div>

                            <div className="mb-6">
                                <div className="text-3xl font-extrabold text-gray-900">Rp0</div>
                                <div className="text-xs text-gray-600 font-medium mt-1">{freeCfg.subtitle}</div>
                            </div>

                            <ul className="space-y-3 text-xs text-gray-700 mb-6">
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-emerald-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Hingga <strong>{freeCfg.limits.transactionsPerMonth} transaksi</strong> / bulan.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-emerald-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Riwayat transaksi <strong>{freeCfg.limits.historyDays} hari terakhir</strong>.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-emerald-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Saldo &amp; total pemasukan/pengeluaran.</span>
                                </li>
                                <li className="flex items-start text-gray-500">
                                    <X className="w-4 h-4 text-rose-500 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Tanpa grafik, kategori kustom, anggaran &amp; OCR.</span>
                                </li>
                                <li className="flex items-start text-gray-500">
                                    <X className="w-4 h-4 text-rose-500 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Tanpa ekspor Excel, CSV, atau PDF.</span>
                                </li>
                            </ul>
                        </div>

                        <div>
                            <button
                                type="button"
                                disabled={isCurrentPlan(PLAN_CODES.FREE)}
                                onClick={() => navigate(user ? '/admin' : '/register')}
                                className={`w-full py-3 rounded-xl font-bold text-xs transition ${
                                    isCurrentPlan(PLAN_CODES.FREE)
                                        ? 'bg-gray-100 text-gray-500 cursor-default'
                                        : 'bg-gray-800 text-white hover:bg-gray-900'
                                }`}
                            >
                                {isCurrentPlan(PLAN_CODES.FREE) ? 'Paket kamu' : (user ? 'Kembali ke Dashboard' : 'Mulai Gratis')}
                            </button>
                        </div>
                    </div>

                    {/* 2. PREMIUM 1 BULAN */}
                    <div className={`bg-white rounded-3xl p-6 border flex flex-col justify-between transition-all ${
                        isCurrentPlan(PLAN_CODES.MONTHLY) ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-lg' : 'border-gray-200 shadow-sm hover:shadow-md'
                    }`}>
                        <div>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold text-gray-900">PREMIUM {monthlyCfg.name.toUpperCase()}</h3>
                                {isCurrentPlan(PLAN_CODES.MONTHLY) && (
                                    <span className="text-[10px] font-bold bg-blue-100 text-blue-700 px-2.5 py-0.5 rounded-full">
                                        Paket kamu
                                    </span>
                                )}
                            </div>

                            <div className="mb-6">
                                <div className="text-3xl font-extrabold text-blue-600">
                                    {formatCurrency(monthlyPrice)}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                    <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
                                        {monthlyCfg.durationDays} Hari
                                    </span>
                                    <span className="text-[11px] text-gray-600 font-medium">Fleksibel bulanan</span>
                                </div>
                            </div>

                            <ul className="space-y-3 text-xs text-gray-700 mb-6">
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Transaksi <strong>tanpa batas</strong>, riwayat <strong>12 bulan terakhir</strong>.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Maks <strong>{monthlyCfg.limits.customCategoriesMax} kategori kustom</strong> &amp; <strong>{monthlyCfg.limits.budgetsMax} anggaran</strong>.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Grafik arus kas dasar &amp; ekspor <strong>Excel (.xlsx)</strong>.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Ekspor PDF bulanan &amp; <strong>{monthlyCfg.limits.ocrScansPerMonth} scan OCR/bulan</strong>.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Dukungan via email ({SUPPORT_EMAIL}).</span>
                                </li>
                                <li className="flex items-start text-gray-500">
                                    <X className="w-4 h-4 text-rose-500 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Tanpa ekspor CSV, PDF tahunan, &amp; bandingkan periode.</span>
                                </li>
                            </ul>
                        </div>

                        <div>
                            <button
                                type="button"
                                onClick={() => handleOpenCheckout(plans.find(p => p.code === PLAN_CODES.MONTHLY) || DEFAULT_PLANS[1])}
                                className="w-full py-3.5 rounded-xl font-bold text-xs bg-blue-600 hover:bg-blue-700 text-white transition shadow-lg shadow-blue-600/20 active:scale-95"
                            >
                                {isCurrentPlan(PLAN_CODES.MONTHLY) ? 'Perpanjang Sekarang' : 'Beli Sekarang'}
                            </button>
                        </div>
                    </div>

                    {/* 3. PREMIUM 1 TAHUN (PALING POPULER) */}
                    <div className={`bg-white rounded-3xl p-6 border relative flex flex-col justify-between transition-all ${
                        isCurrentPlan(PLAN_CODES.YEARLY) ? 'border-blue-600 ring-4 ring-blue-500/20 shadow-xl' : 'border-blue-300 shadow-md hover:shadow-lg'
                    }`}>
                        {/* Badge Paling Populer */}
                        <div className="absolute top-0 right-6 -translate-y-1/2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[10px] font-black tracking-wider uppercase px-3 py-1 rounded-full shadow-md">
                            PALING POPULER {yearlySavingsPct > 0 ? `• HEMAT ${yearlySavingsPct}%` : ''}
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold text-blue-600">PREMIUM {yearlyCfg.name.toUpperCase()}</h3>
                                {isCurrentPlan(PLAN_CODES.YEARLY) && (
                                    <span className="text-[10px] font-bold bg-blue-100 text-blue-700 px-2.5 py-0.5 rounded-full">
                                        Paket kamu
                                    </span>
                                )}
                            </div>

                            <div className="mb-6">
                                <div className="text-3xl font-extrabold text-blue-700">
                                    {formatCurrency(yearlyPrice)}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                    <span className="text-xs font-bold text-blue-800 bg-blue-100 px-2.5 py-0.5 rounded-full">
                                        {yearlyCfg.durationDays} Hari
                                    </span>
                                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                        ≈ {formatCurrency(yearlyPerMonth)}/bln
                                    </span>
                                </div>
                                {yearlySavingsPct > 0 && (
                                    <p className="text-[11px] text-gray-600 mt-1">
                                        Lebih hemat daripada <span className="line-through">{formatCurrency(monthlyPrice * 12)}</span>/tahun
                                    </p>
                                )}
                            </div>

                            <ul className="space-y-3 text-xs text-gray-700 mb-6">
                                <li className="flex items-start font-semibold text-gray-900">
                                    <Check className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Transaksi, riwayat &amp; anggaran bulanan <strong>tanpa batas</strong>.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Maks <strong>{yearlyCfg.limits.customCategoriesMax} kategori kustom</strong> &amp; <strong>{yearlyCfg.limits.ocrScansPerMonth} scan OCR/bulan</strong>.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Grafik <strong>lengkap</strong> (bulanan, tahunan, bandingkan periode).</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Ekspor <strong>Excel &amp; CSV</strong> serta PDF <strong>bulanan &amp; tahunan</strong>.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span><strong>Dukungan prioritas</strong> untuk kendala akun &amp; data.</span>
                                </li>
                                <li className="flex items-start font-semibold text-blue-900">
                                    <Award className="w-4 h-4 text-blue-600 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Pilihan terbaik untuk pengelolaan sepanjang tahun.</span>
                                </li>
                            </ul>
                        </div>

                        <div>
                            <button
                                type="button"
                                onClick={() => handleOpenCheckout(plans.find(p => p.code === PLAN_CODES.YEARLY) || DEFAULT_PLANS[2])}
                                className="w-full py-3.5 rounded-xl font-bold text-xs bg-blue-600 hover:bg-blue-700 text-white transition shadow-lg shadow-blue-600/25 active:scale-95"
                            >
                                {isCurrentPlan(PLAN_CODES.YEARLY) ? 'Perpanjang Sekarang' : 'Beli Sekarang'}
                            </button>
                        </div>
                    </div>

                    {/* 4. PREMIUM UNLIMITED (BEST VALUE) */}
                    <div className={`bg-gradient-to-b from-slate-900 to-gray-900 text-white rounded-3xl p-6 border relative flex flex-col justify-between transition-all ${
                        isCurrentPlan(PLAN_CODES.LIFETIME) ? 'border-orange-400 ring-4 ring-orange-400/25 shadow-2xl' : 'border-gray-800 shadow-xl hover:shadow-2xl'
                    }`}>
                        {/* Badge Best Value */}
                        <div className="absolute top-0 right-6 -translate-y-1/2 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[10px] font-black tracking-wider uppercase px-3 py-1 rounded-full shadow-md">
                            BEST VALUE • SEKALI BAYAR
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold text-orange-400">{lifetimeCfg.name.toUpperCase()}</h3>
                                {isCurrentPlan(PLAN_CODES.LIFETIME) && (
                                    <span className="text-[10px] font-bold bg-orange-500/20 text-orange-300 border border-orange-400/40 px-2.5 py-0.5 rounded-full">
                                        Paket kamu
                                    </span>
                                )}
                            </div>

                            <div className="mb-6">
                                <div className="text-3xl font-extrabold text-orange-300">
                                    {formatCurrency(lifetimePrice)}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                    <span className="text-xs font-bold text-slate-950 bg-orange-400 px-2.5 py-0.5 rounded-full uppercase tracking-wide">
                                        Seumur Hidup
                                    </span>
                                </div>
                                <p className="text-[11px] text-orange-100/80 mt-1">
                                    Sekali bayar setara ~{breakEvenMonths} bulan paket bulanan
                                </p>
                            </div>

                            <ul className="space-y-3 text-xs text-gray-200 mb-6">
                                <li className="flex items-start font-semibold text-white">
                                    <Check className="w-4 h-4 text-orange-400 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Transaksi, riwayat, anggaran &amp; <strong>kategori kustom tanpa batas</strong>.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-orange-400 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>OCR scan nota <strong>tanpa batas</strong> (pemakaian wajar maks {lifetimeCfg.limits.ocrScansPerMonth}/bulan).</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-orange-400 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Grafik lengkap, ekspor <strong>Excel &amp; CSV</strong>, serta PDF bulanan/tahunan.</span>
                                </li>
                                <li className="flex items-start font-bold text-orange-200">
                                    <Shield className="w-4 h-4 text-orange-400 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>Akses seumur hidup tanpa perpanjangan.</span>
                                </li>
                                <li className="flex items-start">
                                    <Check className="w-4 h-4 text-orange-400 mr-2 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span><strong>Dukungan prioritas</strong> selamanya.</span>
                                </li>
                            </ul>
                        </div>

                        <div>
                            <button
                                type="button"
                                disabled={isCurrentPlan(PLAN_CODES.LIFETIME)}
                                onClick={() => handleOpenCheckout(plans.find(p => p.code === PLAN_CODES.LIFETIME) || DEFAULT_PLANS[3])}
                                className={`w-full py-3.5 rounded-xl font-bold text-xs transition active:scale-95 ${
                                    isCurrentPlan(PLAN_CODES.LIFETIME)
                                        ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40 cursor-default'
                                        : 'bg-gradient-to-r from-orange-400 to-amber-500 hover:from-orange-500 hover:to-amber-600 text-slate-950 shadow-lg shadow-orange-500/25'
                                }`}
                            >
                                {isCurrentPlan(PLAN_CODES.LIFETIME) ? (
                                    <span className="inline-flex items-center justify-center gap-1.5">
                                        <Check className="w-4 h-4" aria-hidden="true" /> Paket kamu
                                    </span>
                                ) : 'Beli Sekarang'}
                            </button>
                        </div>
                    </div>

                </div>
            </section>

            {/* Feature Comparison Table (100% driven by src/config/plans.config.js) */}
            <PlanComparisonTable
                comparisonSections={comparisonSections}
                isCurrentPlan={isCurrentPlan}
            />
                </>
                );
            })()}

            {/* Checkout & Payment Gateway Modal */}
            <CheckoutModal
                selectedPlan={selectedPlan}
                user={user}
                paymentConfirmed={paymentConfirmed}
                pendingOrder={pendingOrder}
                setPendingOrder={setPendingOrder}
                isProcessingPayment={isProcessingPayment}
                isCheckingStatus={isCheckingStatus}
                customerPhone={customerPhone}
                setCustomerPhone={setCustomerPhone}
                promoCodeInput={promoCodeInput}
                setPromoCodeInput={setPromoCodeInput}
                promoResult={promoResult}
                promoError={promoError}
                isVerifyingPromo={isVerifyingPromo}
                paymentMethod={paymentMethod}
                setPaymentMethod={setPaymentMethod}
                copiedField={copiedField}
                countdown={countdown}
                formatCountdown={formatCountdown}
                formatCurrency={formatCurrency}
                onClose={() => setSelectedPlan(null)}
                onNavigateDashboard={() => { setSelectedPlan(null); navigate('/admin'); }}
                onCopyText={handleCopyText}
                onCheckStatus={handleCheckStatus}
                onApplyPromo={handleApplyPromo}
                onPayNow={handlePayNow}
            />
        </main>
    );
};


export default PricingPage;

