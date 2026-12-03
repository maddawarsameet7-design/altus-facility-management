import React from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';

export const ScrollHummingbirdTracker: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 24,
    restDelta: 0.001,
  });

  const birdLeft = useTransform(smoothProgress, [0, 1], ['2%', '96%']);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 right-0 z-[60] h-1 bg-transparent"
    >
      {/* Glowing Progress Line */}
      <motion.div
        style={{ scaleX: smoothProgress, originX: 0 }}
        className="h-full w-full bg-gradient-to-r from-[#1668E3] via-[#60A5FA] to-[#FF6B57]"
      />

      {/* Gliding Miniature 3D Hummingbird */}
      <motion.div
        style={{ left: birdLeft }}
        className="absolute top-1 -translate-x-1/2"
      >
        <motion.img
          src="/assets/sculpture/hummingbird-3d.png"
          alt=""
          animate={{ y: [-1.5, 1.5, -1.5], rotate: [-2, 3, -2] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          className="h-6 w-6 object-contain drop-shadow-[0_2px_6px_rgba(22,104,227,0.45)]"
        />
      </motion.div>
    </div>
  );
};

