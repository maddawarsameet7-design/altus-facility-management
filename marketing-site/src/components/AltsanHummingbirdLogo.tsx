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
  size = 36,
  className = '',
  ariaHidden = true,
}) => {
  return (
    <motion.img
      src="/assets/sculpture/hummingbird-3d.png"
      alt={ariaHidden ? '' : 'Altsan hummingbird logo'}
      aria-hidden={ariaHidden}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`object-contain select-none ${className}`}
      animate={
        isHovered
          ? { y: -3, rotate: -6, scale: 1.08 }
          : isFlying
            ? { y: [-2, 2, -2], rotate: [-2, 2, -2] }
            : { y: 0, rotate: 0, scale: 1 }
      }
      transition={
        isFlying
          ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
          : { type: 'spring', stiffness: 260, damping: 18 }
      }
    />
  );
};

export const HummingbirdDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`inline-flex items-center justify-center ${className}`} aria-hidden="true">
    <AltsanHummingbirdLogo size={20} />
  </span>
);

export default AltsanHummingbirdLogo;
