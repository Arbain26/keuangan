/**
 * Glowing 3D violet-blue ringed planet illustration for mobile/PWA auth header.
 */
export function AuthPlanetGraphic() {
  return (
    <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 select-none pointer-events-none" aria-hidden="true">
      <div className="absolute inset-2 rounded-full bg-violet-500/30 blur-xl" />
      <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-lg">
        <defs>
          <radialGradient id="planetCore" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#93c5fd" />
            <stop offset="45%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#4c1d95" />
          </radialGradient>
          <linearGradient id="planetRing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a5b4fc" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.9" />
          </linearGradient>
        </defs>

        {/* Sparkle stars */}
        <circle cx="22" cy="24" r="2" fill="#a78bfa" />
        <circle cx="96" cy="20" r="1.6" fill="#93c5fd" />
        <circle cx="102" cy="88" r="2.2" fill="#c4b5fd" />
        <circle cx="26" cy="96" r="1.5" fill="#818cf8" />

        {/* Back ring arc */}
        <ellipse
          cx="60"
          cy="62"
          rx="48"
          ry="15"
          fill="none"
          stroke="url(#planetRing)"
          strokeWidth="3.5"
          strokeDasharray="150 160"
          transform="rotate(-24 60 62)"
          opacity="0.55"
        />

        {/* Planet sphere */}
        <circle cx="60" cy="60" r="30" fill="url(#planetCore)" />
        {/* Highlight reflection */}
        <ellipse
          cx="49"
          cy="47"
          rx="10"
          ry="6"
          fill="#ffffff"
          opacity="0.28"
          transform="rotate(-30 49 47)"
        />

        {/* Front ring arc */}
        <path
          d="M 16 81 A 48 15 -24 0 0 104 43"
          fill="none"
          stroke="url(#planetRing)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
