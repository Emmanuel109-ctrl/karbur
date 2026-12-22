// Illustrations vectorielles sobres (palette anthracite et accents doux).
// Aucun aplat noir : les formes combinent gris chauds, sauge, sable et ardoise.

export function BrandScene() {
  return (
    <svg className="brand-scene" viewBox="0 0 420 240" role="img" aria-label="Illustration : stations, carte et retrait par QR code">
      <defs>
        <linearGradient id="scene-sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#eef3ef" />
          <stop offset="55%" stopColor="#f7f3ea" />
          <stop offset="100%" stopColor="#eef1f5" />
        </linearGradient>
        <linearGradient id="scene-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e3e0d8" />
          <stop offset="100%" stopColor="#efede7" />
        </linearGradient>
      </defs>

      <rect x="6" y="6" width="408" height="228" rx="26" fill="url(#scene-sky)" />
      <circle cx="348" cy="56" r="42" fill="#f3ecdf" opacity="0.85" />
      <circle cx="70" cy="188" r="54" fill="#e6ede8" opacity="0.9" />
      <circle cx="300" cy="196" r="30" fill="#e8edf3" opacity="0.9" />

      {/* Relief et route */}
      <path d="M18 190 C95 160 150 205 222 178 C292 152 338 174 404 148 L404 234 L18 234 Z" fill="url(#scene-ground)" opacity="0.75" />
      <path d="M24 206 C112 178 176 214 246 188 C312 164 356 182 400 164" fill="none" stroke="#b9b4a8" strokeWidth="2" strokeDasharray="2 9" strokeLinecap="round" />
      <path d="M28 122 C96 92 160 128 226 96 C278 71 334 86 392 62" fill="none" stroke="#9fb0a5" strokeWidth="2.2" strokeDasharray="1 8" strokeLinecap="round" />

      {/* Station */}
      <g transform="translate(126 88)">
        <rect x="0" y="18" width="138" height="13" rx="6.5" fill="#6f8378" />
        <rect x="8" y="14" width="122" height="8" rx="4" fill="#f7f5ef" />
        <rect x="18" y="31" width="7" height="64" rx="3.5" fill="#8c9a92" />
        <rect x="113" y="31" width="7" height="64" rx="3.5" fill="#8c9a92" />
        <rect x="44" y="54" width="50" height="42" rx="8" fill="#ffffff" stroke="#d5d0c6" strokeWidth="1.4" />
        <rect x="51" y="61" width="16" height="14" rx="3" fill="#e8edf3" />
        <rect x="72" y="62" width="15" height="4" rx="2" fill="#c9c4b9" />
        <rect x="72" y="70" width="11" height="4" rx="2" fill="#d9d5cc" />
        <rect x="51" y="83" width="36" height="5" rx="2.5" fill="#e6ede8" />
        <path d="M96 68 C108 68 111 76 108 86 C106 92 102 96 102 101" fill="none" stroke="#6f8378" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="98" y="100" width="9" height="12" rx="2.5" fill="#6f8378" />
      </g>

      {/* Épingle de localisation */}
      <g transform="translate(282 42)">
        <path d="M22 58 C10 43 2 33 2 21 A20 20 0 1 1 42 21 C42 33 34 43 22 58 Z" fill="#ffffff" stroke="#71839a" strokeWidth="2.4" />
        <circle cx="22" cy="21" r="8" fill="#e8edf3" stroke="#71839a" strokeWidth="2" />
        <path d="M18 21 L21 24 L27 17.5" fill="none" stroke="#6f8378" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Téléphone et QR */}
      <g transform="translate(46 58)">
        <rect x="0" y="0" width="58" height="96" rx="12" fill="#ffffff" stroke="#d5d0c6" strokeWidth="1.6" />
        <rect x="6" y="9" width="46" height="66" rx="7" fill="#f7f5ef" />
        <g fill="#5f6b66">
          <rect x="15" y="18" width="11" height="11" rx="2" />
          <rect x="32" y="18" width="11" height="11" rx="2" />
          <rect x="15" y="36" width="11" height="11" rx="2" />
          <rect x="32" y="45" width="6" height="6" rx="1.5" />
          <rect x="41" y="37" width="3" height="8" rx="1.2" />
          <rect x="23" y="53" width="8" height="3" rx="1.2" />
          <rect x="39" y="56" width="6" height="6" rx="1.5" />
          <rect x="30" y="27" width="4" height="4" rx="1" />
          <rect x="20" y="29" width="3" height="4" rx="1" />
          <rect x="36" y="30" width="4" height="3" rx="1" />
        </g>
        <rect x="19" y="82" width="20" height="4" rx="2" fill="#d5d0c6" />
        <circle cx="56" cy="30" r="13" fill="#6f8378" />
        <path d="M50.5 30 L54.5 34 L62 25.5" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Petits accents */}
      <g fill="#b39a6b">
        <circle cx="242" cy="40" r="4" />
        <circle cx="386" cy="118" r="3.2" opacity="0.75" />
      </g>
      <g fill="none" stroke="#9fb0a5" strokeWidth="2" strokeLinecap="round">
        <path d="M358 28 L358 38 M353 33 L363 33" />
        <path d="M18 78 L18 86 M14 82 L22 82" />
      </g>
    </svg>
  );
}

