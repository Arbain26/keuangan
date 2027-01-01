/**
 * Single Source of Truth for subscription plans, capacity limits, feature gates,
 * and comparison table definitions.
 *
 * Updating any limit or feature here automatically updates:
 * 1. The PricingPage comparison table & plan cards
 * 2. The enforcement engine (src/utils/planPolicy.js & subscriptionEngine.js)
 * 3. Client error messages and upgrade prompts
 */

export const PLAN_CODES = {
  FREE: 'FREE',
  MONTHLY: 'PREMIUM_MONTHLY',
  YEARLY: 'PREMIUM_YEARLY',
  LIFETIME: 'PREMIUM_LIFETIME',
};

export const PLAN_ORDER = [
  PLAN_CODES.FREE,
  PLAN_CODES.MONTHLY,
  PLAN_CODES.YEARLY,
  PLAN_CODES.LIFETIME,
];

export const GRACE_PERIOD_DAYS = 3;
export const OCR_UNLIMITED_SOFT_CAP_MONTHLY = 500;
export const SUPPORT_EMAIL = 'dukungan@keuangan.app';

export const STANDARD_CATEGORY_IDS = [
  'makanan & minuman',
  'transportasi',
  'pendidikan',
  'belanja',
  'hiburan',
  'utilitas',
  'kesehatan',
  'gaji',
  'investasi',
  'lainnya',
];

export const PLAN_ERROR_CODES = {
  TX_MONTHLY_LIMIT_REACHED: 'TX_MONTHLY_LIMIT_REACHED',
  HISTORY_RANGE_RESTRICTED: 'HISTORY_RANGE_RESTRICTED',
  CUSTOM_CATEGORY_NOT_ALLOWED: 'CUSTOM_CATEGORY_NOT_ALLOWED',
  CUSTOM_CATEGORY_LIMIT_REACHED: 'CUSTOM_CATEGORY_LIMIT_REACHED',
  BUDGET_NOT_ALLOWED: 'BUDGET_NOT_ALLOWED',
  BUDGET_LIMIT_REACHED: 'BUDGET_LIMIT_REACHED',
  OCR_NOT_ALLOWED: 'OCR_NOT_ALLOWED',
  OCR_QUOTA_EXCEEDED: 'OCR_QUOTA_EXCEEDED',
  OCR_FAIR_USE_EXCEEDED: 'OCR_FAIR_USE_EXCEEDED',
  CHART_NOT_ALLOWED: 'CHART_NOT_ALLOWED',
  CHART_COMPARE_NOT_ALLOWED: 'CHART_COMPARE_NOT_ALLOWED',
  EXPORT_NOT_ALLOWED: 'EXPORT_NOT_ALLOWED',
  EXPORT_FORMAT_NOT_ALLOWED: 'EXPORT_FORMAT_NOT_ALLOWED',
  PDF_NOT_ALLOWED: 'PDF_NOT_ALLOWED',
  PDF_YEARLY_NOT_ALLOWED: 'PDF_YEARLY_NOT_ALLOWED',
};

