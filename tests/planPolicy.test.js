import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PLAN_CODES,
  GRACE_PERIOD_DAYS,
  OCR_UNLIMITED_SOFT_CAP_MONTHLY,
  PLAN_ERROR_CODES,
  PLANS_CONFIG,
  getComparisonTableSections,
} from '../src/config/plans.config.js';
import {
  resolveEffectiveSubscription,
  checkTransactionLimit,
  filterTransactionsByHistory,
  checkCustomCategoryAccess,
  checkBudgetAccess,
  checkOcrAccess,
  checkChartAccess,
  checkExportAccess,
  checkPdfExportAccess,
  parseServerLimitError,
  getMonthKey,
} from '../src/utils/planPolicy.js';

function makeTransactions(count, date = '2026-04-10', category = 'belanja') {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    date,
    category,
    type: 'pengeluaran',
    amount: 10000,
    description: `tx ${i + 1}`,
  }));
}

function makeCustomTransactions(customCount, date = '2026-04-10') {
  return Array.from({ length: customCount }, (_, i) => ({
    id: i + 1,
    date,
    category: `custom_cat_${i + 1}`,
    type: 'pengeluaran',
    amount: 15000,
  }));
}

test('Transaction monthly limit across all 4 plans and exact boundary', () => {
  const tx29 = makeTransactions(29, '2026-04-15');
  const tx30 = makeTransactions(30, '2026-04-15');

  const freeOk = checkTransactionLimit({
    planCode: PLAN_CODES.FREE,
    transactions: tx29,
    targetDate: '2026-04-20',
  });
  assert.equal(freeOk.allowed, true);
  assert.equal(freeOk.remaining, 1);

  const freeFail = checkTransactionLimit({
    planCode: PLAN_CODES.FREE,
    transactions: tx30,
    targetDate: '2026-04-20',
  });
  assert.equal(freeFail.allowed, false);
  assert.equal(freeFail.code, PLAN_ERROR_CODES.TX_MONTHLY_LIMIT_REACHED);
  assert.equal(freeFail.upgradeUrl, '/pricing');

  // Next month resets monthly transaction count for Free
  const freeNextMonth = checkTransactionLimit({
    planCode: PLAN_CODES.FREE,
    transactions: tx30,
    targetDate: '2026-05-01',
  });
  assert.equal(freeNextMonth.allowed, true);

  // Paid plans have unlimited transactions
  [PLAN_CODES.MONTHLY, PLAN_CODES.YEARLY, PLAN_CODES.LIFETIME].forEach((code) => {
    const res = checkTransactionLimit({
      planCode: code,
      transactions: makeTransactions(500, '2026-04-15'),
      targetDate: '2026-04-20',
    });
    assert.equal(res.allowed, true);
    assert.equal(res.limit, null);
  });
});

test('History range restriction filters visibility without deleting stored transactions', () => {
  const now = new Date('2026-04-20T10:00:00Z');
  const txs = [
    { id: 1, date: '2026-04-18', amount: 10000 }, // 2 days ago
    { id: 2, date: '2026-03-21', amount: 20000 }, // 30 days ago (on boundary, visible for Free)
    { id: 3, date: '2026-03-01', amount: 30000 }, // 50 days ago (hidden on Free, visible on 1 Bulan)
    { id: 4, date: '2024-01-15', amount: 40000 }, // > 2 years ago (hidden on 1 Bulan, visible on 1 Tahun & Unlimited)
  ];

  const freeHist = filterTransactionsByHistory({ planCode: PLAN_CODES.FREE, transactions: txs, now });
  assert.equal(freeHist.visibleTransactions.length, 2);
  assert.equal(freeHist.hiddenCount, 2);
  assert.equal(freeHist.restricted, true);
  assert.equal(txs.length, 4, 'Original transaction array must never be mutated/deleted');

  const monthlyHist = filterTransactionsByHistory({ planCode: PLAN_CODES.MONTHLY, transactions: txs, now });
  assert.equal(monthlyHist.visibleTransactions.length, 3);
  assert.equal(monthlyHist.hiddenCount, 1);

  const yearlyHist = filterTransactionsByHistory({ planCode: PLAN_CODES.YEARLY, transactions: txs, now });
  assert.equal(yearlyHist.visibleTransactions.length, 4);
  assert.equal(yearlyHist.hiddenCount, 0);

  const lifetimeHist = filterTransactionsByHistory({ planCode: PLAN_CODES.LIFETIME, transactions: txs, now });
  assert.equal(lifetimeHist.visibleTransactions.length, 4);
  assert.equal(lifetimeHist.hiddenCount, 0);
});

