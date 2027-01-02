import React from 'react';

interface PaperPressLogoProps {
  size?: number;
  className?: string;
}

/**
 * Official PaperPress brand mark matching the installed PWA icon:
 * dark charcoal rounded square, crisp white sheet, charcoal header bar,
 * terracotta accent bar, and grey ruled lines with terracotta dots.
 */
export const PaperPressLogo: React.FC<PaperPressLogoProps> = ({
  size = 28,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`flex-shrink-0 rounded-[22%] shadow-sm ${className}`}
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="14" fill="#1e1d1c" />
    <rect x="14" y="10" width="36" height="44" rx="1.5" fill="#ffffff" />
    {/* Header bar */}
    <rect x="19" y="15" width="26" height="4.2" fill="#1e1d1c" />
    {/* Terracotta accent */}
    <rect x="19" y="22.5" width="11.5" height="2.6" fill="#b44c2a" />
    {/* Ruled lines with terracotta dots */}
    <rect x="19" y="29" width="26" height="2.6" fill="#a8a29e" />
    <circle cx="40.5" cy="30.3" r="1.9" fill="#b44c2a" />
    <rect x="19" y="34.5" width="26" height="2.6" fill="#a8a29e" />
    <circle cx="40.5" cy="35.8" r="1.9" fill="#b44c2a" />
    <rect x="19" y="40" width="26" height="2.6" fill="#a8a29e" />
    <circle cx="40.5" cy="41.3" r="1.9" fill="#b44c2a" />
    <rect x="19" y="45.5" width="26" height="2.6" fill="#a8a29e" />
  </svg>
);
