import { Check, X, Sparkles, Award, ArrowRight } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { formatCurrency } from '../utils/format';

const TableCheck = () => (
  <div className="flex justify-center">
    <span className="w-6 h-6 rounded-full bg-emerald-100/80 text-emerald-600 flex items-center justify-center shadow-xs">
      <Check className="w-3.5 h-3.5 stroke-[3]" />
    </span>
  </div>
);

const TableCross = () => (
  <div className="flex justify-center">
    <span className="w-6 h-6 rounded-full bg-rose-100/80 text-rose-500 flex items-center justify-center shadow-xs">
      <X className="w-3.5 h-3.5 stroke-[3]" />
    </span>
  </div>
);

/**
 * Shared 4-tier Pricing Cards & Comparison Table used by HomePage and PricingPage.
 */
export function PricingSection({
  plans = [],
  user = null,
  userSub = null,
  onSelectPlan,
  onRequireAuth,
  showComparison = true,
}) {
  const { t, lang } = useLanguage();

  const currentPlanCode = user && userSub?.subscription_status === 'ACTIVE'
    ? userSub.plan_code
    : (user ? 'FREE' : null);

  const isLifetimeOwner = Boolean(user && currentPlanCode === 'PREMIUM_LIFETIME');

  const getPlanFeatures = (code) => {
    if (code === 'FREE') {
      return [
        { text: t('pricing.limit30Monthly'), included: true },
        { text: t('pricing.balanceAndTotals'), included: true },
        { text: t('pricing.history30Days'), included: true },
        { text: t('pricing.chartsAndTrends'), included: false },
        { text: t('pricing.featExcelExport'), included: false },
        { text: t('pricing.featCustomCategory'), included: false },
      ];
    }
    return [
      { text: t('pricing.unlimitedTx'), included: true },
      { text: t('pricing.chartsAndTrends'), included: true },
      { text: t('pricing.featExcelExport'), included: true },
      { text: t('pricing.featCustomCategory'), included: true },
      { text: t('pricing.ocrAutoScan'), included: true },
      { text: t('pricing.budgetAndPdf'), included: true },
    ];
  };

  const getPlanDurationLabel = (code) => {
    if (code === 'FREE') return t('pricing.forever');
    if (code === 'PREMIUM_MONTHLY') return `/ ${t('pricing.perMonth')}`;
    if (code === 'PREMIUM_YEARLY') return `/ ${t('pricing.perYear')}`;
    return t('pricing.oncePay');
  };

  const getPlanSubtitle = (code) => {
    if (code === 'FREE') return t('pricing.freeSubtitle');
    if (code === 'PREMIUM_MONTHLY') return t('pricing.monthlySubtitle');
    if (code === 'PREMIUM_YEARLY') return t('pricing.yearlySubtitle');
    return t('pricing.lifetimeSubtitle');
  };

  const handlePlanClick = (plan) => {
    if (!user) {
      if (onRequireAuth) onRequireAuth(plan);
      return;
    }
    if (onSelectPlan) onSelectPlan(plan);
  };

  const comparisonRows = [
    {
      label: t('pricing.cmpTxLimit'),
      free: t('pricing.limit30Short'),
      monthly: t('pricing.unlimitedShort'),
      yearly: t('pricing.unlimitedShort'),
      lifetime: t('pricing.unlimitedShort'),
    },
    {
      label: t('pricing.cmpHistory'),
      free: t('pricing.history30Short'),
      monthly: t('pricing.unlimitedShort'),
      yearly: t('pricing.unlimitedShort'),
      lifetime: t('pricing.unlimitedShort'),
    },
    {
      label: t('pricing.balanceAndTotals'),
      free: true,
      monthly: true,
      yearly: true,
      lifetime: true,
    },
    {
      label: t('pricing.chartsAndTrends'),
      free: false,
      monthly: true,
      yearly: true,
      lifetime: true,
    },
    {
      label: t('pricing.featExcelExport'),
      free: false,
      monthly: true,
      yearly: true,
      lifetime: true,
    },
    {
      label: t('pricing.featCustomCategory'),
      free: false,
      monthly: true,
      yearly: true,
      lifetime: true,
    },
    {
      label: t('pricing.ocrAutoScan'),
      free: false,
      monthly: true,
      yearly: true,
      lifetime: true,
    },
    {
      label: t('pricing.budgetAndPdf'),
      free: false,
      monthly: true,
      yearly: true,
      lifetime: true,
    },
  ];

  const renderCell = (val) => {
    if (val === true) return <TableCheck />;
    if (val === false) return <TableCross />;
    return <span className="text-xs font-semibold text-gray-700">{val}</span>;
  };

  return (
    <div className="space-y-14">
      {/* 4-Column Pricing Cards (1 col on mobile) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
        {plans.map((plan) => {
          const isPopular = plan.code === 'PREMIUM_YEARLY';
          const isLifetime = plan.code === 'PREMIUM_LIFETIME';
          const isFree = plan.code === 'FREE';
          const isOwned = Boolean(user && currentPlanCode === plan.code);
          const features = getPlanFeatures(plan.code);

          return (
            <div
              key={plan.code}
              className={`relative rounded-2xl p-6 flex flex-col justify-between transition-all ${
                isPopular
                  ? 'bg-white border-2 border-blue-600 shadow-xl shadow-blue-500/10'
                  : isLifetime
                  ? 'bg-gradient-to-b from-amber-50/60 to-white border-2 border-amber-400 shadow-lg'
                  : 'bg-white border border-gray-200 shadow-xs hover:shadow-md'
              }`}
            >
              {isPopular && (
                <span className="absolute -top-3 right-5 px-3 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider shadow-xs">
                  {t('pricing.mostPopular')}
                </span>
              )}
              {isLifetime && (
                <span className="absolute -top-3 right-5 px-3 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wider shadow-xs flex items-center gap-1">
                  <Award className="w-3 h-3" />
                  {t('pricing.bestValue')}
                </span>
              )}

              <div>
                <h3 className="text-lg font-extrabold text-gray-900">{plan.name}</h3>
                <p className="text-xs text-gray-500 mt-1 min-h-[32px]">{getPlanSubtitle(plan.code)}</p>

                <div className="my-5 pb-5 border-b border-gray-100">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-gray-900">
                      {formatCurrency(plan.price, 'IDR', lang)}
                    </span>
                    <span className="text-xs text-gray-500 font-medium">
                      {getPlanDurationLabel(plan.code)}
                    </span>
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs mb-6">
                  {features.map((feat, idx) => (
                    <li key={idx} className={`flex items-start gap-2 ${feat.included ? 'text-gray-700' : 'text-gray-400'}`}>
                      {feat.included ? (
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <X className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <span className={feat.included ? '' : 'line-through'}>{feat.text}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                {isOwned ? (
                  <div className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold text-center">
                    {isLifetime ? t('pricing.youOwnUnlimited') : t('pricing.currentPlan')}
                  </div>
                ) : isLifetimeOwner ? (
                  <div className="w-full py-2.5 px-4 rounded-xl bg-gray-100 text-gray-500 text-xs font-semibold text-center">
                    {t('pricing.coveredByUnlimited')}
                  </div>
                ) : isFree ? (
                  <button
                    type="button"
                    onClick={() => handlePlanClick(plan)}
                    className="w-full py-2.5 px-4 rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs font-bold transition cursor-pointer"
                  >
                    {user ? t('pricing.freePlanLabel') : t('home.ctaStart')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handlePlanClick(plan)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      isPopular
                        ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                        : isLifetime
                        ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-sm'
                        : 'bg-gray-900 hover:bg-gray-800 text-white'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('pricing.choosePlan')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Comparison Table (scrollable horizontally on mobile) */}
      {showComparison && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/70">
            <h3 className="text-base font-bold text-gray-900">{t('pricing.comparisonTitle')}</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-[640px] w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50/40 text-xs font-bold text-gray-700">
                  <th className="py-3.5 px-5">{t('pricing.featureCol')}</th>
                  <th className="py-3.5 px-4 text-center">Free</th>
                  <th className="py-3.5 px-4 text-center">1 Bulan</th>
                  <th className="py-3.5 px-4 text-center text-blue-600">1 Tahun</th>
                  <th className="py-3.5 px-4 text-center text-amber-600">Unlimited</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {comparisonRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-gray-50/60 transition">
                    <td className="py-3.5 px-5 font-medium text-gray-800">{row.label}</td>
                    <td className="py-3.5 px-4 text-center">{renderCell(row.free)}</td>
                    <td className="py-3.5 px-4 text-center">{renderCell(row.monthly)}</td>
                    <td className="py-3.5 px-4 text-center">{renderCell(row.yearly)}</td>
                    <td className="py-3.5 px-4 text-center">{renderCell(row.lifetime)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