test('Custom category limits across plans, boundary check, and reuse permission', () => {
  // Standard category always allowed even on Free
  const freeStandard = checkCustomCategoryAccess({
    planCode: PLAN_CODES.FREE,
    category: 'belanja',
    existingTransactions: [],
  });
  assert.equal(freeStandard.allowed, true);

  // Free cannot use custom category
  const freeCustom = checkCustomCategoryAccess({
    planCode: PLAN_CODES.FREE,
    category: 'kopi_susu',
    existingTransactions: [],
  });
  assert.equal(freeCustom.allowed, false);
  assert.equal(freeCustom.code, PLAN_ERROR_CODES.CUSTOM_CATEGORY_NOT_ALLOWED);

  // Monthly max 15: 14 ok, reusing 15th ok, adding 16th fails
  const txs14 = makeCustomTransactions(14);
  assert.equal(
    checkCustomCategoryAccess({ planCode: PLAN_CODES.MONTHLY, category: 'baru_15', existingTransactions: txs14 }).allowed,
    true
  );

  const txs15 = makeCustomTransactions(15);
  assert.equal(
    checkCustomCategoryAccess({ planCode: PLAN_CODES.MONTHLY, category: 'custom_cat_1', existingTransactions: txs15 }).allowed,
    true
  );
  const monthlyFail = checkCustomCategoryAccess({
    planCode: PLAN_CODES.MONTHLY,
    category: 'baru_16',
    existingTransactions: txs15,
  });
  assert.equal(monthlyFail.allowed, false);
  assert.equal(monthlyFail.code, PLAN_ERROR_CODES.CUSTOM_CATEGORY_LIMIT_REACHED);

  // Yearly max 50: 49 ok, 51st fails
  const txs50 = makeCustomTransactions(50);
  const yearlyFail = checkCustomCategoryAccess({
    planCode: PLAN_CODES.YEARLY,
    category: 'baru_51',
    existingTransactions: txs50,
  });
  assert.equal(yearlyFail.allowed, false);
  assert.equal(yearlyFail.limit, 50);

  // Unlimited allows 200+ custom categories
  const unlimitedOk = checkCustomCategoryAccess({
    planCode: PLAN_CODES.LIFETIME,
    category: 'baru_201',
    existingTransactions: makeCustomTransactions(200),
  });
  assert.equal(unlimitedOk.allowed, true);
});

test('Monthly budget limits across all plans and edit-existing bypass', () => {
  const freeBudget = checkBudgetAccess({ planCode: PLAN_CODES.FREE, currentBudgetCount: 0 });
  assert.equal(freeBudget.allowed, false);
  assert.equal(freeBudget.code, PLAN_ERROR_CODES.BUDGET_NOT_ALLOWED);

  // Monthly max 5
  assert.equal(checkBudgetAccess({ planCode: PLAN_CODES.MONTHLY, currentBudgetCount: 4 }).allowed, true);
  assert.equal(
    checkBudgetAccess({ planCode: PLAN_CODES.MONTHLY, currentBudgetCount: 5, isEditingExisting: true }).allowed,
    true
  );
  const monthlyFail = checkBudgetAccess({
    planCode: PLAN_CODES.MONTHLY,
    currentBudgetCount: 5,
    isEditingExisting: false,
  });
  assert.equal(monthlyFail.allowed, false);
  assert.equal(monthlyFail.code, PLAN_ERROR_CODES.BUDGET_LIMIT_REACHED);

  // Yearly and Unlimited allow unlimited budgets
  assert.equal(checkBudgetAccess({ planCode: PLAN_CODES.YEARLY, currentBudgetCount: 25 }).allowed, true);
  assert.equal(checkBudgetAccess({ planCode: PLAN_CODES.LIFETIME, currentBudgetCount: 100 }).allowed, true);
});