export const PLANS_CONFIG = {
  [PLAN_CODES.FREE]: {
    code: PLAN_CODES.FREE,
    name: 'Free',
    dbName: 'FREE',
    defaultPrice: 0,
    durationDays: null,
    subscriptionType: 'FREE',
    subtitle: 'Cocok untuk pencatatan dasar harian',
    limits: {
      transactionsPerMonth: 30,
      historyDays: 30,
      customCategoriesMax: 0,
      ocrScansPerMonth: 0,
      ocrIsSoftLimit: false,
      budgetsMax: 0,
    },
    features: {
      balanceAndTotals: true,
      chartsLevel: 'none', // 'none' | 'basic' | 'full'
      comparePeriods: false,
      exportFormats: [], // [] | ['xlsx'] | ['xlsx', 'csv']
      pdfMode: 'none', // 'none' | 'monthly' | 'monthly_yearly'
      supportLevel: 'none', // 'none' | 'email' | 'priority'
    },
  },
  [PLAN_CODES.MONTHLY]: {
    code: PLAN_CODES.MONTHLY,
    name: '1 Bulan',
    dbName: 'Premium 1 Bulan',
    defaultPrice: 29000,
    durationDays: 30,
    subscriptionType: 'FIXED_DURATION',
    subtitle: 'Akses penuh 30 hari dengan kapasitas bulanan',
    limits: {
      transactionsPerMonth: null, // null = tanpa batas
      historyDays: 365, // 12 bulan terakhir
      customCategoriesMax: 15,
      ocrScansPerMonth: 30,
      ocrIsSoftLimit: false,
      budgetsMax: 5,
    },
    features: {
      balanceAndTotals: true,
      chartsLevel: 'basic',
      comparePeriods: false,
      exportFormats: ['xlsx'],
      pdfMode: 'monthly',
      supportLevel: 'email',
    },
  },
  [PLAN_CODES.YEARLY]: {
    code: PLAN_CODES.YEARLY,
    name: '1 Tahun',
    dbName: 'Premium 1 Tahun',
    defaultPrice: 79000,
    durationDays: 365,
    subscriptionType: 'FIXED_DURATION',
    subtitle: 'Kapasitas lebih luas, analisis lengkap, hemat tahunan',
    limits: {
      transactionsPerMonth: null,
      historyDays: null, // tanpa batas
      customCategoriesMax: 50,
      ocrScansPerMonth: 100,
      ocrIsSoftLimit: false,
      budgetsMax: null, // tanpa batas
    },
    features: {
      balanceAndTotals: true,
      chartsLevel: 'full',
      comparePeriods: true,
      exportFormats: ['xlsx', 'csv'],
      pdfMode: 'monthly_yearly',
      supportLevel: 'priority',
    },
  },
  [PLAN_CODES.LIFETIME]: {
    code: PLAN_CODES.LIFETIME,
    name: 'Unlimited',
    dbName: 'Premium Unlimited',
    defaultPrice: 119999,
    durationDays: null,
    subscriptionType: 'LIFETIME',
    subtitle: 'Sekali bayar seumur hidup tanpa batas kapasitas',
    limits: {
      transactionsPerMonth: null,
      historyDays: null,
      customCategoriesMax: null,
      ocrScansPerMonth: OCR_UNLIMITED_SOFT_CAP_MONTHLY,
      ocrIsSoftLimit: true,
      budgetsMax: null,
    },
    features: {
      balanceAndTotals: true,
      chartsLevel: 'full',
      comparePeriods: true,
      exportFormats: ['xlsx', 'csv'],
      pdfMode: 'monthly_yearly',
      supportLevel: 'priority',
    },
  },
};

export const DEFAULT_PLANS = PLAN_ORDER.map((code, index) => {
  const plan = PLANS_CONFIG[code];
  const ids = ['plan-free', 'plan-monthly', 'plan-yearly', 'plan-lifetime'];
  return {
    id: ids[index],
    name: plan.dbName,
    code: plan.code,
    price: plan.defaultPrice,
    duration_days: plan.durationDays,
    subscription_type: plan.subscriptionType,
    is_active: true,
  };
});

export function getPlanConfig(planCode) {
  return PLANS_CONFIG[planCode] || PLANS_CONFIG[PLAN_CODES.FREE];
}

function formatTransactionLimitCell(plan) {
  const n = plan.limits.transactionsPerMonth;
  if (n === null) return 'Tanpa batas';
  return `${n}/bulan`;
}

function formatHistoryCell(plan) {
  const days = plan.limits.historyDays;
  if (days === null) return 'Tanpa batas';
  if (days >= 365 && days % 365 === 0) {
    return `${(days / 365) * 12} bulan terakhir`;
  }
  return `${days} hari terakhir`;
}

function formatMaxLimitCell(value) {
  if (value === 0) return false;
  if (value === null) return 'Tanpa batas';
  return `Maks ${value}`;
}

