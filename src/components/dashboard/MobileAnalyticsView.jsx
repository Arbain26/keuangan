import { useState, useMemo } from 'react';
import { Doughnut, Bar } from 'react-chartjs-2';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Lock,
  Printer,
  Download,
  FileSpreadsheet,
  Sprout,
} from 'lucide-react';

/**
 * Fintech app-style mobile analytics & reports view (< md) matching Screen 3.
 */
export function MobileAnalyticsView({
  chartsLevel = 'full',
  totalIncome = 0,
  totalExpense = 0,
  totalExpenseAmount = 0,
  topCategories = [],
  colorPalette = [],
  categoryChartData,
  categoryChartOptions,
  chartData,
  chartOptions,
  budgets = {},
  displayCurrency,
  getCategoryLabel,
  onSelectTab,
  onExportPdf,
  onExportExcel,
  onExportCsv,
  isExportingPdf,
}) {
  const [segment, setSegment] = useState('spending'); // 'spending' | 'income' | 'cashflow'

  const totalBudgetLimit = Object.values(budgets).reduce(
    (sum, val) => sum + (Number(val) || 0),
    0
  );
  const underBudgetPct =
    totalBudgetLimit > 0
      ? Math.round(((totalBudgetLimit - totalExpense) / totalBudgetLimit) * 100)
      : null;

  // Build rounded Bar chart dataset matching Screen 3 ("Spending Trend")
  const barTrendData = useMemo(() => {
    const labels = chartData?.labels || [];
    const rawDataset = chartData?.datasets?.[0]?.data || [];
    const lastIdx = Math.max(0, rawDataset.length - 1);
    return {
      labels,
      datasets: [
        {
          label: 'Arus Kas',
          data: rawDataset,
          backgroundColor: rawDataset.map((_, i) => (i === lastIdx ? '#0a2c7d' : '#60a5fa')),
          borderRadius: 8,
          borderSkipped: false,
          maxBarThickness: 28,
        },
      ],
    };
  }, [chartData]);

  return (
    <div className="md:hidden space-y-5">
      {/* Native Mobile Analytics Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          aria-label="Kembali ke Beranda"
          className="w-9 h-9 rounded-full bg-white border border-gray-200/90 shadow-sm flex items-center justify-center text-gray-700 hover:bg-gray-50 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <h2 className="text-base font-extrabold text-gray-900 tracking-tight">Analitik</h2>
        <button
          type="button"
          onClick={() => onSelectTab('transactions')}
          aria-label="Lihat Kalender Transaksi"
          className="w-9 h-9 rounded-full bg-white border border-gray-200/90 shadow-sm flex items-center justify-center text-gray-700 hover:bg-gray-50 cursor-pointer"
        >
          <Calendar className="w-4 h-4" />
        </button>
      </div>

      {/* Segment Pill Tabs */}
      <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-gray-200/80 shadow-sm overflow-x-auto">
        {[
          { id: 'spending', label: 'Pengeluaran' },
          { id: 'income', label: 'Pemasukan' },
          { id: 'cashflow', label: 'Tren Kas' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSegment(item.id)}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              segment === item.id
                ? 'bg-[#0a2c7d] text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onSelectTab('budgets')}
          className="py-2 px-3 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-50 whitespace-nowrap cursor-pointer"
        >
          Anggaran
        </button>
      </div>

      {/* Export Action Chips */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onExportPdf}
          disabled={isExportingPdf}
          className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-rose-600 text-white text-[11px] font-bold shadow-sm disabled:opacity-50 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{isExportingPdf ? 'Proses...' : 'PDF'}</span>
        </button>
        <button
          type="button"
          onClick={onExportExcel}
          className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-blue-600 text-white text-[11px] font-bold shadow-sm cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Excel</span>
        </button>
        <button
          type="button"
          onClick={onExportCsv}
          className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-emerald-600 text-white text-[11px] font-bold shadow-sm cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>CSV</span>
        </button>
      </div>

      {chartsLevel === 'none' ? (
        <div className="bg-white border border-gray-200 rounded-3xl p-6 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-extrabold text-gray-900 mb-1">
            Analitik Visual &amp; Grafik Tren
          </h3>
          <p className="text-xs text-gray-600 mb-4">
            Grafik pengeluaran dan tren arus kas tersedia mulai paket 1 Bulan.
          </p>
          <Link
            to="/pricing"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm"
          >
            Lihat Pilihan Paket
          </Link>
        </div>
      ) : (
        <>
          {/* Donut Chart with Centered Total */}
          {segment !== 'cashflow' && (
            <div className="bg-white border border-gray-200/90 rounded-3xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-extrabold text-gray-900">
                  {segment === 'income' ? 'Ringkasan Pemasukan' : 'Pengeluaran Kamu'}
                </h3>
                <span className="text-[11px] font-semibold text-gray-500">Rincian</span>
              </div>

              {segment === 'income' ? (
                <div className="py-6 text-center">
                  <p className="text-xs text-gray-500 mb-1">Total Pemasukan Tercatat</p>
                  <p className="text-2xl font-black text-emerald-600">
                    {displayCurrency(totalIncome)}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-2">
                    Selisih bersih: <strong>{displayCurrency(totalIncome - totalExpense)}</strong>
                  </p>
                </div>
              ) : (
                <>
                  <div className="relative h-52 w-52 mx-auto my-2">
                    <Doughnut
                      data={categoryChartData}
                      options={{
                        ...categoryChartOptions,
                        cutout: '72%',
                      }}
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                      <span className="text-sm font-black text-gray-900 leading-tight truncate max-w-[130px]">
                        {displayCurrency(totalExpenseAmount)}
                      </span>
                      <span className="text-[10px] font-semibold text-gray-400 mt-0.5">
                        Total Keluar
                      </span>
                    </div>
                  </div>

                  {/* 2-Column Category Dot Legend */}
                  {topCategories.length > 0 && (
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 mt-5 pt-4 border-t border-gray-100">
                      {topCategories.map((item, idx) => {
                        const pct =
                          totalExpenseAmount > 0
                            ? Math.round((item.amount / totalExpenseAmount) * 100)
                            : 0;
                        const dotColor = colorPalette[idx % colorPalette.length] || '#3b82f6';
                        return (
                          <div
                            key={item.category}
                            className="flex items-center justify-between gap-1.5 text-xs"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: dotColor }}
                              />
                              <span className="text-gray-700 font-medium truncate">
                                {getCategoryLabel(item.category)}
                              </span>
                            </div>
                            <span className="font-extrabold text-gray-900 shrink-0">{pct}%</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Smart Budget Status Card */}
          <button
            type="button"
            onClick={() => onSelectTab('budgets')}
            className="w-full text-left bg-indigo-50/80 hover:bg-indigo-100/70 border border-indigo-100 rounded-2xl p-4 flex items-center justify-between gap-3 transition cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                <Sprout className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-gray-900 truncate">
                  {underBudgetPct === null
                    ? 'Atur batas anggaran bulananmu!'
                    : underBudgetPct >= 0
                      ? `Hemat ${underBudgetPct}% di bawah batas anggaran!`
                      : `Pengeluaran melebihi anggaran (${Math.abs(underBudgetPct)}%)`}
                </p>
                <p className="text-[11px] text-gray-600 truncate mt-0.5">
                  {underBudgetPct === null
                    ? 'Ketuk untuk mulai memantau pengeluaran per kategori.'
                    : 'Kerja bagus menjaga arus kas tetap terkontrol.'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-indigo-500 shrink-0" />
          </button>

          {/* Spending / Cashflow Trend */}
          <div className="bg-white border border-gray-200/90 rounded-3xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">Tren Arus Kas</h3>
                <p className="text-[11px] text-gray-500">Pergerakan kas bersih per periode</p>
              </div>
            </div>
            <div className="h-48">
              <Bar data={barTrendData} options={chartOptions} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
