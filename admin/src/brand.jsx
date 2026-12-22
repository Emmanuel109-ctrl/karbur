import { useId } from 'react';

// Logo Karbur : pastille sauge portant un repère de station et une goutte de carburant.
// Le même dessin est utilisé dans l'application mobile (AppLogo) et dans le rapport.
export function KarburLogo({ size = 32, className = '' }) {
  const gradientId = useId().replace(/:/g, '');
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Logo Karbur">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6f9b86" />
          <stop offset="100%" stopColor="#2f5d4a" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#${gradientId})`} />
      <circle cx="16" cy="12" r="20" fill="#ffffff" opacity="0.12" />
      <path
        d="M32 13 C23.2 13 16 20.2 16 29 C16 39.6 32 51 32 51 C32 51 48 39.6 48 29 C48 20.2 40.8 13 32 13 Z"
        fill="#ffffff"
      />
      <circle cx="32" cy="29" r="8.4" fill="#284f41" />
      <path
        d="M32 22.6 C30.4 25 28.6 27 28.6 29.4 C28.6 31.3 30.1 32.8 32 32.8 C33.9 32.8 35.4 31.3 35.4 29.4 C35.4 27 33.6 25 32 22.6 Z"
        fill="#ffffff"
      />
    </svg>
  );
}

export function KarburMark({ label = 'Karbur', className = '' }) {
  return (
    <span className={`brand-mark ${className}`.trim()}>
      <KarburLogo size={30} />
      {label}
    </span>
  );
}

export default KarburLogo;
