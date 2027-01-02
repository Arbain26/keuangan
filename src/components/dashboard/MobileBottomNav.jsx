import { Home, BarChart3, ArrowLeftRight, Target, User } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Native fintech bottom tab navigation bar for mobile & PWA (< md).
 */
export function MobileBottomNav({ activeTab, onSelectTab }) {
  const leftTabs = [
    { id: 'dashboard', label: 'Beranda', icon: Home },
    { id: 'reports', label: 'Analitik', icon: BarChart3 },
  ];

  const rightTabs = [
    { id: 'budgets', label: 'Anggaran', icon: Target },
    { id: 'profile', label: 'Profil', icon: User },
  ];

  const renderTab = (tab) => {
    const Icon = tab.icon;
    const isActive = activeTab === tab.id;
    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => onSelectTab(tab.id)}
        className={cn(
          'flex-1 flex flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-bold transition cursor-pointer',
          isActive ? 'text-blue-600' : 'text-gray-400 hover:text-gray-700'
        )}
      >
        <Icon className={cn('w-5 h-5', isActive ? 'stroke-[2.5]' : 'stroke-[1.8]')} />
        <span>{tab.label}</span>
      </button>
    );
  };

  const isTransactionsActive = activeTab === 'transactions';

  return (
    <nav
      aria-label="Navigasi Bawah Mobile"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200/90 px-2 pb-2 pt-1.5 shadow-[0_-6px_24px_rgba(15,23,42,0.06)]"
    >
      <div className="flex items-center justify-between max-w-md mx-auto">
        {leftTabs.map(renderTab)}

        {/* Center Floating Action Button */}
        <div className="flex-1 flex flex-col items-center justify-center -mt-7">
          <button
            type="button"
            onClick={() => onSelectTab('transactions')}
            aria-label="Catat atau lihat transaksi"
            className={cn(
              'w-14 h-14 rounded-full flex items-center justify-center text-white shadow-xl ring-4 ring-white transition transform active:scale-95 cursor-pointer',
              isTransactionsActive
                ? 'bg-gradient-to-tr from-blue-700 to-indigo-600 shadow-blue-700/35'
                : 'bg-gradient-to-tr from-blue-600 to-sky-500 shadow-blue-600/30'
            )}
          >
            <ArrowLeftRight className="w-6 h-6 stroke-[2.2]" />
          </button>
          <span
            className={cn(
              'text-[10px] font-bold mt-0.5',
              isTransactionsActive ? 'text-blue-600' : 'text-gray-400'
            )}
          >
            Transaksi
          </span>
        </div>

        {rightTabs.map(renderTab)}
      </div>
    </nav>
  );
}
