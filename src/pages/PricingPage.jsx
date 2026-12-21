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
import { formatCurrency } from '../utils/format';
import BarcodePayment from '../components/BarcodePayment';
import { PricingSection } from '../components/PricingSection';
import { useLanguage } from '../hooks/useLanguage';
import { usePageTitle } from '../hooks/usePageTitle';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { 
    Check, X, Sparkles, Shield, Zap, Award, ArrowLeft, CreditCard, 
    QrCode, Building2, Wallet, CheckCircle2, Lock, Tag, AlertCircle, Copy, Phone
} from 'lucide-react';

const TableCheck = () => (
    <div className="flex justify-center">
        <span className="w-6 h-6 rounded-full bg-emerald-100/80 text-emerald-600 flex items-center justify-center shadow-xs">
            <Check className="w-3.5 h-3.5 stroke-[3]" />
        </span>
    </div>
);

const TableCross = () => (
    <div className="flex justify-center">
        <span className="w-6 h-6 rounded-full bg-rose-100/80 text-rose-500 flex items-center justify-center shadow-xs">
            <X className="w-3.5 h-3.5 stroke-[3]" />
        </span>
    </div>
);

const PricingPage = () => {
    const { t } = useLanguage();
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
                        const sub = await getUserSubscriptionStatus(currentUser.id);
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

    return (
        <main className="min-h-screen bg-gray-50 text-gray-900 pb-20">
            {/* Header / Navbar */}
            <header className="bg-white border-b border-gray-200 sticky top-0 z-30 shadow-xs">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        <Link to="/dashboard-publik" className="flex items-center text-gray-600 hover:text-blue-600 font-medium text-sm transition">
                            <ArrowLeft className="w-4 h-4 mr-1.5" />
                            {t('auth.backToPublic')}
                        </Link>
                        <span className="text-gray-300">•</span>
                        <Link to="/" className="text-xs text-gray-500 hover:text-gray-800 font-medium transition">
                            Beranda
                        </Link>
                    </div>

                    <div className="flex items-center space-x-3 sm:space-x-4">
                        <LanguageSwitcher variant="header" />
                        {user ? (
                            <Link to="/admin" className="text-xs font-bold px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition">
                                {t('nav.dashboard')}
                            </Link>
                        ) : (
                            <Link to="/login" className="text-xs font-bold px-3.5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition shadow-xs">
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

            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
                <PricingSection
                    plans={plans}
                    user={user}
                    userSub={userSub}
                    onRequireAuth={() => navigate("/register?redirect=/pricing")}
                    onSelectPlan={(plan) => handleOpenCheckout(plan)}
                    showComparison={true}
                />
            </section>

            {/* Checkout & Payment Gateway Modal */}
            {selectedPlan && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-lg w-full p-6 md:p-8 shadow-2xl relative border border-gray-100 overflow-y-auto max-h-[95vh]">
                        {/* Close button - only show if not in pending waiting state */}
                        {!pendingOrder && (
                            <button
                                onClick={() => setSelectedPlan(null)}
                                className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 transition p-1 rounded-full"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        )}

                        {/* === VIEW 3: PAYMENT CONFIRMED SUCCESS === */}
                        {paymentConfirmed ? (
                            <div className="text-center py-6">
                                <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-5 shadow-lg shadow-green-500/20">
                                    <CheckCircle2 className="w-12 h-12" />
                                </div>
                                <h3 className="text-2xl font-bold text-gray-900 mb-2">Pembayaran Dikonfirmasi! 🎉</h3>
                                <p className="text-gray-600 text-sm mb-6">
                                    Paket <strong className="text-blue-600">{selectedPlan.name}</strong> telah aktif pada akun Anda.
                                    Nikmati seluruh fitur premium tanpa batas sekarang juga!
                                </p>
                                <div className="bg-green-50 border border-green-200 rounded-2xl p-4 text-xs space-y-2 mb-6 text-left">
                                    <div className="flex justify-between text-gray-600">
                                        <span>Order ID</span>
                                        <span className="font-mono font-bold text-gray-900">{pendingOrder?.order_id}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-600">
                                        <span>Paket</span>
                                        <span className="font-bold text-gray-900">{selectedPlan.name}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-600">
                                        <span>Total Dibayar</span>
                                        <span className="font-bold text-green-700">{formatCurrency(pendingOrder?.total_amount)}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-600">
                                        <span>Status</span>
                                        <span className="font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-md">✓ PAID (AKTIF)</span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => { setSelectedPlan(null); navigate('/admin'); }}
                                    className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition shadow-lg shadow-blue-600/25 active:scale-98"
                                >
                                    Buka Dashboard Saya
                                </button>
                            </div>

                        /* === VIEW 2: WAITING FOR PAYMENT (PENDING) === */
                        ) : pendingOrder ? (
                            <div>
                                <div className="text-center mb-5">
                                    <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-2">
                                        <AlertCircle className="w-6 h-6" />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900">Menunggu Pembayaran</h3>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        Silakan selesaikan pembayaran via Barcode QRIS, E-Wallet, atau Transfer Bank.
                                    </p>
                                </div>

                                {/* Order Summary */}
                                <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 mb-4 text-xs space-y-2">
                                    <div className="flex justify-between items-center text-gray-700">
                                        <span className="font-medium">Order ID</span>
                                        <span className="font-mono font-bold text-gray-900 flex items-center gap-1.5">
                                            {pendingOrder.order_id}
                                            <button onClick={() => handleCopyText(pendingOrder.order_id, 'orderid')} className="text-amber-600 hover:text-amber-700 p-0.5" title="Salin Order ID">
                                                <Copy className="w-3.5 h-3.5" />
                                            </button>
                                            {copiedField === 'orderid' && <span className="text-green-600 text-[10px] font-bold">Tersalin!</span>}
                                        </span>
                                    </div>
                                    <div className="flex justify-between text-gray-700">
                                        <span className="font-medium">Paket Dipilih</span>
                                        <span className="font-bold text-gray-900">{selectedPlan.name}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-700">
                                        <span className="font-medium">Metode</span>
                                        <span className="font-bold text-blue-700">{pendingOrder.payment_method}</span>
                                    </div>
                                    <div className="flex justify-between border-t border-amber-200/80 pt-2 text-gray-900">
                                        <span className="font-bold">Total Pembayaran</span>
                                        <span className="font-black text-amber-700 text-base">{formatCurrency(pendingOrder.total_amount)}</span>
                                    </div>
                                </div>

                                {/* Dedicated Barcode, E-Wallet & Bank Component */}
                                <div className="mb-4">
                                    <BarcodePayment
                                        orderId={pendingOrder.order_id}
                                        planName={selectedPlan.name}
                                        totalAmount={pendingOrder.total_amount}
                                        userEmail={user?.email}
                                        selectedMethod={pendingOrder.payment_method}
                                        onMethodChange={(newM) => setPaymentMethod(newM)}
                                    />
                                </div>

                                {/* Countdown */}
                                {countdown !== null && countdown > 0 && (
                                    <div className="text-center text-xs text-gray-500 mb-3">
                                        <span className="bg-gray-100 rounded-lg px-3 py-1 font-mono font-bold text-gray-700">
                                            ⏱ Sisa Waktu Order: {formatCountdown(countdown)}
                                        </span>
                                    </div>
                                )}
                                {countdown === 0 && (
                                    <div className="text-center text-xs text-red-600 font-bold mb-3 bg-red-50 rounded-lg px-3 py-2">
                                        Order telah kedaluwarsa. Silakan buat pesanan baru jika ingin melanjutkan.
                                    </div>
                                )}

                                {/* Status indicator - auto polling */}
                                <div className="flex items-center justify-center gap-2 text-xs text-gray-500 mb-4 bg-gray-50 py-2.5 rounded-xl border border-gray-100">
                                    <div className="w-2.5 h-2.5 bg-amber-500 rounded-full animate-pulse"></div>
                                    <span>Menunggu konfirmasi Admin Utama... Diperiksa otomatis setiap 5 detik</span>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => setSelectedPlan(null)}
                                        className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs transition"
                                    >
                                        Tutup & Bayar Nanti
                                    </button>
                                    <button
                                        onClick={handleCheckStatus}
                                        disabled={isCheckingStatus}
                                        className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs transition shadow-md flex items-center justify-center gap-2 disabled:opacity-60"
                                    >
                                        {isCheckingStatus ? (
                                            <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> Memeriksa...</>
                                        ) : (
                                            <><Shield className="w-3.5 h-3.5" /> Periksa Status Pembayaran</>
                                        )}
                                    </button>
                                </div>
                            </div>

                        /* === VIEW 1: CHECKOUT FORM === */
                        ) : (
                            <div>
                                <h3 className="text-xl font-bold text-gray-900 mb-1">Checkout Pembayaran</h3>
                                <p className="text-xs text-gray-500 mb-5">Selesaikan pemesanan untuk mengaktifkan paket Premium</p>

                                {/* Plan Selected Card Summary */}
                                <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-4 mb-5 flex justify-between items-center">
                                    <div>
                                        <div className="text-xs font-bold text-blue-900">{selectedPlan.name}</div>
                                        <div className="text-[11px] text-blue-700">
                                            {selectedPlan.code === 'PREMIUM_LIFETIME' ? 'Masa Aktif: Selamanya (Lifetime)' : `Masa Aktif: ${selectedPlan.duration_days} Hari`}
                                        </div>
                                    </div>
                                    <div className="text-lg font-extrabold text-blue-700">
                                        {formatCurrency(selectedPlan.price)}
                                    </div>
                                </div>

                                {/* Customer WhatsApp Phone Number (Optional) */}
                                <div className="mb-4">
                                    <label className="block text-xs font-bold text-gray-700 mb-1.5 flex items-center gap-1.5">
                                        <Phone className="w-3.5 h-3.5 text-gray-500" />
                                        Nomor WhatsApp Pembeli (Opsional)
                                    </label>
                                    <input
                                        type="tel"
                                        value={customerPhone}
                                        onChange={(e) => setCustomerPhone(e.target.value)}
                                        placeholder="Contoh: 082215322757"
                                        className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <p className="text-[10px] text-gray-400 mt-1">Memudahkan admin saat memverifikasi atau menghubungi Anda.</p>
                                </div>

                                {/* Promo Code Input */}
                                <div className="mb-5">
                                    <label className="block text-xs font-bold text-gray-700 mb-1.5">Kode Promo / Diskon</label>
                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <Tag className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                                            <input
                                                type="text"
                                                value={promoCodeInput}
                                                onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                                                placeholder="Contoh: HEMAT20 atau PROMO50"
                                                className="w-full pl-9 pr-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs uppercase font-mono tracking-wider text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleApplyPromo}
                                            disabled={isVerifyingPromo || !promoCodeInput.trim()}
                                            className="px-4 py-2.5 bg-gray-900 hover:bg-black text-white rounded-xl font-bold text-xs transition disabled:opacity-50"
                                        >
                                            {isVerifyingPromo ? 'Gunakan...' : 'Terapkan'}
                                        </button>
                                    </div>
                                    {promoResult && (
                                        <p className="text-[11px] font-medium text-green-600 mt-1.5 flex items-center">
                                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                            Kode promo {promoResult.code} berhasil diterapkan! ({promoResult.discount_value}% diskon)
                                        </p>
                                    )}
                                    {promoError && (
                                        <p className="text-[11px] font-medium text-red-600 mt-1.5 flex items-center">
                                            <AlertCircle className="w-3.5 h-3.5 mr-1" />
                                            {promoError}
                                        </p>
                                    )}
                                </div>

                                {/* Payment Method Selector Preview */}
                                <div className="mb-5">
                                    <label className="block text-xs font-bold text-gray-700 mb-2">Pilihan Metode Pembayaran</label>
                                    <div className="grid grid-cols-3 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setPaymentMethod('QRIS')}
                                            className={`p-3 rounded-2xl border flex flex-col items-center justify-center text-xs transition ${
                                                paymentMethod === 'QRIS'
                                                    ? 'border-blue-600 bg-blue-50/50 text-blue-700 font-bold ring-2 ring-blue-600/20'
                                                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                            }`}
                                        >
                                            <QrCode className="w-5 h-5 mb-1 text-blue-600" />
                                            <span className="font-bold">Barcode QRIS</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setPaymentMethod('E-Wallet')}
                                            className={`p-3 rounded-2xl border flex flex-col items-center justify-center text-xs transition ${
                                                paymentMethod === 'E-Wallet'
                                                    ? 'border-emerald-600 bg-emerald-50/50 text-emerald-700 font-bold ring-2 ring-emerald-600/20'
                                                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                            }`}
                                        >
                                            <Wallet className="w-5 h-5 mb-1 text-emerald-600" />
                                            <span className="font-bold">E-Wallet</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setPaymentMethod('Virtual Account')}
                                            className={`p-3 rounded-2xl border flex flex-col items-center justify-center text-xs transition ${
                                                paymentMethod === 'Virtual Account'
                                                    ? 'border-purple-600 bg-purple-50/50 text-purple-700 font-bold ring-2 ring-purple-600/20'
                                                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                            }`}
                                        >
                                            <Building2 className="w-5 h-5 mb-1 text-purple-600" />
                                            <span className="font-bold">Rekening BRI</span>
                                        </button>
                                    </div>
                                    <p className="text-[10px] text-gray-400 mt-2 text-center">
                                        {paymentMethod === 'QRIS' && 'Scan barcode dengan BCA Mobile, BRImo, DANA, GoPay, OVO, ShopeePay, dll.'}
                                        {paymentMethod === 'E-Wallet' && 'Transfer saldo via DANA, GoPay, atau OVO ke 082215322757 a.n. Muhammad Arbain.'}
                                        {paymentMethod === 'Virtual Account' && 'Transfer ke Rekening Bank BRI 362901036404538 a.n. Muhammad Arbain.'}
                                    </p>
                                </div>

                                {/* Order Price Calculation Summary */}
                                <div className="bg-gray-50 rounded-2xl p-4 mb-5 text-xs space-y-2 border border-gray-200">
                                    <div className="flex justify-between text-gray-600">
                                        <span>Harga Paket</span>
                                        <span>{formatCurrency(selectedPlan.price)}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-600">
                                        <span>Diskon Promo</span>
                                        <span className="text-green-600 font-semibold">
                                            {promoResult ? `- ${formatCurrency(promoResult.discount_amount)}` : 'Rp0'}
                                        </span>
                                    </div>
                                    <div className="border-t border-gray-200 pt-2 flex justify-between text-sm font-bold text-gray-900">
                                        <span>Total Pembayaran</span>
                                        <span className="text-blue-600 font-extrabold text-base">
                                            {formatCurrency(promoResult ? promoResult.total_amount : selectedPlan.price)}
                                        </span>
                                    </div>
                                </div>

                                {/* Notice */}
                                <div className="bg-blue-50/80 border border-blue-200 rounded-xl px-4 py-3 text-xs text-blue-900 mb-5 flex items-start gap-2.5">
                                    <Sparkles className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-600" />
                                    <span>
                                        Klik tombol di bawah untuk membuat pesanan, lalu barcode QRIS / rekening transfer akan langsung ditampilkan untuk Anda bayar.
                                    </span>
                                </div>

                                {/* Pay Button */}
                                <button
                                    onClick={handlePayNow}
                                    disabled={isProcessingPayment}
                                    className="w-full py-4 rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white transition shadow-lg shadow-blue-600/25 flex items-center justify-center active:scale-95 disabled:opacity-50"
                                >
                                    {isProcessingPayment ? (
                                        <span className="flex items-center">
                                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                                            Membuat Pesanan...
                                        </span>
                                    ) : (
                                        <span className="flex items-center">
                                            <Lock className="w-4 h-4 mr-2" />
                                            Lanjutkan ke Pembayaran ({formatCurrency(promoResult ? promoResult.total_amount : selectedPlan.price)})
                                        </span>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </main>
    );
};


export default PricingPage;

