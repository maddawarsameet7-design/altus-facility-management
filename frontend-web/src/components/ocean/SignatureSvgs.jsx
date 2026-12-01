import React from 'react';

/**
 * 1. TideLine — gently curved wave divider under page headers and in empty states (20-30% opacity)
 */
export const TideLine = ({ className = '', opacity = 0.28 }) => (
  <svg
    className={`ocean-tideline ${className}`}
    viewBox="0 0 1200 24"
    preserveAspectRatio="none"
    aria-hidden="true"
    style={{ width: '100%', height: '16px', display: 'block', opacity }}
  >
    <path
      d="M0 14 C 220 2, 420 22, 640 12 C 860 2, 1040 20, 1200 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    />
  </svg>
);

/**
 * 2. ContourTexture — faint ripple contour-line texture for hero screens and empty states
 */
export const ContourTexture = ({ className = '' }) => (
  <svg
    className={`ocean-contour-bg ${className}`}
    viewBox="0 0 600 320"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <g fill="none" stroke="currentColor" strokeWidth="1" opacity="0.11">
      <ellipse cx="480" cy="140" rx="90" ry="60" />
      <ellipse cx="480" cy="140" rx="145" ry="96" />
      <ellipse cx="480" cy="140" rx="205" ry="136" />
      <ellipse cx="480" cy="140" rx="270" ry="180" />
      <ellipse cx="120" cy="260" rx="80" ry="50" />
      <ellipse cx="120" cy="260" rx="135" ry="86" />
    </g>
  </svg>
);

/**
 * 3. HummingbirdWatermark — faint hummingbird mark in empty states
 */
export const HummingbirdWatermark = ({ size = 72, className = '' }) => (
  <svg
    className={`ocean-watermark ${className}`}
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M46 14 L58 10 L47 20 C48 26 44 33 37 38 L24 47 L28 36 C21 34 15 28 12 20 C19 21 26 23 31 27 C32 20 37 15 46 14 Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M28 24 C22 14 14 10 6 10 C12 16 17 22 23 27"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * 4. CoralSunDisc — round coral disc behind the key numeral on Login & overview hero screens
 */
export const CoralSunDisc = ({ size = 84, className = '' }) => (
  <svg
    className={`ocean-sun-disc ${className}`}
    width={size}
    height={size}
    viewBox="0 0 100 100"
    aria-hidden="true"
  >
    <circle cx="50" cy="50" r="46" fill="#E8694A" opacity="0.22" />
    <circle cx="50" cy="50" r="34" fill="#E8694A" opacity="0.18" />
  </svg>
);