test('OCR monthly quota, exact boundary, monthly reset, fair-use soft cap, and requestId deduplication', () => {
  const aprLogs30 = Array.from({ length: 30 }, (_, i) => ({
    feature_type: 'ocr',
    period_month: '2026-04',
    request_id: `req_${i}`,
  }));

  // Free disallowed
  assert.equal(
    checkOcrAccess({ planCode: PLAN_CODES.FREE, usageLogs: [], now: new Date('2026-04-10T00:00:00Z') }).allowed,
    false
  );

  // Monthly 30/month: 29 passes, 30 fails
  assert.equal(
    checkOcrAccess({
      planCode: PLAN_CODES.MONTHLY,
      usageLogs: aprLogs30.slice(0, 29),
      now: new Date('2026-04-10T00:00:00Z'),
      requestId: 'req_new_30',
    }).allowed,
    true
  );

  const monthlyBlocked = checkOcrAccess({
    planCode: PLAN_CODES.MONTHLY,
    usageLogs: aprLogs30,
    now: new Date('2026-04-10T00:00:00Z'),
    requestId: 'req_31',
  });
  assert.equal(monthlyBlocked.allowed, false);
  assert.equal(monthlyBlocked.code, PLAN_ERROR_CODES.OCR_QUOTA_EXCEEDED);

  // Duplicate requestId must NOT fail or double count even when at quota boundary
  const dedup = checkOcrAccess({
    planCode: PLAN_CODES.MONTHLY,
    usageLogs: aprLogs30,
    now: new Date('2026-04-10T00:00:00Z'),
    requestId: 'req_5',
  });
  assert.equal(dedup.allowed, true);
  assert.equal(dedup.deduplicated, true);

  // Monthly reset on next month (2026-05)
  const resetMay = checkOcrAccess({
    planCode: PLAN_CODES.MONTHLY,
    usageLogs: aprLogs30,
    now: new Date('2026-05-01T00:00:00Z'),
    requestId: 'req_may_1',
  });
  assert.equal(resetMay.allowed, true);
  assert.equal(resetMay.used, 0);
  assert.equal(resetMay.remaining, 30);

  // Yearly 100/month
  const aprLogs100 = Array.from({ length: 100 }, (_, i) => ({
    feature_type: 'ocr',
    period_month: '2026-04',
    request_id: `yreq_${i}`,
  }));
  assert.equal(
    checkOcrAccess({
      planCode: PLAN_CODES.YEARLY,
      usageLogs: aprLogs100.slice(0, 99),
      now: new Date('2026-04-15T00:00:00Z'),
    }).allowed,
    true
  );
  assert.equal(
    checkOcrAccess({
      planCode: PLAN_CODES.YEARLY,
      usageLogs: aprLogs100,
      now: new Date('2026-04-15T00:00:00Z'),
    }).allowed,
    false
  );

  // Unlimited soft limit (500/month)
  const aprLogs500 = Array.from({ length: OCR_UNLIMITED_SOFT_CAP_MONTHLY }, (_, i) => ({
    feature_type: 'ocr',
    period_month: '2026-04',
    request_id: `ureq_${i}`,
  }));
  const softBlocked = checkOcrAccess({
    planCode: PLAN_CODES.LIFETIME,
    usageLogs: aprLogs500,
    now: new Date('2026-04-15T00:00:00Z'),
    requestId: 'ureq_501',
  });
  assert.equal(softBlocked.allowed, false);
  assert.equal(softBlocked.code, PLAN_ERROR_CODES.OCR_FAIR_USE_EXCEEDED);
});

test('Charts, Export (Excel/CSV), and PDF (Monthly/Yearly) gates per plan', () => {
  // Charts
  assert.equal(checkChartAccess({ planCode: PLAN_CODES.FREE, mode: 'basic' }).allowed, false);
  assert.equal(checkChartAccess({ planCode: PLAN_CODES.MONTHLY, mode: 'basic' }).allowed, true);
  assert.equal(checkChartAccess({ planCode: PLAN_CODES.MONTHLY, mode: 'compare' }).allowed, false);
  assert.equal(checkChartAccess({ planCode: PLAN_CODES.MONTHLY, mode: 'yearly' }).allowed, false);
  assert.equal(checkChartAccess({ planCode: PLAN_CODES.YEARLY, mode: 'compare' }).allowed, true);
  assert.equal(checkChartAccess({ planCode: PLAN_CODES.LIFETIME, mode: 'yearly' }).allowed, true);

  // Exports
  assert.equal(checkExportAccess({ planCode: PLAN_CODES.FREE, format: 'xlsx' }).allowed, false);
  assert.equal(checkExportAccess({ planCode: PLAN_CODES.MONTHLY, format: 'xlsx' }).allowed, true);
  assert.equal(checkExportAccess({ planCode: PLAN_CODES.MONTHLY, format: 'csv' }).allowed, false);
  assert.equal(checkExportAccess({ planCode: PLAN_CODES.YEARLY, format: 'csv' }).allowed, true);
  assert.equal(checkExportAccess({ planCode: PLAN_CODES.LIFETIME, format: 'csv' }).allowed, true);

  // PDF
  assert.equal(checkPdfExportAccess({ planCode: PLAN_CODES.FREE, period: 'month' }).allowed, false);
  assert.equal(checkPdfExportAccess({ planCode: PLAN_CODES.MONTHLY, period: 'month' }).allowed, true);
  assert.equal(checkPdfExportAccess({ planCode: PLAN_CODES.MONTHLY, period: 'year' }).allowed, false);
  assert.equal(checkPdfExportAccess({ planCode: PLAN_CODES.YEARLY, period: 'year' }).allowed, true);
  assert.equal(checkPdfExportAccess({ planCode: PLAN_CODES.LIFETIME, period: 'all' }).allowed, true);
});

