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
  const coralGradId = `hb-coral-${idSuffix}`;
  const indigoGradId = `hb-indigo-${idSuffix}`;
  const wingGradId = `hb-wing-${idSuffix}`;

  const isCoralOnly = variant === 'coral';
  const isLight = variant === 'light';
  const isWatermark = variant === 'watermark';

  const bodyFill = isCoralOnly
    ? '#FF6B57'
    : isLight
      ? '#FAF7F2'
      : `url(#${indigoGradId})`;

  const wingPrimaryFill = isCoralOnly
    ? '#FF6B57'
    : `url(#${coralGradId})`;

  const wingSecondaryFill = isCoralOnly
    ? '#E85642'
    : isLight
      ? 'rgba(255, 107, 87, 0.9)'
      : `url(#${wingGradId})`;

  const beakStroke = isCoralOnly
    ? '#FF6B57'
    : isLight
      ? '#FAF7F2'
      : '#1E1B4B';

  const wingAnimate = isFlying
    ? {
        rotate: [-14, 18, -14],
        scaleX: [1, 0.78, 1],
        scaleY: [1, 1.06, 1],
      }
    : isHovered
      ? {
          rotate: [-18, 22, -18],
          scaleX: [1, 0.72, 1],
        }
      : {
          rotate: 0,
          scaleX: 1,
          scaleY: 1,
        };

  const wingTransition = isFlying
    ? {
        duration: 0.28,
        repeat: Infinity,
        ease: 'easeInOut' as const,
      }
    : isHovered
      ? {
          duration: 0.16,
          repeat: Infinity,
          ease: 'easeInOut' as const,
        }
      : {
          type: 'spring' as const,
          stiffness: 180,
          damping: 18,
        };

  const backWingAnimate = isFlying
    ? {
        rotate: [10, -16, 10],
        scaleX: [0.95, 0.75, 0.95],
      }
    : isHovered
      ? {
          rotate: [14, -18, 14],
          scaleX: [0.95, 0.7, 0.95],
        }
      : {
          rotate: 0,
          scaleX: 1,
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
          ? { y: -3, rotate: -3 }
          : isFlying
            ? { y: [-1.5, 1.5, -1.5] }
            : { y: 0, rotate: 0 }
      }
      transition={
        isFlying
          ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }
          : { type: 'spring', stiffness: 260, damping: 18 }
      }
    >
      <defs>
        <linearGradient id={coralGradId} x1="8" y1="6" x2="48" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF8573" />
          <stop offset="55%" stopColor="#FF6B57" />
          <stop offset="100%" stopColor="#E85642" />
        </linearGradient>
        <linearGradient id={indigoGradId} x1="20" y1="18" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#312E81" />
          <stop offset="55%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#13112E" />
        </linearGradient>
        <linearGradient id={wingGradId} x1="6" y1="12" x2="36" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF6B57" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#1E1B4B" stopOpacity="0.88" />
        </linearGradient>
      </defs>

      {/* Secondary Rear Wing (Faceted Geometric) */}
      <motion.g
        style={{ transformOrigin: '30px 31px' }}
        animate={backWingAnimate}
        transition={wingTransition}
      >
        <polygon
          points="30,31 12,11 22,8 34,26"
          fill={wingSecondaryFill}
          opacity={isWatermark ? 0.65 : 0.82}
        />
        <line
          x1="15"
          y1="12"
          x2="31"
          y2="28"
          stroke={isLight ? '#1E1B4B' : '#FAF7F2'}
          strokeOpacity="0.35"
          strokeWidth="0.9"
        />
      </motion.g>

      {/* Tail Feathers (Geometric Split) */}
      <polygon
        points="26,38 11,54 19,50 28,41"
        fill={bodyFill}
        opacity={0.95}
      />
      <polygon
        points="24,37 7,49 15,46 27,39"
        fill={wingPrimaryFill}
        opacity={0.85}
      />

      {/* Torso & Chest Facets */}
      <polygon
        points="26,39 34,25 44,24 38,37 30,43"
        fill={bodyFill}
      />
      <polygon
        points="34,25 44,24 41,32 32,34"
        fill={wingPrimaryFill}
        opacity={isWatermark ? 0.7 : 0.9}
      />

      {/* Head & Geometric Crown */}
      <polygon
        points="39,24 44,18 50,20 47,26 42,27"
        fill={bodyFill}
      />

      {/* Needle Beak (Precision Pointer) */}
      <polygon
        points="49,20 62,14 48,24"
        fill={beakStroke}
      />

      {/* Primary Front Wing (High-Frequency Flutter Target) */}
      <motion.g
        style={{ transformOrigin: '33px 29px' }}
        animate={wingAnimate}
        transition={wingTransition}
      >
        <polygon
          points="33,29 6,16 17,9 36,24"
          fill={wingPrimaryFill}
        />
        <polygon
          points="33,29 14,22 22,15 35,26"
          fill={isLight ? '#FF9485' : '#FAF7F2'}
          opacity="0.22"
        />
        <line
          x1="9"
          y1="15"
          x2="33"
          y2="27"
          stroke="#FAF7F2"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
      </motion.g>

      {/* Crisp Geometric Eye Accent */}
      {!isWatermark && (
        <circle
          cx="45.5"
          cy="21"
          r="1.15"
          fill={isLight ? '#1E1B4B' : '#FAF7F2'}
        />
      )}
    </motion.svg>
  );
};

export const HummingbirdDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`inline-flex items-center justify-center ${className}`} aria-hidden="true">
    <AltsanHummingbirdLogo variant="coral" size={18} />
  </span>
);

export default AltsanHummingbirdLogo;

