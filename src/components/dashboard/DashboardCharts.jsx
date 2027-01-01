import React from 'react';
import { Line, Doughnut } from 'react-chartjs-2';
import { motion } from 'framer-motion';
import { Lock, GitCompare } from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * Visual charts for cashflow analytics and category breakdown.
 * Respects plan chart entitlements (none / basic / full with period comparison).
 */
export function DashboardCharts({
  chartOptions,
  chartData,
  categoryChartOptions,
  categoryChartData,
  topCategories = [],
  totalExpenseAmount = 0,
  colorPalette = [],
  currency,
  displayCurrency,
  getCategoryLabel,
  t,
  lang = 'id',
  chartsLevel = 'full',
  comparePeriodsAllowed = true,
  chartMode = 'basic',
  onChangeChartMode,
  onLockedChartClick,
}) {
  if (chartsLevel === 'none') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.4 }}
        className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center"
      >
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-base font-extrabold text-gray-900 mb-1">
          {lang === 'en' ? 'Cashflow Charts & Trends' : 'Grafik dan Tren Arus Kas'}
        </h3>
        <p className="text-xs text-gray-600 max-w-md mx-auto mb-4">
          {lang === 'en'
            ? 'Interactive cashflow charts are available starting from the 1 Month plan.'
            : 'Grafik dan tren arus kas tersedia mulai paket 1 Bulan. Tingkatkan paket untuk melihat analisis visual.'}
        </p>
        <Link
          to="/pricing"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition shadow-sm"
        >
          {lang === 'en' ? 'Upgrade Plan' : 'Lihat Paket Langganan'}
        </Link>
      </motion.div>
    );
  }

  const modeButtons = [
    { id: 'basic', label: lang === 'en' ? 'Monthly' : 'Bulanan', locked: false },
    { id: 'yearly', label: lang === 'en' ? 'Yearly' : 'Tahunan', locked: !comparePeriodsAllowed },
    { id: 'compare', label: lang === 'en' ? 'Compare' : 'Bandingkan Periode', locked: !comparePeriodsAllowed },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15, duration: 0.4 }}
      className="grid grid-cols-1 lg:grid-cols-3 gap-6"
    >
      {/* Line Chart */}
      <div className="lg:col-span-2 min-w-0 bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <div>
            <h3 className="text-base font-extrabold text-gray-900">
              {lang === 'en' ? 'Cashflow Analytics' : 'Analitik Arus Kas'}
            </h3>
            <p className="text-xs text-gray-500">
              {chartMode === 'compare'
                ? (lang === 'en' ? 'Current period vs previous period comparison' : 'Perbandingan periode berjalan vs periode sebelumnya')
                : chartMode === 'yearly'
                  ? (lang === 'en' ? '12-month yearly cashflow trend' : 'Tren arus kas 12 bulan tahunan')
                  : (lang === 'en' ? 'Income and expense trends by period' : 'Tren pemasukan dan pengeluaran per periode')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onChangeChartMode && (
              <div className="inline-flex items-center bg-gray-100 p-0.5 rounded-xl border border-gray-200/80">
                {modeButtons.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => {
                      if (btn.locked) {
                        onLockedChartClick && onLockedChartClick(btn.id);
                      } else {
                        onChangeChartMode(btn.id);
                      }
                    }}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition inline-flex items-center gap-1 ${
                      chartMode === btn.id
                        ? 'bg-white text-blue-600 shadow-sm'
                        : btn.locked
                          ? 'text-gray-500 hover:text-gray-800'
                          : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {btn.id === 'compare' && <GitCompare className="w-3 h-3" />}
                    <span>{btn.label}</span>
                    {btn.locked && <Lock className="w-3 h-3 text-amber-600" />}
                  </button>
                ))}
              </div>
            )}
            <span className="text-[10px] font-bold px-2.5 py-1 bg-gray-100 text-gray-700 rounded-lg shrink-0">
              {t ? t('admin.currency') : 'CURRENCY'}: {currency}
            </span>
          </div>
        </div>
        <div className="relative w-full h-72">
          <Line options={chartOptions} data={chartData} />
        </div>
      </div>

      {/* Doughnut Chart */}
      <div className="min-w-0 bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-extrabold text-gray-900">
              {lang === 'en' ? 'Expense Breakdown' : 'Rincian Pengeluaran'}
            </h3>
            <p className="text-xs text-gray-500">
              {t ? t('public.categoryBreakdown') : 'Distribusi alokasi per kategori'}
            </p>
          </div>
        </div>
        <div className="relative w-full h-44">
          <Doughnut options={categoryChartOptions} data={categoryChartData} />
        </div>
        
        {/* Custom Legend */}
        <div className="mt-4 space-y-2 border-t border-gray-100 pt-4 shrink-0">
          {topCategories.length === 0 ? (
            <p className="text-xs text-gray-500 text-center">
              {t ? t('public.noExpenseData') : 'Belum ada data pengeluaran'}
            </p>
          ) : (
            topCategories.map((item, idx) => {
              const percentage = totalExpenseAmount > 0 
                ? ((item.amount / totalExpenseAmount) * 100).toFixed(0) 
                : 0;
              const label = getCategoryLabel ? getCategoryLabel(item.category) : item.category;
              return (
                <div key={item.category} className="flex items-center justify-between gap-2 text-xs text-gray-700">
                  <div className="flex items-center gap-2 min-w-0">
                    <span 
                      className="w-2.5 h-2.5 rounded-full shrink-0" 
                      style={{ backgroundColor: colorPalette[idx % colorPalette.length] || '#3b82f6' }} 
                    />
                    <span className="capitalize truncate font-medium">{label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-gray-600 font-medium font-mono">{displayCurrency(item.amount)}</span>
                    <span className="font-bold text-gray-900 w-10 text-right">{percentage}%</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </motion.div>
  );
}
