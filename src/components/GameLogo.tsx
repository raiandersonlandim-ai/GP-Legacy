import React, { useId } from 'react';

export type GameLogoSize = 'small' | 'medium' | 'large';

export interface GameLogoProps {
  size?: GameLogoSize;
  animated?: boolean;
  className?: string;
  title?: string;
}

const SIZE_CLASSES: Record<GameLogoSize, string> = {
  small: 'h-7 sm:h-8 mobile-land:h-6 w-auto',
  medium: 'h-11 sm:h-12 mobile-land:h-9 w-auto',
  large: 'h-16 sm:h-20 md:h-24 mobile-land:h-12 w-auto',
};

export const GameLogo: React.FC<GameLogoProps> = ({
  size = 'medium',
  animated = false,
  className = '',
  title = 'GP Legacy',
}) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const redGradId = `gp-red-${uid}`;
  const whiteGradId = `gp-white-${uid}`;
  const stripeGradId = `gp-stripe-${uid}`;
  const sheenGradId = `gp-sheen-${uid}`;
  const glowFilterId = `gp-glow-${uid}`;
  const checkerClipId = `gp-checker-${uid}`;
  const textClipId = `gp-textclip-${uid}`;

  return (
    <span
      className={`inline-flex items-center select-none shrink-0 ${
        animated ? 'gp-logo-animated' : ''
      } ${className}`}
      role="img"
      aria-label={title}
    >
      <svg
        viewBox="0 0 380 92"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${SIZE_CLASSES[size]} overflow-visible block`}
      >
        <defs>
          {/* Racing Red Gradient */}
          <linearGradient id={redGradId} x1="0" y1="10" x2="0" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff4d4d" />
            <stop offset="48%" stopColor="#ef1e28" />
            <stop offset="100%" stopColor="#990f18" />
          </linearGradient>

          {/* Metallic Crisp White Gradient */}
          <linearGradient id={whiteGradId} x1="0" y1="12" x2="0" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="65%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>

          {/* Speed Stripe Accent Gradient */}
          <linearGradient id={stripeGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ef1e28" stopOpacity="0.15" />
            <stop offset="55%" stopColor="#ef1e28" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
          </linearGradient>

          {/* Gloss Sheen Sweep */}
          <linearGradient id={sheenGradId} x1="0" y1="0" x2="1" y2="0.25">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          {/* Subtle Red + White Broadcast Glow */}
          <filter id={glowFilterId} x="-15%" y="-25%" width="130%" height="150%">
            <feDropShadow dx="0" dy="0" stdDeviation="3.2" floodColor="#ef1e28" floodOpacity="0.55" />
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#020617" floodOpacity="0.85" />
          </filter>

          {/* Angled Checkered Flag Clip */}
          <clipPath id={checkerClipId}>
            <polygon points="18,16 56,16 44,64 6,64" />
          </clipPath>

          {/* Sheen Clip over Wordmark */}
          <clipPath id={textClipId}>
            <rect x="64" y="8" width="308" height="66" rx="6" />
          </clipPath>
        </defs>

        {/* Left Checkered Racing Emblem + Speed Slashes */}
        <g className={animated ? 'gp-logo-stripes' : undefined}>
          {/* Checkered Flag Block */}
          <g clipPath={`url(#${checkerClipId})`}>
            <rect x="6" y="16" width="52" height="48" fill="#0f172a" />
            {/* Row 1 */}
            <rect x="16" y="16" width="10" height="12" transform="skewX(-14)" fill="#ffffff" />
            <rect x="36" y="16" width="10" height="12" transform="skewX(-14)" fill="#ffffff" />
            <rect x="56" y="16" width="10" height="12" transform="skewX(-14)" fill="#ffffff" />
            {/* Row 2 */}
            <rect x="26" y="28" width="10" height="12" transform="skewX(-14)" fill="#ffffff" />
            <rect x="46" y="28" width="10" height="12" transform="skewX(-14)" fill="#ffffff" />
            {/* Row 3 */}
            <rect x="16" y="40" width="10" height="12" transform="skewX(-14)" fill="#ffffff" />
            <rect x="36" y="40" width="10" height="12" transform="skewX(-14)" fill="#ffffff" />
            <rect x="56" y="40" width="10" height="12" transform="skewX(-14)" fill="#ffffff" />
            {/* Row 4 */}
            <rect x="26" y="52" width="10" height="12" transform="skewX(-14)" fill="#ffffff" />
            <rect x="46" y="52" width="10" height="12" transform="skewX(-14)" fill="#ffffff" />
          </g>
          {/* Checkered Frame Border + Red Trailing Slash */}
          <polygon
            points="18,16 56,16 44,64 6,64"
            stroke="#ffffff"
            strokeOpacity="0.7"
            strokeWidth="1.6"
            fill="none"
          />
          <polygon points="59,16 67,16 55,64 47,64" fill="#ef1e28" />
          <polygon points="4,28 11,28 7,44 0,44" fill="#ef1e28" opacity="0.9" />
        </g>

        {/* Main Sporty Italic Skewed Wordmark with Contour + Glow */}
        <g filter={`url(#${glowFilterId})`} className={animated ? 'gp-logo-glow' : undefined}>
          <g transform="translate(76, 59) skewX(-12)">
            {/* GP (Red with White/Dark Crisp Contour) */}
            <text
              x="0"
              y="0"
              fontFamily="Orbitron, Impact, 'Arial Black', sans-serif"
              fontSize="48"
              fontWeight="900"
              fontStyle="italic"
              letterSpacing="-1.5"
              fill={`url(#${redGradId})`}
              stroke="#080c15"
              strokeWidth="5.5"
              paintOrder="stroke fill"
              strokeLinejoin="round"
            >
              GP
            </text>
            <text
              x="0"
              y="0"
              fontFamily="Orbitron, Impact, 'Arial Black', sans-serif"
              fontSize="48"
              fontWeight="900"
              fontStyle="italic"
              letterSpacing="-1.5"
              fill={`url(#${redGradId})`}
              stroke="#ffffff"
              strokeWidth="1.2"
              strokeOpacity="0.55"
              paintOrder="stroke fill"
              strokeLinejoin="round"
            >
              GP
            </text>

            {/* LEGACY (Crisp White with Dark/Red Sporty Outline) */}
            <text
              x="92"
              y="0"
              fontFamily="Orbitron, Impact, 'Arial Black', sans-serif"
              fontSize="42"
              fontWeight="900"
              fontStyle="italic"
              letterSpacing="1.5"
              fill={`url(#${whiteGradId})`}
              stroke="#080c15"
              strokeWidth="5.5"
              paintOrder="stroke fill"
              strokeLinejoin="round"
            >
              LEGACY
            </text>
            <text
              x="92"
              y="0"
              fontFamily="Orbitron, Impact, 'Arial Black', sans-serif"
              fontSize="42"
              fontWeight="900"
              fontStyle="italic"
              letterSpacing="1.5"
              fill={`url(#${whiteGradId})`}
              stroke="#ef1e28"
              strokeWidth="1.1"
              strokeOpacity="0.65"
              paintOrder="stroke fill"
              strokeLinejoin="round"
            >
              LEGACY
            </text>
          </g>
        </g>

        {/* Bottom Aerodynamic Speed Stripes */}
        <g className={animated ? 'gp-logo-stripes' : undefined}>
          <polygon points="10,73 255,73 249,78.5 4,78.5" fill={`url(#${stripeGradId})`} />
          <polygon points="262,73 348,73 342,77.5 256,77.5" fill="#ffffff" opacity="0.92" />
          <polygon points="354,73 372,73 367,77.5 349,77.5" fill="#ef1e28" />
          <polygon points="62,82 192,82 188,85 58,85" fill="#ffffff" opacity="0.45" />
        </g>

        {/* Optional Light CSS Sheen Sweep */}
        {animated && (
          <g clipPath={`url(#${textClipId})`} pointerEvents="none">
            <rect
              x="0"
              y="0"
              width="70"
              height="92"
              transform="skewX(-20)"
              fill={`url(#${sheenGradId})`}
              className="gp-logo-sheen-bar"
            />
          </g>
        )}
      </svg>
    </span>
  );
};
