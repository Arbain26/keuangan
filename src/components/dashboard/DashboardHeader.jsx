import React from 'react';
import { Menu, X, Clock, Crown, LogOut } from 'lucide-react';

/**
 * Top application header component.
 * Conforms to HANDBOOK_CLEANCODE.md Section 4.1 (< 150 lines).
 */
export function DashboardHeader({
  user,
  isAdminUtama,
  currency,
  onSetCurrency,
  userTimezoneLabel,
  currentTime,
  isSidebarOpen,
  onToggleSidebar,
  onLogout,
  t,
  lang
}) {
  const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'U';

  return (
    <header className="fixed top-0 left-0 right-0 w-full h-16 bg-white/95 backdrop-blur-md border-b border-gray-200/80 z-50 flex items-center justify-between gap-2 px-3 sm:px-4 md:px-6">
      <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="md:hidden text-gray-600 hover:text-gray-900 transition p-2 rounded-lg hover:bg-gray-100 active:scale-95 shrink-0"
          aria-label="Toggle Navigation Sidebar"
        >
          {isSidebarOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
        </button>
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="relative shrink-0">
            <img src="/logo.jpg" alt={t('appName')} className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover ring-1 ring-gray-200 shadow-sm" />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full"></span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h1 className="text-sm font-extrabold text-gray-900 tracking-tight leading-tight truncate">{t('appName')}</h1>
              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200/60 rounded shrink-0">PRO</span>
            </div>
            <p className="hidden sm:block text-[10px] text-gray-500 font-medium truncate">{t('header.workspaceSub')}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3 md:gap-4 shrink-0">
        {/* Currency Switcher */}
        <div className="flex items-center bg-gray-100 p-0.5 rounded-xl border border-gray-200/80 shadow-sm shrink-0">
          <button
            type="button"
            onClick={() => onSetCurrency('IDR')}
            className={`px-2 sm:px-2.5 py-1 text-[10px] sm:text-[11px] font-bold rounded-lg transition-all whitespace-nowrap ${
              currency === 'IDR' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
            title="Format Mata Uang: Rupiah (IDR)"
          >
            <span className="sm:hidden">IDR</span>
            <span className="hidden sm:inline">IDR (Rp)</span>
          </button>
          <button
            type="button"
            onClick={() => onSetCurrency('USD')}
            className={`px-2 sm:px-2.5 py-1 text-[10px] sm:text-[11px] font-bold rounded-lg transition-all whitespace-nowrap ${
              currency === 'USD' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
            title="Currency: US Dollar (USD)"
          >
            <span className="sm:hidden">USD</span>
            <span className="hidden sm:inline">USD ($)</span>
          </button>
        </div>

        {/* Live Clock */}
        <div className="hidden lg:flex flex-col items-end border-l border-gray-200 pl-3 md:pl-4">
          <span className="text-[11px] font-bold text-gray-800">
            {currentTime.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
          <span className="text-[10px] font-mono text-gray-500 flex items-center gap-1">
            <Clock className="w-3 h-3 text-gray-500" />
            {currentTime.toLocaleTimeString(lang === 'id' ? 'id-ID' : 'en-US', { hour: '2-digit', minute: '2-digit' })} • {userTimezoneLabel}
          </span>
        </div>

        {/* Profile & Role */}
        <div className="flex items-center gap-2 sm:gap-3 border-l border-gray-200 pl-2 sm:pl-3 md:pl-4 h-9">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
            isAdminUtama ? 'bg-amber-100 border border-amber-300 text-amber-900 shadow-sm' : 'bg-blue-50 border border-blue-200 text-blue-700'
          }`}>
            {isAdminUtama ? <Crown className="w-4 h-4 text-amber-600" /> : initials}
          </div>
          <div className="hidden md:block">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold text-gray-950 capitalize">{user?.user_metadata?.full_name || 'Administrator'}</p>
              {isAdminUtama ? (
                <span className="bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-0.5 shadow-sm">
                  ★ SUPER ADMIN
                </span>
              ) : (
                <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase">
                  PRO MEMBER
                </span>
              )}
            </div>
            <p className="text-[10px] text-gray-500 truncate max-w-[140px]">{user?.email || 'admin@keuangan.id'}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="p-2 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition shrink-0"
            title={t('header.logoutTitle')}
            aria-label={t('header.logoutTitle')}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
