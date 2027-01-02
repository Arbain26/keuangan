import { Link } from 'react-router-dom';
import { ArrowRight, Download } from 'lucide-react';

/**
 * Mobile/PWA native-style onboarding hero card (shown on screens < md).
 */
export function MobilePwaHero({ isAuthenticated, isStandalone, onTriggerInstall, onSkipToContent }) {
  return (
    <section className="md:hidden w-full">
      <div className="relative w-full min-h-[100dvh] flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#041030] via-[#0a276e] to-[#0f3899] text-white px-6 pt-6 pb-8">
        {/* Decorative light curves */}
        <div className="absolute -top-20 -right-20 w-56 h-56 rounded-full bg-sky-400/15 blur-2xl pointer-events-none" />
        <div className="absolute bottom-16 -left-16 w-48 h-48 rounded-full bg-indigo-500/25 blur-2xl pointer-events-none" />

        {/* Step progress bar */}
        <div className="flex items-center justify-between text-xs text-blue-200/95 font-semibold mb-6">
          <div className="flex items-center gap-2.5">
            <span className="tabular-nums tracking-wide">01 / 03</span>
            <div className="flex items-center gap-1.5">
              <span className="w-8 h-1.5 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.6)]" />
              <span className="w-4 h-1.5 rounded-full bg-white/30" />
              <span className="w-4 h-1.5 rounded-full bg-white/30" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onSkipToContent}
              className="text-blue-200/90 hover:text-white text-xs font-semibold cursor-pointer"
            >
              Lewati
            </button>
            <Link to={isAuthenticated ? '/admin' : '/login'} className="text-white font-bold text-xs">
              {isAuthenticated ? 'Dashboard' : 'Masuk'}
            </Link>
          </div>
        </div>

        {/* Brand */}
        <div className="flex items-center gap-2.5 mb-5">
          <img
            src="/pwa-192x192.png"
            alt="Keuangan"
            className="w-9 h-9 rounded-xl object-cover ring-1 ring-white/25 shadow-md"
          />
          <div>
            <p className="text-sm font-black tracking-wide leading-none">KEUANGAN</p>
            <p className="text-[10px] text-blue-200/80 mt-0.5">Kelola Arus Kas Tanpa Batas</p>
          </div>
        </div>

        {/* Headline */}
        <h1 className="text-[2rem] font-extrabold tracking-tight leading-[1.12] mb-3">
          Uangmu.
          <br />
          <span className="text-sky-400">Masa Depanmu.</span>
        </h1>
        <p className="text-xs text-blue-100/85 leading-relaxed max-w-xs mb-5">
          Catat pemasukan, pantau pengeluaran, dan atur anggaran bulanan — semua dalam satu aplikasi praktis.
        </p>

        {/* 3D Wallet + Card Graphic */}
        <div className="relative flex justify-center my-4 select-none pointer-events-none" aria-hidden="true">
          <svg viewBox="0 0 240 165" className="w-56 h-40 drop-shadow-2xl">
            <defs>
              <linearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="55%" stopColor="#2563eb" />
                <stop offset="100%" stopColor="#1e1b4b" />
              </linearGradient>
              <linearGradient id="walletGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1e3a8a" />
                <stop offset="50%" stopColor="#0f2460" />
                <stop offset="100%" stopColor="#071235" />
              </linearGradient>
              <linearGradient id="pedestalGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#051438" stopOpacity="0.9" />
              </linearGradient>
            </defs>

            {/* Base pedestal */}
            <ellipse cx="120" cy="148" rx="76" ry="12" fill="url(#pedestalGrad)" />

            {/* Tilted Credit Card sticking out */}
            <g transform="rotate(-16 125 65)">
              <rect x="74" y="18" width="96" height="60" rx="10" fill="url(#cardGrad)" stroke="#7dd3fc" strokeOpacity="0.4" />
              <rect x="86" y="34" width="16" height="12" rx="2.5" fill="#bae6fd" opacity="0.85" />
              <circle cx="150" cy="58" r="7" fill="#38bdf8" opacity="0.8" />
              <circle cx="143" cy="58" r="7" fill="#818cf8" opacity="0.7" />
            </g>

            {/* Leather Wallet Body */}
            <rect
              x="54"
              y="52"
              width="126"
              height="86"
              rx="18"
              fill="url(#walletGrad)"
              stroke="#60a5fa"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            {/* Stitching line */}
            <rect
              x="61"
              y="59"
              width="112"
              height="72"
              rx="13"
              fill="none"
              stroke="#93c5fd"
              strokeOpacity="0.22"
              strokeDasharray="4 4"
            />
            {/* Wallet Clasp */}
            <rect x="142" y="83" width="44" height="24" rx="10" fill="#172554" stroke="#60a5fa" strokeOpacity="0.5" />
            <circle cx="155" cy="95" r="5.5" fill="#cbd5e1" />
          </svg>
        </div>

        {/* Actions */}
        <div className="space-y-2.5 mt-2">
          <Link
            to={isAuthenticated ? '/admin' : '/register'}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#ffffff] hover:bg-blue-50 text-[#020617] font-extrabold text-sm flex items-center justify-center gap-2 shadow-xl shadow-black/20 active:scale-[0.99] transition"
          >
            <span>{isAuthenticated ? 'Buka Dashboard' : 'Mulai Sekarang'}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          {!isStandalone && (
            <button
              type="button"
              onClick={onTriggerInstall}
              className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-sky-300" />
              <span>Install Aplikasi ke HP (PWA)</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
