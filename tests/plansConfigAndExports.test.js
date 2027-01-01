import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { buildTransactionsCsvContent } from '../src/utils/csvExport.js';
import {
  PLAN_CODES,
  GRACE_PERIOD_DAYS,
  PLANS_CONFIG,
  getComparisonTableSections,
} from '../src/config/plans.config.js';

test('buildTransactionsCsvContent escapes commas, quotes, newlines and includes UTF-8 BOM', () => {
  const csv = buildTransactionsCsvContent({
    transactions: [
      {
        date: '2026-04-10',
        type: 'pengeluaran',
        category: 'makanan & minuman',
        amount: 25000,
        description: 'Kopi, "Latte"\nSpesial',
      },
      {
        date: '2026-04-11',
        type: 'pemasukan',
        category: 'gaji',
        amount: 5000000,
        description: 'Gaji April',
      },
    ],
    currency: 'IDR',
    exchangeRate: 16200,
  });

  assert.equal(csv.startsWith('\uFEFFTanggal,Tipe,Kategori,Nominal,Mata Uang,Keterangan'), true);
  assert.equal(csv.includes('"Kopi, ""Latte""\nSpesial"'), true);
  assert.equal(csv.includes('2026-04-11,Pemasukan,gaji,5000000,IDR,Gaji April'), true);
});

test('SQL migration exists and matches single-source config limits and grace period', () => {
  const sqlPath = fileURLToPath(
    new URL('../supabase/migrations/20260401_plan_entitlements_and_enforcement.sql', import.meta.url)
  );
  assert.equal(fs.existsSync(sqlPath), true);
  const sql = fs.readFileSync(sqlPath, 'utf8');

  assert.equal(sql.includes(`grace_period_days integer not null default ${GRACE_PERIOD_DAYS}`), true);
  assert.equal(sql.includes('make_interval(days => v_grace_days)'), true);
  assert.equal(sql.includes('create or replace function public.get_effective_subscription'), true);
  assert.equal(sql.includes('create or replace function public.consume_feature_quota'), true);
  assert.equal(sql.includes('create or replace function public.enforce_transaction_limits'), true);
  assert.equal(sql.includes('create or replace function public.enforce_budget_limits'), true);
  assert.equal(sql.includes('idx_monthly_usage_idempotency'), true);
  assert.equal(
    sql.includes(`('FREE', ${PLANS_CONFIG[PLAN_CODES.FREE].limits.transactionsPerMonth}, ${PLANS_CONFIG[PLAN_CODES.FREE].limits.historyDays}, 0, 0, false, 0, 'none', false, '{}', 'none', 'none', ${GRACE_PERIOD_DAYS})`),
    true
  );
});

test('Comparison table renders distinct value propositions across Free, 1 Bulan, 1 Tahun, and Unlimited', () => {
  const sections = getComparisonTableSections();
  const rowsById = Object.fromEntries(
    sections.flatMap((s) => s.rows.map((r) => [r.id, r]))
  );

  assert.equal(rowsById.tx_limit.values[PLAN_CODES.FREE], `${PLANS_CONFIG[PLAN_CODES.FREE].limits.transactionsPerMonth}/bulan`);
  assert.equal(rowsById.tx_limit.values[PLAN_CODES.MONTHLY], 'Tanpa batas');

  assert.equal(rowsById.history_range.values[PLAN_CODES.FREE], '30 hari terakhir');
  assert.equal(rowsById.history_range.values[PLAN_CODES.MONTHLY], '12 bulan terakhir');
  assert.equal(rowsById.history_range.values[PLAN_CODES.YEARLY], 'Tanpa batas');

  assert.equal(rowsById.export_reports.values[PLAN_CODES.FREE], false);
  assert.equal(rowsById.export_reports.values[PLAN_CODES.MONTHLY], 'Excel (.xlsx)');
  assert.equal(rowsById.export_reports.values[PLAN_CODES.YEARLY], 'Excel dan CSV');

  assert.equal(rowsById.export_pdf.values[PLAN_CODES.MONTHLY], 'Laporan bulanan');
  assert.equal(rowsById.export_pdf.values[PLAN_CODES.YEARLY], 'Bulanan dan tahunan');

  assert.equal(rowsById.support.values[PLAN_CODES.FREE], false);
  assert.equal(rowsById.support.values[PLAN_CODES.MONTHLY], 'Email');
  assert.equal(rowsById.support.values[PLAN_CODES.YEARLY], 'Prioritas');
});
