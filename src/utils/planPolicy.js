import {
  PLAN_CODES,
  GRACE_PERIOD_DAYS,
  STANDARD_CATEGORY_IDS,
  PLAN_ERROR_CODES,
  getPlanConfig,
} from '../config/plans.config.js';
import { parseSafeDate } from './calculations.js';

const UPGRADE_URL = '/pricing';

export function getMonthKey(dateInput = new Date()) {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}/.test(dateInput)) {
    return dateInput.slice(0, 7);
  }
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function isStandardCategory(category) {
  const clean = String(category || '').trim().toLowerCase();
  if (!clean) return true;
  return STANDARD_CATEGORY_IDS.includes(clean);
}

/**
 * Resolves effective plan status from stored subscription row,
 * enforcing the configured GRACE_PERIOD_DAYS before downgrading to FREE.
 * Never mutates or deletes user data.
 */
export function resolveEffectiveSubscription(subRow, now = new Date(), options = {}) {
  const { isAdmin = false } = options;
  const currentTime = now instanceof Date ? now : new Date(now);

  if (isAdmin) {
    return {
      plan_code: PLAN_CODES.LIFETIME,
      stored_plan_code: PLAN_CODES.LIFETIME,
      subscription_status: 'ACTIVE',
      in_grace_period: false,
      grace_days_remaining: 0,
      is_expired_reverted_to_free: false,
      subscription_end: null,
      entitlements: getPlanConfig(PLAN_CODES.LIFETIME),
    };
  }

  if (!subRow) {
    return {
      plan_code: PLAN_CODES.FREE,
      stored_plan_code: PLAN_CODES.FREE,
      subscription_status: 'FREE',
      in_grace_period: false,
      grace_days_remaining: 0,
      is_expired_reverted_to_free: false,
      subscription_end: null,
      entitlements: getPlanConfig(PLAN_CODES.FREE),
    };
  }

  const storedCode = subRow.plan_code || PLAN_CODES.FREE;
  const storedStatus = subRow.subscription_status || 'FREE';

  if (storedStatus === 'CANCELLED') {
    return {
      ...subRow,
      plan_code: PLAN_CODES.FREE,
      stored_plan_code: storedCode,
      subscription_status: 'CANCELLED',
      in_grace_period: false,
      grace_days_remaining: 0,
      is_expired_reverted_to_free: storedCode !== PLAN_CODES.FREE,
      entitlements: getPlanConfig(PLAN_CODES.FREE),
    };
  }

  if (storedCode === PLAN_CODES.LIFETIME && storedStatus === 'ACTIVE') {
    return {
      ...subRow,
      plan_code: PLAN_CODES.LIFETIME,
      stored_plan_code: PLAN_CODES.LIFETIME,
      subscription_status: 'ACTIVE',
      in_grace_period: false,
      grace_days_remaining: 0,
      is_expired_reverted_to_free: false,
      subscription_end: null,
      entitlements: getPlanConfig(PLAN_CODES.LIFETIME),
    };
  }

  if (storedCode === PLAN_CODES.MONTHLY || storedCode === PLAN_CODES.YEARLY) {
    if (!subRow.subscription_end && storedStatus === 'ACTIVE') {
      return {
        ...subRow,
        plan_code: storedCode,
        stored_plan_code: storedCode,
        subscription_status: 'ACTIVE',
        in_grace_period: false,
        grace_days_remaining: 0,
        is_expired_reverted_to_free: false,
        entitlements: getPlanConfig(storedCode),
      };
    }

    if (subRow.subscription_end) {
      const endDate = new Date(subRow.subscription_end);
      if (!isNaN(endDate.getTime())) {
        if (storedStatus === 'ACTIVE' && endDate >= currentTime) {
          return {
            ...subRow,
            plan_code: storedCode,
            stored_plan_code: storedCode,
            subscription_status: 'ACTIVE',
            in_grace_period: false,
            grace_days_remaining: 0,
            is_expired_reverted_to_free: false,
            entitlements: getPlanConfig(storedCode),
          };
        }

        const graceEnd = new Date(endDate.getTime() + GRACE_PERIOD_DAYS * 86400000);
        if (currentTime <= graceEnd && (storedStatus === 'ACTIVE' || storedStatus === 'EXPIRED' || storedStatus === 'GRACE_PERIOD')) {
          const daysRemaining = Math.max(
            1,
            Math.ceil((graceEnd.getTime() - currentTime.getTime()) / 86400000)
          );
          return {
            ...subRow,
            plan_code: storedCode,
            stored_plan_code: storedCode,
            subscription_status: 'GRACE_PERIOD',
            in_grace_period: true,
            grace_days_remaining: daysRemaining,
            is_expired_reverted_to_free: false,
            entitlements: getPlanConfig(storedCode),
          };
        }

        return {
          ...subRow,
          plan_code: PLAN_CODES.FREE,
          stored_plan_code: storedCode,
          subscription_status: 'EXPIRED',
          in_grace_period: false,
          grace_days_remaining: 0,
          is_expired_reverted_to_free: true,
          entitlements: getPlanConfig(PLAN_CODES.FREE),
        };
      }
    }
  }

  return {
    ...subRow,
    plan_code: PLAN_CODES.FREE,
    stored_plan_code: storedCode,
    subscription_status: storedStatus,
    in_grace_period: false,
    grace_days_remaining: 0,
    is_expired_reverted_to_free: storedCode !== PLAN_CODES.FREE,
    entitlements: getPlanConfig(PLAN_CODES.FREE),
  };
}