export function EmptyArt({ variant = 'generic' }) {
  const accent = variant === 'refunds' ? '#b39a6b' : variant === 'reservations' ? '#71839a' : '#6f8378';
  const soft = variant === 'refunds' ? '#f3ecdf' : variant === 'reservations' ? '#e8edf3' : '#e6ede8';
  return (
    <svg className="empty-art" viewBox="0 0 190 124" aria-hidden="true">
      <ellipse cx="95" cy="104" rx="62" ry="10" fill="#efece4" />
      <circle cx="52" cy="58" r="33" fill={soft} />
      <circle cx="138" cy="48" r="24" fill="#f7f3ea" />
      <circle cx="148" cy="92" r="12" fill={soft} />

      {variant === 'refunds' ? (
        <g transform="translate(63 28)">
          <rect x="0" y="12" width="64" height="44" rx="10" fill="#ffffff" stroke="#d5d0c6" strokeWidth="1.6" />
          <path d="M0 26 C20 36 44 36 64 26" fill="none" stroke="#d5d0c6" strokeWidth="1.4" />
          <circle cx="49" cy="42" r="12" fill={accent} />
          <path d="M49 36 L49 48 M45.5 39.5 C46.5 38 51.5 38 52.5 40 C53 42 50.5 42.5 48.5 42.8 C46 43.2 44.5 44.2 45.5 46 C46.5 47.8 51.5 47.8 52.8 46" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <rect x="10" y="22" width="20" height="5" rx="2.5" fill={soft} />
          <rect x="10" y="32" width="14" height="5" rx="2.5" fill="#ebe8e0" />
        </g>
      ) : variant === 'reservations' ? (
        <g transform="translate(60 22)">
          <rect x="6" y="6" width="62" height="72" rx="9" fill="#ffffff" stroke="#d5d0c6" strokeWidth="1.6" />
          <rect x="18" y="0" width="38" height="14" rx="7" fill={accent} />
          <rect x="18" y="26" width="12" height="12" rx="3" fill={soft} />
          <rect x="36" y="28" width="22" height="4" rx="2" fill="#d5d0c6" />
          <rect x="36" y="36" width="15" height="4" rx="2" fill="#e8e5dd" />
          <rect x="18" y="48" width="12" height="12" rx="3" fill={soft} />
          <rect x="36" y="50" width="22" height="4" rx="2" fill="#d5d0c6" />
          <rect x="36" y="58" width="13" height="4" rx="2" fill="#e8e5dd" />
        </g>
      ) : (
        <g transform="translate(66 28)">
          <rect x="0" y="14" width="58" height="54" rx="10" fill="#ffffff" stroke="#d5d0c6" strokeWidth="1.6" />
          <path d="M0 34 L28 48 L58 34" fill="none" stroke="#d5d0c6" strokeWidth="1.4" />
          <rect x="0" y="14" width="58" height="16" rx="10" fill={soft} />
          <circle cx="46" cy="48" r="10" fill={accent} />
          <path d="M42 48 L45 51 L50.5 44.5" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      <g fill="none" stroke={accent} strokeWidth="1.8" strokeLinecap="round" opacity="0.7">
        <path d="M28 22 L28 30 M24 26 L32 26" />
        <path d="M156 76 L156 82 M153 79 L159 79" />
      </g>
      <circle cx="32" cy="84" r="3" fill={accent} opacity="0.55" />
    </svg>
  );
}

export function StatGlyph({ name }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  };
  switch (name) {
    case 'revenue':
      return (
        <svg {...common}>
          <path d="M3.5 8.5A2.5 2.5 0 0 1 6 6h12a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 18H6a2.5 2.5 0 0 1-2.5-2.5v-7Z" />
          <path d="M3.5 10h17" />
          <circle cx="16.5" cy="14" r="1.2" />
        </svg>
      );
    case 'reservations':
      return (
        <svg {...common}>
          <path d="M6 3.5h12a1.5 1.5 0 0 1 1.5 1.5v14l-3-1.8-3 1.8-3-1.8-3 1.8V5A1.5 1.5 0 0 1 6 3.5Z" />
          <path d="M9 8.5h6M9 12h6M9 15.5h3.5" />
        </svg>
      );
    case 'noshow':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </svg>
      );
    case 'penalties':
      return (
        <svg {...common}>
          <circle cx="8.5" cy="8.5" r="2.2" />
          <circle cx="15.5" cy="15.5" r="2.2" />
          <path d="M17.5 6.5 6.5 17.5" />
        </svg>
      );
    case 'clients':
      return (
        <svg {...common}>
          <circle cx="9" cy="8.5" r="3" />
          <path d="M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
          <path d="M15.5 5.8a3 3 0 0 1 0 5.4" />
          <path d="M17 14.8c2 .6 3.5 2.4 3.5 4.7" />
        </svg>
      );
    case 'commission':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M8.8 8.8 15.2 15.2" />
          <circle cx="9.2" cy="9.2" r="1.25" />
          <circle cx="14.8" cy="14.8" r="1.25" />
        </svg>
      );
    case 'refunds':
      return (
        <svg {...common}>
          <path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3L19.5 9" />
          <path d="M19.5 4.5V9h-4.5" />
          <path d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4.5 15" />
          <path d="M4.5 19.5V15H9" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M5 21V5.5A1.5 1.5 0 0 1 6.5 4h6A1.5 1.5 0 0 1 14 5.5V21" />
          <path d="M14 10h3.5A1.5 1.5 0 0 1 19 11.5V21M3 21h18M8 8h3M8 11.5h3M8 15h3" />
        </svg>
      );
  }
}
