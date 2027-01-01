import React, { Fragment } from 'react';
import { Check, X } from 'lucide-react';
import { PLAN_CODES, PLAN_ORDER, PLANS_CONFIG } from '../../config/plans.config';

const TableCheck = () => (
  <div className="flex justify-center">
    <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-sm">
      <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
      <span className="sr-only">Tersedia</span>
    </span>
  </div>
);

const TableCross = () => (
  <div className="flex justify-center">
    <span className="w-6 h-6 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shadow-sm">
      <X className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
      <span className="sr-only">Tidak tersedia</span>
    </span>
  </div>
);

/**
 * Semantic, accessible comparison table driven by plans.config.js.
 */
export function PlanComparisonTable({ comparisonSections = [], isCurrentPlan }) {
  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-20">
      <div className="text-center mb-10">
        <h2 className="text-2xl md:text-3xl font-bold text-gray-900">Perbandingan Paket</h2>
        <p className="text-gray-600 text-xs md:text-sm mt-1">
          Bandingkan kapasitas, laporan, dan dukungan setiap paket secara transparan
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <caption className="sr-only">
            Tabel perbandingan kapasitas dan fitur antara paket Free, 1 Bulan, 1 Tahun, dan Unlimited
          </caption>
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-xs text-gray-800">
              <th
                scope="col"
                className="py-4 px-6 font-bold sticky left-0 z-10 bg-gray-50 border-r border-gray-200/70 min-w-[210px]"
              >
                Fitur
              </th>
              {PLAN_ORDER.map((code) => {
                const planCfg = PLANS_CONFIG[code];
                const active = isCurrentPlan(code);
                const headerColorClass =
                  code === PLAN_CODES.YEARLY
                    ? 'text-blue-600 bg-blue-50/60'
                    : code === PLAN_CODES.LIFETIME
                      ? 'text-orange-600 bg-orange-50/60'
                      : 'text-gray-900';

                return (
                  <th
                    key={code}
                    scope="col"
                    className={`py-4 px-4 font-extrabold text-center align-top ${headerColorClass}`}
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-sm">{planCfg.name}</span>
                      {active && (
                        <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          Paket kamu
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-xs text-gray-800">
            {comparisonSections.map((section) => (
              <Fragment key={section.id}>
                <tr className="bg-gray-50/80 border-t border-gray-200/70">
                  <th
                    colSpan={PLAN_ORDER.length + 1}
                    scope="colgroup"
                    className="py-2.5 px-6 text-[11px] font-extrabold uppercase tracking-wider text-gray-700 sticky left-0 bg-gray-50/95"
                  >
                    {section.title}
                  </th>
                </tr>
                {section.rows.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50/50 transition-colors">
                    <th
                      scope="row"
                      className="py-3.5 px-6 font-medium text-gray-900 sticky left-0 z-10 bg-white border-r border-gray-100"
                    >
                      {row.label}
                    </th>
                    {PLAN_ORDER.map((code) => {
                      const val = row.values[code];
                      const colBg =
                        code === PLAN_CODES.YEARLY
                          ? 'bg-blue-50/20'
                          : code === PLAN_CODES.LIFETIME
                            ? 'bg-orange-50/20'
                            : '';

                      return (
                        <td
                          key={`${row.id}-${code}`}
                          className={`py-3.5 px-4 text-center align-middle ${colBg}`}
                        >
                          {typeof val === 'boolean' ? (
                            val ? <TableCheck /> : <TableCross />
                          ) : (
                            <span className="font-semibold text-gray-800">{val}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