export function checkTransactionLimit({ planCode, transactions = [], targetDate = new Date() }) {
  const plan = getPlanConfig(planCode);
  const maxPerMonth = plan.limits.transactionsPerMonth;
  if (maxPerMonth === null) {
    return { allowed: true, code: null, limit: null, used: transactions.length, remaining: null };
  }

  const targetMonth = getMonthKey(targetDate);
  const used = transactions.filter((tx) => getMonthKey(tx.date) === targetMonth).length;
  const allowed = used < maxPerMonth;

  if (!allowed) {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.TX_MONTHLY_LIMIT_REACHED,
      limit: maxPerMonth,
      used,
      remaining: 0,
      upgradeUrl: UPGRADE_URL,
      message: `Batas transaksi bulan ini (${maxPerMonth} transaksi/bulan) pada paket ${plan.name} telah tercapai. Tingkatkan paket untuk transaksi tanpa batas.`,
    };
  }

  return {
    allowed: true,
    code: null,
    limit: maxPerMonth,
    used,
    remaining: Math.max(0, maxPerMonth - used),
  };
}

export function filterTransactionsByHistory({ planCode, transactions = [], now = new Date() }) {
  const plan = getPlanConfig(planCode);
  const historyDays = plan.limits.historyDays;

  if (historyDays === null) {
    return {
      visibleTransactions: transactions,
      hiddenCount: 0,
      historyDays: null,
      restricted: false,
      message: null,
    };
  }

  const refNow = now instanceof Date ? now : new Date(now);
  const cutoff = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate() - historyDays);

  const visibleTransactions = [];
  let hiddenCount = 0;

  transactions.forEach((tx) => {
    const txDate = parseSafeDate(tx.date);
    if (txDate >= cutoff) {
      visibleTransactions.push(tx);
    } else {
      hiddenCount++;
    }
  });

  return {
    visibleTransactions,
    hiddenCount,
    historyDays,
    restricted: hiddenCount > 0,
    upgradeUrl: UPGRADE_URL,
    message:
      hiddenCount > 0
        ? `Ada ${hiddenCount} transaksi lama di luar rentang ${historyDays} hari terakhir yang tetap tersimpan aman. Tingkatkan paket untuk mengakses seluruh riwayat.`
        : null,
  };
}