function formatChartsCell(plan) {
  const level = plan.features.chartsLevel;
  if (level === 'none') return false;
  if (level === 'basic') return 'Dasar (bulanan)';
  if (plan.code === PLAN_CODES.YEARLY) {
    return 'Lengkap (bulanan, tahunan, bandingkan periode)';
  }
  return 'Lengkap';
}

function formatExportCell(plan) {
  const formats = plan.features.exportFormats;
  if (!formats || formats.length === 0) return false;
  if (formats.includes('xlsx') && formats.includes('csv')) return 'Excel dan CSV';
  if (formats.includes('xlsx')) return 'Excel (.xlsx)';
  return formats.join(', ').toUpperCase();
}

function formatPdfCell(plan) {
  const mode = plan.features.pdfMode;
  if (mode === 'none') return false;
  if (mode === 'monthly') return 'Laporan bulanan';
  return 'Bulanan dan tahunan';
}

function formatOcrCell(plan) {
  const max = plan.limits.ocrScansPerMonth;
  if (max === 0) return false;
  if (plan.limits.ocrIsSoftLimit) {
    return `Tanpa batas (pemakaian wajar maks ${max}/bulan)`;
  }
  return `${max} scan/bulan`;
}

function formatSupportCell(plan) {
  const level = plan.features.supportLevel;
  if (level === 'none') return false;
  if (level === 'email') return 'Email';
  return 'Prioritas';
}

/**
 * Generates comparison table sections and rows directly from PLANS_CONFIG.
 * Only includes features that actually exist in the application.
 */
export function getComparisonTableSections() {
  const buildValues = (formatter) => ({
    [PLAN_CODES.FREE]: formatter(PLANS_CONFIG[PLAN_CODES.FREE]),
    [PLAN_CODES.MONTHLY]: formatter(PLANS_CONFIG[PLAN_CODES.MONTHLY]),
    [PLAN_CODES.YEARLY]: formatter(PLANS_CONFIG[PLAN_CODES.YEARLY]),
    [PLAN_CODES.LIFETIME]: formatter(PLANS_CONFIG[PLAN_CODES.LIFETIME]),
  });

  return [
    {
      id: 'capacity',
      title: 'Kapasitas',
      rows: [
        {
          id: 'tx_limit',
          label: 'Batas transaksi',
          values: buildValues(formatTransactionLimitCell),
        },
        {
          id: 'history_range',
          label: 'Riwayat transaksi',
          values: buildValues(formatHistoryCell),
        },
        {
          id: 'custom_categories',
          label: 'Kategori kustom',
          values: buildValues((p) => formatMaxLimitCell(p.limits.customCategoriesMax)),
        },
        {
          id: 'monthly_budgets',
          label: 'Anggaran bulanan',
          values: buildValues((p) => formatMaxLimitCell(p.limits.budgetsMax)),
        },
      ],
    },
    {
      id: 'reports',
      title: 'Laporan dan Analisis',
      rows: [
        {
          id: 'balance_totals',
          label: 'Saldo dan total pemasukan/pengeluaran',
          values: buildValues((p) => p.features.balanceAndTotals),
        },
        {
          id: 'charts_trends',
          label: 'Grafik dan tren arus kas',
          values: buildValues(formatChartsCell),
        },
        {
          id: 'export_reports',
          label: 'Ekspor laporan',
          values: buildValues(formatExportCell),
        },
        {
          id: 'export_pdf',
          label: 'Ekspor PDF',
          values: buildValues(formatPdfCell),
        },
      ],
    },
    {
      id: 'automation',
      title: 'Otomasi',
      rows: [
        {
          id: 'ocr_scan',
          label: 'OCR scan nota berbasis AI',
          values: buildValues(formatOcrCell),
        },
      ],
    },
    {
      id: 'service',
      title: 'Layanan',
      rows: [
        {
          id: 'support',
          label: 'Dukungan',
          values: buildValues(formatSupportCell),
        },
      ],
    },
  ];
}