test('Expired subscription grace period (3 days) then downgrade to FREE without deleting data', () => {
  const endIso = '2026-04-10T00:00:00.000Z';
  const row = {
    user_id: 'user-1',
    plan_code: PLAN_CODES.YEARLY,
    subscription_status: 'ACTIVE',
    subscription_end: endIso,
  };

  // Before expiry -> ACTIVE on YEARLY
  const active = resolveEffectiveSubscription(row, new Date('2026-04-09T23:59:59.000Z'));
  assert.equal(active.plan_code, PLAN_CODES.YEARLY);
  assert.equal(active.subscription_status, 'ACTIVE');
  assert.equal(active.in_grace_period, false);

  // Day 1 & Day 3 within grace period -> stays YEARLY with in_grace_period = true
  const graceDay1 = resolveEffectiveSubscription(row, new Date('2026-04-11T00:00:00.000Z'));
  assert.equal(graceDay1.plan_code, PLAN_CODES.YEARLY);
  assert.equal(graceDay1.in_grace_period, true);
  assert.equal(graceDay1.grace_days_remaining, 2);

  const graceExactEnd = resolveEffectiveSubscription(
    row,
    new Date(new Date(endIso).getTime() + GRACE_PERIOD_DAYS * 86400000)
  );
  assert.equal(graceExactEnd.plan_code, PLAN_CODES.YEARLY);
  assert.equal(graceExactEnd.in_grace_period, true);

  // Past grace period -> reverts to FREE with data untouched
  const expired = resolveEffectiveSubscription(
    row,
    new Date(new Date(endIso).getTime() + GRACE_PERIOD_DAYS * 86400000 + 1000)
  );
  assert.equal(expired.plan_code, PLAN_CODES.FREE);
  assert.equal(expired.stored_plan_code, PLAN_CODES.YEARLY);
  assert.equal(expired.in_grace_period, false);
  assert.equal(expired.is_expired_reverted_to_free, true);
  assert.equal(expired.subscription_status, 'EXPIRED');

  // Downgraded user retains stored old transactions/budgets, only restricted on new/visibility actions
  const storedBudgets = { makanan: 1000000, belanja: 500000 };
  const budgetAfterDowngrade = checkBudgetAccess({
    planCode: expired.plan_code,
    currentBudgetCount: Object.keys(storedBudgets).length,
  });
  assert.equal(budgetAfterDowngrade.allowed, false);
  assert.equal(Object.keys(storedBudgets).length, 2);
});

test('parseServerLimitError extracts structured PostgreSQL trigger error code & message', () => {
  const err = new Error('PLAN_LIMIT_EXCEEDED:OCR_QUOTA_EXCEEDED:Kuota scan bulan ini habis.');
  const parsed = parseServerLimitError(err);
  assert.equal(parsed.isPlanError, true);
  assert.equal(parsed.code, 'OCR_QUOTA_EXCEEDED');
  assert.equal(parsed.message, 'Kuota scan bulan ini habis.');
  assert.equal(parsed.upgradeUrl, '/pricing');

  const regular = parseServerLimitError(new Error('Network error'));
  assert.equal(regular.isPlanError, false);
});

test('Single source of truth: updating plans.config automatically updates both UI table and enforcement', () => {
  const sections = getComparisonTableSections();
  const allRowLabels = sections.flatMap((s) => s.rows.map((r) => r.label));

  // Unimplemented features must never appear in table
  assert.equal(allRowLabels.some((l) => /dompet|rekening|perangkat|cadangan|backup/i.test(l)), false);

  // Required section titles
  assert.deepEqual(
    sections.map((s) => s.title),
    ['Kapasitas', 'Laporan dan Analisis', 'Otomasi', 'Layanan']
  );

  // Mutate a config value temporarily and verify BOTH table & policy reflect it
  const originalMax = PLANS_CONFIG[PLAN_CODES.MONTHLY].limits.customCategoriesMax;
  try {
    PLANS_CONFIG[PLAN_CODES.MONTHLY].limits.customCategoriesMax = 20;
    const updatedSections = getComparisonTableSections();
    const customRow = updatedSections
      .find((s) => s.id === 'capacity')
      .rows.find((r) => r.id === 'custom_categories');
    assert.equal(customRow.values[PLAN_CODES.MONTHLY], 'Maks 20');

    const policyCheck = checkCustomCategoryAccess({
      planCode: PLAN_CODES.MONTHLY,
      category: 'cat_16',
      existingTransactions: makeCustomTransactions(15),
    });
    assert.equal(policyCheck.allowed, true);
    assert.equal(policyCheck.limit, 20);
  } finally {
    PLANS_CONFIG[PLAN_CODES.MONTHLY].limits.customCategoriesMax = originalMax;
  }

  assert.equal(getMonthKey(new Date('2026-07-09T12:00:00Z')), '2026-07');
});