export function checkCustomCategoryAccess({ planCode, category, existingTransactions = [] }) {
  const cleanCat = String(category || '').trim().toLowerCase();
  if (!cleanCat || isStandardCategory(cleanCat)) {
    return { allowed: true, code: null, isStandard: true };
  }

  const plan = getPlanConfig(planCode);
  const maxCustom = plan.limits.customCategoriesMax;

  if (maxCustom === 0) {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.CUSTOM_CATEGORY_NOT_ALLOWED,
      limit: 0,
      used: 0,
      upgradeUrl: UPGRADE_URL,
      message: 'Kategori kustom tidak tersedia pada paket Free. Tingkatkan paket ke 1 Bulan atau lebih tinggi.',
    };
  }

  if (maxCustom === null) {
    return { allowed: true, code: null, limit: null };
  }

  const existingCustomSet = new Set();
  existingTransactions.forEach((tx) => {
    const c = String(tx.category || '').trim().toLowerCase();
    if (c && !isStandardCategory(c)) {
      existingCustomSet.add(c);
    }
  });

  // Reusing an existing custom category is always permitted within cap
  if (existingCustomSet.has(cleanCat)) {
    return {
      allowed: true,
      code: null,
      limit: maxCustom,
      used: existingCustomSet.size,
      remaining: Math.max(0, maxCustom - existingCustomSet.size),
    };
  }

  if (existingCustomSet.size >= maxCustom) {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.CUSTOM_CATEGORY_LIMIT_REACHED,
      limit: maxCustom,
      used: existingCustomSet.size,
      remaining: 0,
      upgradeUrl: UPGRADE_URL,
      message: `Batas maksimal ${maxCustom} kategori kustom pada paket ${plan.name} telah tercapai. Tingkatkan paket untuk menambah kategori.`,
    };
  }

  return {
    allowed: true,
    code: null,
    limit: maxCustom,
    used: existingCustomSet.size,
    remaining: Math.max(0, maxCustom - existingCustomSet.size),
  };
}

export function checkBudgetAccess({ planCode, currentBudgetCount = 0, isEditingExisting = false }) {
  const plan = getPlanConfig(planCode);
  const maxBudgets = plan.limits.budgetsMax;

  if (maxBudgets === 0) {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.BUDGET_NOT_ALLOWED,
      limit: 0,
      used: currentBudgetCount,
      upgradeUrl: UPGRADE_URL,
      message: 'Fitur anggaran bulanan tersedia mulai paket 1 Bulan. Data lama Anda tetap aman tersimpan; tingkatkan paket untuk mengelola anggaran.',
    };
  }

  if (maxBudgets === null || isEditingExisting) {
    return {
      allowed: true,
      code: null,
      limit: maxBudgets,
      used: currentBudgetCount,
      remaining: maxBudgets === null ? null : Math.max(0, maxBudgets - currentBudgetCount),
    };
  }

  if (currentBudgetCount >= maxBudgets) {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.BUDGET_LIMIT_REACHED,
      limit: maxBudgets,
      used: currentBudgetCount,
      remaining: 0,
      upgradeUrl: UPGRADE_URL,
      message: `Batas maksimal ${maxBudgets} anggaran bulanan pada paket ${plan.name} telah tercapai. Tingkatkan ke paket 1 Tahun untuk anggaran tanpa batas.`,
    };
  }

  return {
    allowed: true,
    code: null,
    limit: maxBudgets,
    used: currentBudgetCount,
    remaining: Math.max(0, maxBudgets - currentBudgetCount),
  };
}

export function checkOcrAccess({
  planCode,
  usageLogs = [],
  now = new Date(),
  requestId = null,
}) {
  const plan = getPlanConfig(planCode);
  const limit = plan.limits.ocrScansPerMonth;
  const currentMonth = getMonthKey(now);

  if (limit === 0) {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.OCR_NOT_ALLOWED,
      used: 0,
      limit: 0,
      remaining: 0,
      periodMonth: currentMonth,
      upgradeUrl: UPGRADE_URL,
      message: 'OCR scan nota berbasis AI tersedia mulai paket 1 Bulan. Tingkatkan paket untuk mulai memindai.',
    };
  }

  // Idempotency check: duplicate requestId is never counted twice
  if (
    requestId &&
    usageLogs.some(
      (log) => log.feature_type === 'ocr' && log.request_id && log.request_id === requestId
    )
  ) {
    const usedThisMonth = usageLogs.filter(
      (log) => log.feature_type === 'ocr' && log.period_month === currentMonth
    ).length;
    return {
      allowed: true,
      deduplicated: true,
      code: null,
      used: usedThisMonth,
      limit,
      remaining: Math.max(0, limit - usedThisMonth),
      periodMonth: currentMonth,
    };
  }

  const usedThisMonth = usageLogs.filter(
    (log) => log.feature_type === 'ocr' && log.period_month === currentMonth
  ).length;

  if (usedThisMonth >= limit) {
    const isSoft = Boolean(plan.limits.ocrIsSoftLimit);
    return {
      allowed: false,
      code: isSoft ? PLAN_ERROR_CODES.OCR_FAIR_USE_EXCEEDED : PLAN_ERROR_CODES.OCR_QUOTA_EXCEEDED,
      used: usedThisMonth,
      limit,
      remaining: 0,
      periodMonth: currentMonth,
      upgradeUrl: UPGRADE_URL,
      message: isSoft
        ? `Batas pemakaian wajar ${limit} scan bulan ini telah tercapai. Hubungi dukungan prioritas jika membutuhkan kapasitas tambahan.`
        : 'Kuota scan bulan ini habis. Tingkatkan paket untuk menambah kuota.',
    };
  }

  return {
    allowed: true,
    deduplicated: false,
    code: null,
    used: usedThisMonth,
    limit,
    remaining: Math.max(0, limit - usedThisMonth),
    periodMonth: currentMonth,
  };
}

