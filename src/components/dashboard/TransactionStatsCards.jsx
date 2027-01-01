import React from 'react';
import { TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

/**
 * Overview statistics cards for revenue, expenses, and net cashflow.
 * Conforms to HANDBOOK_CLEANCODE.md Section 4.1 (< 150 lines).
 */
export function TransactionStatsCards({
  totalIncome,
  totalExpense,
  balance,
  displayCurrency,
  t
}) {
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.08 }
    }
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 12 },
    show: { opacity: 1, y: 0, transition: { duration: 0.3 } }
  };

  return (
    <motion.div 
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="grid grid-cols-1 md:grid-cols-3 gap-6"
    >
      {/* Total Revenue */}
      <motion.div variants={cardVariants} className="bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-1.5 mb-1">
              <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider">{t ? t('public.totalIncome') : 'Total Pemasukan'}</p>
            </div>
            <h3 className="text-xl sm:text-2xl xl:text-3xl font-extrabold text-gray-900 tracking-tight break-words">
              {displayCurrency(totalIncome)}
            </h3>
            <p className="text-[11px] text-emerald-700 font-medium mt-2 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>{t ? t('transactions.income') : 'Pemasukan'}</span>
            </p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-xl group-hover:scale-110 transition-transform shrink-0">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
          </div>
        </div>
      </motion.div>

      {/* Total Expenses */}
      <motion.div variants={cardVariants} className="bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-1.5 mb-1">
              <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider">{t ? t('public.totalExpense') : 'Total Pengeluaran'}</p>
            </div>
            <h3 className="text-xl sm:text-2xl xl:text-3xl font-extrabold text-gray-900 tracking-tight break-words">
              {displayCurrency(totalExpense)}
            </h3>
            <p className="text-[11px] text-rose-700 font-medium mt-2 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
              <span>{t ? t('transactions.expense') : 'Pengeluaran'}</span>
            </p>
          </div>
          <div className="p-3 bg-rose-50 text-rose-600 border border-rose-100 rounded-xl group-hover:scale-110 transition-transform shrink-0">
            <TrendingDown className="w-5 h-5 text-rose-600" />
          </div>
        </div>
      </motion.div>

      {/* Net Cashflow */}
      <motion.div variants={cardVariants} className="bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-1.5 mb-1">
              <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider">{t ? t('public.netCashflow') : 'Saldo Bersih'}</p>
            </div>
            <h3 className={cn(
              "text-xl sm:text-2xl xl:text-3xl font-extrabold tracking-tight break-words",
              balance >= 0 ? "text-gray-900" : "text-rose-600"
            )}>
              {displayCurrency(balance)}
            </h3>
            <p className="text-[11px] text-blue-700 font-medium mt-2 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
              <span>{t ? t('public.balance') : 'Saldo'}</span>
            </p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 border border-blue-100 rounded-xl group-hover:scale-110 transition-transform shrink-0">
            <Wallet className="w-5 h-5 text-blue-600" />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
