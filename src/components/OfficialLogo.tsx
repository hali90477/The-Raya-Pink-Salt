import React from 'react';

export const OFFICIAL_LOGO_PATH = '/assets/aistudio/file_000000009368820b89c7ec43a7a6edab_d3283cd1.png';

interface OfficialLogoProps {
  variant?: 'header' | 'footer' | 'card' | 'auth';
  src?: string;
  className?: string;
}

export const OfficialLogo: React.FC<OfficialLogoProps> = ({
  variant = 'header',
  src = OFFICIAL_LOGO_PATH,
  className = '',
}) => {
  const logoSrc = src || OFFICIAL_LOGO_PATH;

  if (variant === 'header') {
    return (
      <span className={`inline-flex items-center shrink-0 ${className}`}>
        <img
          src={logoSrc}
          alt="THE RAYA — Himalayan Pink Salt"
          className="h-16 sm:h-20 w-auto max-w-[260px] object-contain mix-blend-multiply select-none"
        />
      </span>
    );
  }

  if (variant === 'footer') {
    return (
      <span className={`inline-flex items-center shrink-0 ${className}`}>
        <img
          src={logoSrc}
          alt="THE RAYA — Himalayan Pink Salt"
          className="h-16 w-auto max-w-[200px] object-contain mix-blend-multiply select-none"
        />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center justify-center rounded-lg bg-white px-3 py-2 ${className}`}>
      <img
        src={logoSrc}
        alt="THE RAYA — Himalayan Pink Salt"
        className="h-20 w-auto max-w-[240px] object-contain select-none"
      />
    </span>
  );
};
