import { formatDate, normalizeCategory } from './format';
import { parseSafeDate } from './calculations';

/**
 * Filters visible transactions by search query and active time period.
 */
export function filterDashboardTransactions(visibleTransactions = [], searchTerm = '', activePeriod = 'month') {
  const query = searchTerm.toLowerCase();
  const now = new Date();

  return visibleTransactions.filter((tx) => {
    const matchesSearch =
      (tx.category?.toLowerCase() || '').includes(query) ||
      (tx.description?.toLowerCase() || '').includes(query);

    const tDate = parseSafeDate(tx.date);
    let matchesPeriod = true;

    if (activePeriod === 'week') {
      const startOfWeek = new Date(now);
      const day = now.getDay() || 7;
      startOfWeek.setDate(now.getDate() - day + 1);
      startOfWeek.setHours(0, 0, 0, 0);
      matchesPeriod = tDate >= startOfWeek;
    } else if (activePeriod === 'month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      matchesPeriod = tDate >= startOfMonth;
    } else if (activePeriod === 'year') {
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      matchesPeriod = tDate >= startOfYear;
    }

    return matchesSearch && matchesPeriod;
  });
}

/**
 * Builds line chart datasets for basic (monthly), yearly, or period comparison mode.
 */
export function buildDashboardChartData({
  effectiveChartMode = 'basic',
  visibleTransactions = [],
  filteredTransactions = [],
  emptyLabel = 'Belum Ada Data',
  netCashflowLabel = 'Arus Kas Bersih',
}) {
  if (effectiveChartMode === 'yearly') {
    const currentYear = new Date().getFullYear();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const monthlyIncome = new Array(12).fill(0);
    const monthlyExpense = new Array(12).fill(0);

    visibleTransactions.forEach((tx) => {
      const d = parseSafeDate(tx.date);
      if (d.getFullYear() === currentYear) {
        const m = d.getMonth();
        const amt = Number(tx.amount) || 0;
        if (tx.type === 'pemasukan') monthlyIncome[m] += amt;
        else monthlyExpense[m] += amt;
      }
    });

    return {
      labels: monthNames,
      datasets: [
        {
          label: `Pemasukan ${currentYear}`,
          data: monthlyIncome,
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.08)',
          tension: 0.35,
          fill: true,
          pointRadius: 3,
        },
        {
          label: `Pengeluaran ${currentYear}`,
          data: monthlyExpense,
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239, 68, 68, 0.06)',
          tension: 0.35,
          fill: true,
          pointRadius: 3,
        },
      ],
    };
  }

  if (effectiveChartMode === 'compare') {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    const prevMonthDate = new Date(curYear, curMonth - 1, 1);
    const prevMonth = prevMonthDate.getMonth();
    const prevYear = prevMonthDate.getFullYear();

    const bucketLabels = ['Minggu 1', 'Minggu 2', 'Minggu 3', 'Minggu 4+'];
    const curSeries = [0, 0, 0, 0];
    const prevSeries = [0, 0, 0, 0];

    visibleTransactions.forEach((tx) => {
      const d = parseSafeDate(tx.date);
      const weekIdx = Math.min(3, Math.floor((d.getDate() - 1) / 7));
      const net = tx.type === 'pemasukan' ? Number(tx.amount) || 0 : -(Number(tx.amount) || 0);
      if (d.getMonth() === curMonth && d.getFullYear() === curYear) {
        curSeries[weekIdx] += net;
      } else if (d.getMonth() === prevMonth && d.getFullYear() === prevYear) {
        prevSeries[weekIdx] += net;
      }
    });

    return {
      labels: bucketLabels,
      datasets: [
        {
          label: 'Bulan Ini',
          data: curSeries,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.08)',
          tension: 0.35,
          fill: true,
          pointRadius: 4,
        },
        {
          label: 'Bulan Sebelumnya',
          data: prevSeries,
          borderColor: '#94a3b8',
          backgroundColor: 'rgba(148, 163, 184, 0.06)',
          borderDash: [5, 5],
          tension: 0.35,
          fill: false,
          pointRadius: 4,
        },
      ],
    };
  }

  const aggregatedFlow = {};
  const distinctDates = [];
  filteredTransactions.forEach((tx) => {
    const dateStr = formatDate(tx.date);
    const amount = Number(tx.amount);
    const net = tx.type === 'pemasukan' ? amount : -amount;
    aggregatedFlow[dateStr] = (aggregatedFlow[dateStr] || 0) + net;
    if (!distinctDates.includes(dateStr)) distinctDates.push(dateStr);
  });

  const chartDates = distinctDates.slice(0, 7).reverse();
  const chartNetFlows = chartDates.map((d) => aggregatedFlow[d] || 0);

  return {
    labels: chartDates.length > 0 ? chartDates : [emptyLabel],
    datasets: [
      {
        label: netCashflowLabel,
        data: chartNetFlows.length > 0 ? chartNetFlows : [0],
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.06)',
        tension: 0.4,
        fill: true,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
    ],
  };
}

/**
 * Computes expense category breakdown and top categories for the doughnut chart.
 */
export function buildCategoryBreakdown(filteredTransactions = []) {
  const expenseByCategory = {};
  filteredTransactions.forEach((tx) => {
    if (tx.type === 'pengeluaran') {
      const category = normalizeCategory(tx.category, tx.type);
      expenseByCategory[category] = (expenseByCategory[category] || 0) + Number(tx.amount);
    }
  });

  const sortedCategories = Object.entries(expenseByCategory).sort((a, b) => b[1] - a[1]);
  const totalExpenseAmount = sortedCategories.reduce((acc, curr) => acc + curr[1], 0);

  const topCategories = [];
  let otherSum = 0;
  sortedCategories.forEach(([cat, amount], idx) => {
    if (idx < 4) topCategories.push({ category: cat, amount });
    else otherSum += amount;
  });
  if (otherSum > 0) topCategories.push({ category: 'lainnya', amount: otherSum });

  return { expenseByCategory, topCategories, totalExpenseAmount };
}