export function checkChartAccess({ planCode, mode = 'basic' }) {
  const plan = getPlanConfig(planCode);
  const level = plan.features.chartsLevel;

  if (level === 'none') {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.CHART_NOT_ALLOWED,
      upgradeUrl: UPGRADE_URL,
      message: 'Grafik dan tren arus kas tersedia mulai paket 1 Bulan. Tingkatkan paket untuk melihat grafik interaktif.',
    };
  }

  if ((mode === 'compare' || mode === 'yearly') && !plan.features.comparePeriods) {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.CHART_COMPARE_NOT_ALLOWED,
      upgradeUrl: UPGRADE_URL,
      message: 'Grafik tahunan dan bandingkan periode tersedia mulai paket 1 Tahun. Tingkatkan paket Anda.',
    };
  }

  return { allowed: true, code: null, level };
}

export function checkExportAccess({ planCode, format = 'xlsx' }) {
  const plan = getPlanConfig(planCode);
  const allowedFormats = plan.features.exportFormats || [];
  const normalizedFormat = String(format || 'xlsx').toLowerCase();

  if (allowedFormats.length === 0) {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.EXPORT_NOT_ALLOWED,
      allowedFormats,
      upgradeUrl: UPGRADE_URL,
      message: 'Ekspor laporan tersedia mulai paket 1 Bulan. Tingkatkan paket untuk mengekspor data Anda.',
    };
  }

  if (!allowedFormats.includes(normalizedFormat)) {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.EXPORT_FORMAT_NOT_ALLOWED,
      allowedFormats,
      upgradeUrl: UPGRADE_URL,
      message: `Ekspor format ${normalizedFormat.toUpperCase()} tersedia mulai paket 1 Tahun. Paket ${plan.name} mendukung: ${allowedFormats.join(', ').toUpperCase()}.`,
    };
  }

  return { allowed: true, code: null, allowedFormats };
}

export function checkPdfExportAccess({ planCode, period = 'month' }) {
  const plan = getPlanConfig(planCode);
  const pdfMode = plan.features.pdfMode;

  if (pdfMode === 'none') {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.PDF_NOT_ALLOWED,
      pdfMode,
      upgradeUrl: UPGRADE_URL,
      message: 'Ekspor PDF tersedia mulai paket 1 Bulan. Tingkatkan paket untuk mengunduh laporan PDF.',
    };
  }

  if ((period === 'year' || period === 'all') && pdfMode !== 'monthly_yearly') {
    return {
      allowed: false,
      code: PLAN_ERROR_CODES.PDF_YEARLY_NOT_ALLOWED,
      pdfMode,
      upgradeUrl: UPGRADE_URL,
      message: 'Ekspor PDF laporan tahunan dan semua periode tersedia mulai paket 1 Tahun. Paket 1 Bulan hanya mendukung laporan bulanan.',
    };
  }

  return { allowed: true, code: null, pdfMode };
}

/**
 * Parses structured PostgreSQL trigger error messages:
 * "PLAN_LIMIT_EXCEEDED:<CODE>:<Friendly Indonesian message>"
 */
export function parseServerLimitError(error) {
  const raw = error?.message || error?.details || String(error || '');
  const match = raw.match(/PLAN_LIMIT_EXCEEDED:([A-Z0-9_]+):(.+)/);
  if (!match) {
    return { isPlanError: false, code: null, message: raw, upgradeUrl: null };
  }
  return {
    isPlanError: true,
    code: match[1],
    message: match[2].trim(),
    upgradeUrl: UPGRADE_URL,
  };
}
