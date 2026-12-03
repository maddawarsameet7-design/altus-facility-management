import React from 'react';
import { motion } from 'framer-motion';

export interface AltsanHummingbirdLogoProps {
  isHovered?: boolean;
  isFlying?: boolean;
  variant?: 'default' | 'coral' | 'watermark' | 'light';
  size?: number;
  className?: string;
  ariaHidden?: boolean;
}

export const AltsanHummingbirdLogo: React.FC<AltsanHummingbirdLogoProps> = ({
  isHovered = false,
  isFlying = false,
  variant = 'default',
  size = 36,
  className = '',
  ariaHidden = true,
}) => {
  const idSuffix = React.useId().replace(/:/g, '');
  const wingGradId = `hb-wing-main-${idSuffix}`;
  const wingBackGradId = `hb-wing-back-${idSuffix}`;
  const bodyGradId = `hb-body-${idSuffix}`;
  const throatGradId = `hb-throat-${idSuffix}`;

  const isCoralOnly = variant === 'coral';
  const isLight = variant === 'light';

  const wingAnimate = isFlying
    ? {
        rotate: [-12, 16, -12],
        scaleY: [1, 0.84, 1],
      }
    : isHovered
      ? {
          rotate: [-16, 20, -16],
          scaleY: [1, 0.78, 1],
        }
      : {
          rotate: 0,
          scaleY: 1,
        };

  const wingTransition = isFlying
    ? {
        duration: 0.34,
        repeat: Infinity,
        ease: 'easeInOut' as const,
      }
    : isHovered
      ? {
          duration: 0.18,
          repeat: Infinity,
          ease: 'easeInOut' as const,
        }
      : {
          type: 'spring' as const,
          stiffness: 200,
          damping: 18,
        };

  const backWingAnimate = isFlying
    ? {
        rotate: [8, -14, 8],
        scaleY: [0.96, 0.82, 0.96],
      }
    : isHovered
      ? {
          rotate: [12, -16, 12],
          scaleY: [0.96, 0.76, 0.96],
        }
      : {
          rotate: 0,
          scaleY: 1,
        };

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden={ariaHidden}
      animate={
        isHovered
          ? { y: -2.5, rotate: -3 }
          : isFlying
            ? { y: [-1.5, 1.5, -1.5] }
            : { y: 0, rotate: 0 }
      }
      transition={
        isFlying
          ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
          : { type: 'spring', stiffness: 260, damping: 18 }
      }
    >
      <defs>
        <linearGradient id={wingGradId} x1="6" y1="6" x2="38" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isCoralOnly ? '#FF8573' : '#38BDF8'} />
          <stop offset="48%" stopColor={isCoralOnly ? '#FF6B57' : '#1668E3'} />
          <stop offset="100%" stopColor={isCoralOnly ? '#E85642' : '#1E1B4B'} />
        </linearGradient>
        <linearGradient id={wingBackGradId} x1="14" y1="8" x2="36" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isCoralOnly ? '#FF6B57' : '#60A5FA'} />
          <stop offset="100%" stopColor={isCoralOnly ? '#C93B28' : '#101828'} />
        </linearGradient>
        <linearGradient id={bodyGradId} x1="22" y1="22" x2="50" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isLight ? '#FFFFFF' : isCoralOnly ? '#FF6B57' : '#1E293B'} />
          <stop offset="60%" stopColor={isLight ? '#E2E8F0' : isCoralOnly ? '#E85642' : '#101828'} />
          <stop offset="100%" stopColor={isLight ? '#CBD5E1' : isCoralOnly ? '#B83322' : '#090D16'} />
        </linearGradient>
        <linearGradient id={throatGradId} x1="36" y1="22" x2="46" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF8573" />
          <stop offset="100%" stopColor="#FF6B57" />
        </linearGradient>
      </defs>

      {/* Rear Swept Wing (Curved Aerodynamic Feather) */}
      <motion.g style={{ transformOrigin: '31px 29px' }} animate={backWingAnimate} transition={wingTransition}>
        <path
          d="M32 28C27 18 20 10 13 6C17 14 21 22 29 30Z"
          fill={isLight ? 'rgba(255,255,255,0.55)' : `url(#${wingBackGradId})`}
          opacity="0.82"
        />
      </motion.g>

      {/* Forked Graceful Tail */}
      <path
        d="M27 37C21 43 13 49 7 53C13 51 19 47 26 42C22 47 17 53 13 57C20 53 26 46 31 39Z"
        fill={`url(#${bodyGradId})`}
      />

      {/* Sculpted Curved Body & Chest */}
      <path
        d="M27 38C28 31 33 24 41 21C45 19.5 49 20.5 50 23.5C50.5 25.5 48 27.5 45.5 29C43 34 37 40 30 41.5C28 42 26.8 40.2 27 38Z"
        fill={`url(#${bodyGradId})`}
      />

      {/* Iridescent Coral Throat Accent */}
      {!isLight && (
        <path
          d="M41.5 25C44 25.5 46.2 26.8 45.2 29C43.2 31.8 40 34.2 36.8 35.2C38.5 31.5 40.2 28.2 41.5 25Z"
          fill={`url(#${throatGradId})`}
          opacity="0.92"
        />
      )}

      {/* Slender Needle Beak */}
      <path
        d="M49.2 21.8L61.5 16.2L49.8 24.1Z"
        fill={isLight ? '#FAF3E0' : isCoralOnly ? '#FF6B57' : '#101828'}
      />

      {/* Primary Swept-Back Wing (Graceful Falcon/Hummingbird Curve) */}
      <motion.g style={{ transformOrigin: '33px 29px' }} animate={wingAnimate} transition={wingTransition}>
        <path
          d="M34 29C27 19 16 12 4 10C11 17 19 24 30 32C32 33.2 34.8 31.5 34 29Z"
          fill={isLight ? '#FFFFFF' : `url(#${wingGradId})`}
        />
        <path
          d="M31 27.5C24 20 15 15 7 13C13 18 20 23 29 29.5Z"
          fill="#FFFFFF"
          opacity="0.22"
        />
      </motion.g>

      {/* Crisp Eye Highlight */}
      <circle
        cx="46.2"
        cy="22.4"
        r="1.1"
        fill={isLight ? '#1A1512' : '#FFFFFF'}
      />
    </motion.svg>
  );
};

export const HummingbirdDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`inline-flex items-center justify-center ${className}`} aria-hidden="true">
    <AltsanHummingbirdLogo variant="coral" size={18} />
  </span>
);

export default AltsanHummingbirdLogo;
