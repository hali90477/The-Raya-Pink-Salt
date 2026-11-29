import React from 'react';

export const CIRCULAR_LOGO_PATH = '/assets/aistudio/file_000000000f74820882425f26527a5b4e_5a2248a6.png';

interface LoadingScreenProps {
  label?: string;
  sublabel?: string;
  fullScreen?: boolean;
  minHeight?: string;
  className?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  label = 'Loading THE RAYA...',
  sublabel = 'PURE ORIGINS. GLOBAL QUALITY.',
  fullScreen = true,
  minHeight = 'min-h-[50vh]',
  className = '',
}) => {
  const containerClasses = fullScreen
    ? 'fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FAF2F1] p-6'
    : `flex flex-col items-center justify-center ${minHeight} p-8 bg-[#FAF2F1]/50 rounded-2xl border border-[#EAD9D6]/60 my-4`;

  return (
    <div
      className={`${containerClasses} ${className}`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      {/* Background ambient lighting */}
      <div className="relative flex flex-col items-center justify-center">
        {/* Soft radial blush ambient glow */}
        <div className="absolute w-40 h-40 rounded-full bg-[#BD7770]/20 blur-2xl animate-pulse pointer-events-none" />

        {/* Center Spinner & Logo Container */}
        <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center">
          {/* Animated spinning SVG ring matching the metallic rose-gold border */}
          <svg
            className="absolute inset-0 w-full h-full -rotate-90 animate-spin pointer-events-none"
            style={{ animationDuration: '1.4s' }}
            viewBox="0 0 128 128"
          >
            <defs>
              <linearGradient id="raya-loader-spin" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#C5837C" stopOpacity="1" />
                <stop offset="35%" stopColor="#BD7770" stopOpacity="0.95" />
                <stop offset="70%" stopColor="#6E202A" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#FAF2F1" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Subtle background circular track */}
            <circle
              cx="64"
              cy="64"
              r="58"
              fill="none"
              stroke="#EAD9D6"
              strokeWidth="2.5"
              strokeOpacity="0.7"
            />

            {/* Rotating gradient arc */}
            <circle
              cx="64"
              cy="64"
              r="58"
              fill="none"
              stroke="url(#raya-loader-spin)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray="95 260"
            />
          </svg>

          {/* Secondary subtle reverse decorative dotted orbit */}
          <div
            className="absolute inset-2 rounded-full border border-dashed border-[#BD7770]/30 animate-spin pointer-events-none"
            style={{ animationDuration: '7s', animationDirection: 'reverse' }}
          />

          {/* Circular Logo Emblem */}
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden bg-white shadow-lg shadow-[#6E202A]/10 border border-[#EED9D6] flex items-center justify-center p-0.5 select-none">
            <img
              src={CIRCULAR_LOGO_PATH}
              alt="THE RAYA"
              className="w-full h-full object-cover rounded-full select-none pointer-events-none"
            />
          </div>
        </div>

        {/* Brand Typography & Loading Text */}
        <div className="mt-6 text-center space-y-1.5 select-none">
          <h2 className="font-serif-display text-xl sm:text-2xl font-semibold tracking-wider text-[#292426]">
            THE RAYA
          </h2>
          <p className="text-[11px] sm:text-xs uppercase tracking-[0.22em] text-[#BD7770] font-semibold animate-pulse">
            {sublabel}
          </p>
          {label && label !== 'Loading THE RAYA...' && (
            <p className="text-xs text-[#777174] pt-1">
              {label}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
