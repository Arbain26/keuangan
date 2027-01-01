import React from 'react';
import {
  X, CheckCircle2, AlertCircle, Copy, Shield, Phone, Tag,
  QrCode, Wallet, Building2, Sparkles, Lock,
} from 'lucide-react';
import BarcodePayment from '../BarcodePayment';

/**
 * Checkout, payment instruction, and confirmation modal for PricingPage.
 */
export function CheckoutModal({
  selectedPlan,
  user,
  paymentConfirmed,
  pendingOrder,
  setPendingOrder,
  isProcessingPayment,
  isCheckingStatus,
  customerPhone,
  setCustomerPhone,
  promoCodeInput,
  setPromoCodeInput,
  promoResult,
  promoError,
  isVerifyingPromo,
  paymentMethod,
  setPaymentMethod,
  copiedField,
  countdown,
  formatCountdown,
  formatCurrency,
  onClose,
  onNavigateDashboard,
  onCopyText,
  onCheckStatus,
  onApplyPromo,
  onPayNow,
}) {
  if (!selectedPlan) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => { if (!isProcessingPayment) onClose(); }}
    >
      <div
        className="bg-white rounded-3xl max-w-lg w-full p-6 md:p-8 shadow-2xl relative border border-gray-100 overflow-y-auto max-h-[95vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup modal"
          className="absolute top-5 right-5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition p-1.5 rounded-full"
        >
          <X className="w-5 h-5" />
        </button>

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
              type="button"
              onClick={onNavigateDashboard}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition shadow-lg shadow-blue-600/25 active:scale-[0.98]"
            >
              Buka Dashboard Saya
            </button>
          </div>
        ) : pendingOrder ? (
          <div>
            <div className="text-center mb-5">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2 ${
                pendingOrder.status === 'CANCELLED' || pendingOrder.status === 'EXPIRED'
                  ? 'bg-rose-100 text-rose-600'
                  : 'bg-amber-100 text-amber-600'
              }`}>
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-gray-900">
                {pendingOrder.status === 'CANCELLED'
                  ? 'Pesanan Dibatalkan'
                  : pendingOrder.status === 'EXPIRED'
                    ? 'Pesanan Kedaluwarsa'
                    : 'Menunggu Pembayaran'}
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                {pendingOrder.status === 'CANCELLED' || pendingOrder.status === 'EXPIRED'
                  ? 'Pesanan ini sudah tidak aktif. Silakan buat pesanan baru jika ingin melanjutkan.'
                  : 'Silakan selesaikan pembayaran via Barcode QRIS, E-Wallet, atau Transfer Bank.'}
              </p>
            </div>

            <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 mb-4 text-xs space-y-2">
              <div className="flex justify-between items-center text-gray-700">
                <span className="font-medium">Order ID</span>
                <span className="font-mono font-bold text-gray-900 flex items-center gap-1.5">
                  {pendingOrder.order_id}
                  <button type="button" onClick={() => onCopyText(pendingOrder.order_id, 'orderid')} className="text-amber-600 hover:text-amber-700 p-0.5" title="Salin Order ID">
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

            {pendingOrder.status !== 'CANCELLED' && pendingOrder.status !== 'EXPIRED' && (
              <>
                <div className="mb-4">
                  <BarcodePayment
                    orderId={pendingOrder.order_id}
                    planName={selectedPlan.name}
                    totalAmount={pendingOrder.total_amount}
                    userEmail={user?.email}
                    selectedMethod={pendingOrder.payment_method}
                    onMethodChange={(newM) => {
                      setPaymentMethod(newM);
                      setPendingOrder((prev) => (prev ? { ...prev, payment_method: newM } : prev));
                    }}
                  />
                </div>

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

                <div className="flex items-center justify-center gap-2 text-xs text-gray-500 mb-4 bg-gray-50 py-2.5 rounded-xl border border-gray-100">
                  <div className="w-2.5 h-2.5 bg-amber-500 rounded-full animate-pulse" />
                  <span>Menunggu konfirmasi Admin Utama... Diperiksa otomatis setiap 5 detik</span>
                </div>
              </>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs transition"
              >
                Tutup &amp; Bayar Nanti
              </button>
              <button
                type="button"
                onClick={onCheckStatus}
                disabled={isCheckingStatus}
                className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs transition shadow-md flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isCheckingStatus ? (
                  <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Memeriksa...</>
                ) : (
                  <><Shield className="w-3.5 h-3.5" /> Periksa Status Pembayaran</>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-1">Checkout Pembayaran</h3>
            <p className="text-xs text-gray-500 mb-5">Selesaikan pemesanan untuk mengaktifkan paket Premium</p>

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

            <div className="mb-4">
              <label htmlFor="checkout-phone" className="text-xs font-bold text-gray-700 mb-1.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-gray-500" />
                Nomor WhatsApp Pembeli (Opsional)
              </label>
              <input
                id="checkout-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Contoh: 082215322757"
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-[10px] text-gray-500 mt-1">Memudahkan admin saat memverifikasi atau menghubungi Anda.</p>
            </div>

            <div className="mb-5">
              <label htmlFor="checkout-promo" className="block text-xs font-bold text-gray-700 mb-1.5">Kode Promo / Diskon</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    id="checkout-promo"
                    type="text"
                    value={promoCodeInput}
                    onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                    placeholder="Contoh: HEMAT20 atau PROMO50"
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs uppercase font-mono tracking-wider text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={onApplyPromo}
                  disabled={isVerifyingPromo || !promoCodeInput.trim()}
                  className="px-4 py-2.5 bg-gray-900 hover:bg-black text-white rounded-xl font-bold text-xs transition disabled:opacity-50"
                >
                  {isVerifyingPromo ? 'Gunakan...' : 'Terapkan'}
                </button>
              </div>
              {promoResult && (
                <p className="text-[11px] font-medium text-green-600 mt-1.5 flex items-center">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                  Kode promo {promoResult.code} berhasil diterapkan! (
                  {promoResult.discount_type === 'PERCENTAGE'
                    ? `${promoResult.discount_value}% diskon`
                    : `Potongan ${formatCurrency(promoResult.discount_amount)}`}
                  )
                </p>
              )}
              {promoError && (
                <p className="text-[11px] font-medium text-red-600 mt-1.5 flex items-center">
                  <AlertCircle className="w-3.5 h-3.5 mr-1" />
                  {promoError}
                </p>
              )}
            </div>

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
              <p className="text-[10px] text-gray-500 mt-2 text-center">
                {paymentMethod === 'QRIS' && 'Scan barcode dengan BCA Mobile, BRImo, DANA, GoPay, OVO, ShopeePay, dll.'}
                {paymentMethod === 'E-Wallet' && 'Transfer saldo via DANA, GoPay, atau OVO ke 082215322757 a.n. Muhammad Arbain.'}
                {paymentMethod === 'Virtual Account' && 'Transfer ke Rekening Bank BRI 362901036404538 a.n. Muhammad Arbain.'}
              </p>
            </div>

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

            <div className="bg-blue-50/80 border border-blue-200 rounded-xl px-4 py-3 text-xs text-blue-900 mb-5 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-600" />
              <span>
                Klik tombol di bawah untuk membuat pesanan, lalu barcode QRIS / rekening transfer akan langsung ditampilkan untuk Anda bayar.
              </span>
            </div>

            <button
              type="button"
              onClick={onPayNow}
              disabled={isProcessingPayment}
              className="w-full py-4 rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white transition shadow-lg shadow-blue-600/25 flex items-center justify-center active:scale-95 disabled:opacity-50"
            >
              {isProcessingPayment ? (
                <span className="flex items-center">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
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
  );
}
