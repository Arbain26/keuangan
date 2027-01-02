import { useState } from 'react';
import {
  Eye,
  EyeOff,
  Plus,
  Camera,
  Target,
  BarChart3,
  ArrowRight,
  Wallet,
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  Utensils,
  Car,
  Zap,
  HeartPulse,
  GraduationCap,
  Briefcase,
  Sparkles,
} from 'lucide-react';

function getCategoryVisual(category, type) {
  const clean = String(category || '').toLowerCase();
  if (type === 'pemasukan' || clean.includes('gaji') || clean.includes('investasi')) {
    return { Icon: Briefcase, bg: 'bg-blue-100 text-blue-700' };
  }
  if (clean.includes('makan') || clean.includes('minum')) {
    return { Icon: Utensils, bg: 'bg-emerald-100 text-emerald-700' };
  }
  if (clean.includes('transport')) {
    return { Icon: Car, bg: 'bg-amber-100 text-amber-700' };
  }
  if (clean.includes('belanja')) {
    return { Icon: ShoppingBag, bg: 'bg-rose-100 text-rose-700' };
  }
  if (clean.includes('kesehatan')) {
    return { Icon: HeartPulse, bg: 'bg-pink-100 text-pink-700' };
  }
  if (clean.includes('pendidikan')) {
    return { Icon: GraduationCap, bg: 'bg-indigo-100 text-indigo-700' };
  }
  if (clean.includes('utilitas') || clean.includes('listrik')) {
    return { Icon: Zap, bg: 'bg-cyan-100 text-cyan-700' };
  }
  return { Icon: Sparkles, bg: 'bg-violet-100 text-violet-700' };
}

/**
 * Fintech app-style mobile dashboard home view (< md).
 */
export function MobileHomeOverview({
  balance,
  totalIncome,
  totalExpense,
  activePeriod,
  onSelectPeriod,
  recentTransactions = [],
  displayCurrency,
  displayDate,
  getCategoryLabel,
  onSelectTab,
  onTriggerScanReceipt,
}) {
  const [hideBalance, setHideBalance] = useState(false);

  const periods = [
    { id: 'month', label: 'Bulan Ini' },
    { id: 'week', label: 'Minggu Ini' },
    { id: 'year', label: 'Tahun Ini' },
    { id: 'all', label: 'Semua' },
  ];

  const savingsRatio =
    totalIncome > 0
      ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100)
      : 0;

  return (
    <div className="md:hidden space-y-5">
      {/* Period Selector Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {periods.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectPeriod(p.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              activePeriod === p.id
                ? 'bg-[#0a2c7d] text-white shadow-sm'
                : 'bg-white text-gray-600 border border-gray-200'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Royal Blue Balance Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#061a4e] via-[#0c3294] to-[#082063] text-white p-5 shadow-xl shadow-blue-950/20">
        <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-sky-400/15 blur-2xl pointer-events-none" />

        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-sky-400/20 border border-sky-300/30 flex items-center justify-center">
              <Wallet className="w-3.5 h-3.5 text-sky-300" />
            </span>
            <span className="text-xs font-semibold text-blue-100">Total Saldo</span>
            <button
              type="button"
              onClick={() => setHideBalance((prev) => !prev)}
              aria-label={hideBalance ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
              className="text-blue-200 hover:text-white p-1 rounded-lg transition cursor-pointer"
            >
              {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <BarChart3 className="w-4 h-4 text-sky-300/90" />
        </div>

        <div className="flex items-end justify-between gap-2 mb-4">
          <div className="text-2xl sm:text-3xl font-black tracking-tight truncate">
            {hideBalance ? 'Rp ••••••••' : displayCurrency(balance)}
          </div>
          {totalIncome > 0 && (
            <div className="shrink-0 text-right">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-400/20 border border-sky-300/25 text-[10px] font-bold text-sky-200">
                {savingsRatio >= 0 ? `+${savingsRatio}%` : `${savingsRatio}%`}
              </span>
              <p className="text-[10px] text-blue-200/75 mt-0.5">rasio sisa kas</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/10 text-xs">
          <div className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2">
            <TrendingUp className="w-4 h-4 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] text-blue-200/80">Pemasukan</p>
              <p className="font-bold text-white truncate">
                {hideBalance ? 'Rp •••••' : displayCurrency(totalIncome)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2">
            <TrendingDown className="w-4 h-4 text-rose-300 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] text-blue-200/80">Pengeluaran</p>
              <p className="font-bold text-white truncate">
                {hideBalance ? 'Rp •••••' : displayCurrency(totalExpense)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Quick Action Buttons */}
      <div className="grid grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => onSelectTab('transactions')}
          className="flex flex-col items-center gap-1.5 group cursor-pointer"
        >
          <span className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center shadow-sm group-active:scale-95 transition">
            <Plus className="w-5 h-5 stroke-[2.4]" />
          </span>
          <span className="text-[11px] font-bold text-gray-700">Catat</span>
        </button>

        <button
          type="button"
          onClick={onTriggerScanReceipt}
          className="flex flex-col items-center gap-1.5 group cursor-pointer"
        >
          <span className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center shadow-sm group-active:scale-95 transition">
            <Camera className="w-5 h-5 stroke-[2.1]" />
          </span>
          <span className="text-[11px] font-bold text-gray-700">Scan Nota</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('budgets')}
          className="flex flex-col items-center gap-1.5 group cursor-pointer"
        >
          <span className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center shadow-sm group-active:scale-95 transition">
            <Target className="w-5 h-5 stroke-[2.1]" />
          </span>
          <span className="text-[11px] font-bold text-gray-700">Anggaran</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('reports')}
          className="flex flex-col items-center gap-1.5 group cursor-pointer"
        >
          <span className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center shadow-sm group-active:scale-95 transition">
            <BarChart3 className="w-5 h-5 stroke-[2.1]" />
          </span>
          <span className="text-[11px] font-bold text-gray-700">Analitik</span>
        </button>
      </div>

      {/* Recent Transactions List */}
      <div className="bg-white rounded-3xl border border-gray-200/90 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3.5">
          <h3 className="text-sm font-extrabold text-gray-900">Transaksi Terbaru</h3>
          <button
            type="button"
            onClick={() => onSelectTab('transactions')}
            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            <span>Lihat semua</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-xs text-gray-500 mb-3">Belum ada transaksi pada periode ini.</p>
            <button
              type="button"
              onClick={() => onSelectTab('transactions')}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
            >
              + Tambah Transaksi Pertama
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {recentTransactions.slice(0, 6).map((tx) => {
              const { Icon, bg } = getCategoryVisual(tx.category, tx.type);
              const isIncome = tx.type === 'pemasukan';
              return (
                <div key={tx.id} className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${bg}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 truncate">
                        {getCategoryLabel(tx.category)}
                      </p>
                      <p className="text-[11px] text-gray-500 truncate capitalize">
                        {tx.description || (isIncome ? 'Pemasukan' : 'Pengeluaran')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs font-extrabold ${
                        isIncome ? 'text-emerald-600' : 'text-gray-900'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {displayCurrency(tx.amount)}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{displayDate(tx.date)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
