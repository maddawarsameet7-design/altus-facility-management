import React, { useRef } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useMotionValue,
} from 'framer-motion';
import { ArrowRight, ArrowUpRight, ShieldCheck, Clock, Sparkles } from 'lucide-react';

export const StoryHero: React.FC<{ appUrl: string }> = ({ appUrl }) => {
  const heroRef = useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothMouseX = useSpring(mouseX, { stiffness: 90, damping: 20 });
  const smoothMouseY = useSpring(mouseY, { stiffness: 90, damping: 20 });

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const smoothScroll = useSpring(scrollYProgress, { stiffness: 90, damping: 22 });

  const wordmarkScale = useTransform(smoothScroll, [0, 1], [1, 1.12]);
  const wordmarkOpacity = useTransform(smoothScroll, [0, 0.85], [0.16, 0.03]);
  const birdScrollY = useTransform(smoothScroll, [0, 1], [0, -140]);
  const birdScrollRotate = useTransform(smoothScroll, [0, 1], [-4, 10]);

  const birdParallaxX = useTransform(smoothMouseX, [-0.5, 0.5], [-24, 24]);
  const birdParallaxY = useTransform(smoothMouseY, [-0.5, 0.5], [-18, 18]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  return (
    <section
      ref={heroRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        mouseX.set(0);
        mouseY.set(0);
      }}
      className="bg-bluebird-sky relative flex min-h-[92vh] flex-col justify-between overflow-hidden pt-8 pb-10 sm:pt-12 sm:pb-14"
    >
      {/* Top Micro Eyebrow */}
      <div className="relative z-20 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 rounded-full border border-[#101828]/10 bg-white/55 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#101828]/80 backdrop-blur-md"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#1668E3]" />
          <span>Pune &amp; PCMC • Managed Facility Staffing</span>
        </motion.div>
      </div>

      {/* Centerpiece: Giant Edge-to-Edge Editorial Wordmark + Overlapping Hummingbird */}
      <div className="relative flex flex-1 items-center justify-center py-10 sm:py-6">
        <motion.div
          aria-hidden="true"
          style={{ scale: wordmarkScale, opacity: wordmarkOpacity }}
          className="font-serif-editorial pointer-events-none select-none text-center font-light tracking-[-0.04em] text-[#101828] text-[22vw] leading-[0.82] sm:text-[18vw]"
        >
          ALTSAN
        </motion.div>

        {/* Focal Interactive Hummingbird Overlapping the Wordmark */}
        <motion.div
          style={{
            x: birdParallaxX,
            y: birdScrollY,
            rotate: birdScrollRotate,
          }}
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 90, damping: 18, delay: 0.1 }}
          className="pointer-events-none absolute z-10 flex items-center justify-center"
        >
          <motion.div style={{ y: birdParallaxY }} className="relative">
            {/* Soft Cobalt + Coral Atmospheric Halo */}
            <div
              aria-hidden="true"
              className="absolute inset-0 scale-110 rounded-full bg-radial from-[#1668E3]/25 via-[#FF6B57]/15 to-transparent blur-3xl"
            />
            <motion.div
              animate={{ y: [-7, 7, -7] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="relative drop-shadow-[0_28px_48px_rgba(16,24,40,0.28)]"
            >
              <img
                src="/assets/sculpture/hummingbird-3d.png"
                alt="Iridescent cobalt and coral 3D sculptural Altsan hummingbird in mid-flight"
                className="h-56 w-56 object-contain sm:h-72 sm:w-72 lg:h-[360px] lg:w-[360px]"
              />
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      {/* Asymmetrical Bottom Corners (BLUEBIRD-style) */}
      <div className="relative z-20 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          {/* Bottom-Left: Editorial Headline + Dual Pill CTAs */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden">
              <motion.h1
                initial={{ y: 48, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.12 }}
                className="font-serif-editorial text-4xl font-normal tracking-[-0.02em] text-[#101828] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.06]"
              >
                Precision ground staff,{' '}
                <span className="italic text-[#1668E3]">verified in flight.</span>
              </motion.h1>
            </div>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.22 }}
              className="mt-3 max-w-md text-sm leading-relaxed text-[#101828]/75 sm:text-base"
            >
              Hardware-geofenced housekeeping, photo-verified hygiene audits, and
              &lt;15-minute reliever dispatch for Pune &amp; PCMC societies, hospitals, and offices.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.3 }}
              className="mt-6 flex flex-wrap items-center gap-3"
            >
              <motion.a
                href="/contact"
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.98 }}
                className="group inline-flex items-center gap-2 rounded-full bg-[#1668E3] px-6 py-3 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#1254B8]"
              >
                <span>Our Solutions &amp; Proposal</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </motion.a>

              <a
                href={appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#101828]/15 bg-white/75 px-5 py-3 text-sm font-semibold text-[#101828] backdrop-blur-md transition-colors hover:bg-white"
              >
                <span>Launch Web App</span>
                <ArrowUpRight className="h-4 w-4 text-[#1668E3]" />
              </a>
            </motion.div>
          </div>

          {/* Bottom-Right: Compact Overlapping Frosted Glass Cards with Asynchronous Levitation */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.25 }}
            className="grid gap-3 sm:grid-cols-3 lg:col-span-6"
          >
            <motion.div
              animate={{ y: [-4, 4, -4] }}
              transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
              whileHover={{ y: -6, scale: 1.02 }}
              className="glass-frosted rounded-2xl p-4"
            >
              <div className="flex items-center justify-between">
                <Sparkles className="h-4 w-4 text-[#1668E3]" />
                <span className="font-mono text-[10px] font-bold uppercase text-[#101828]/60">
                  Fulfillment
                </span>
              </div>
              <div className="mt-3 font-serif-editorial text-3xl font-medium text-[#101828]">
                99.4%
              </div>
              <div className="mt-0.5 text-xs text-[#101828]/70">
                Verified shift coverage
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [4, -4, 4] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
              whileHover={{ y: -6, scale: 1.02 }}
              className="glass-frosted rounded-2xl p-4"
            >
              <div className="flex items-center justify-between">
                <Clock className="h-4 w-4 text-[#FF6B57]" />
                <span className="font-mono text-[10px] font-bold uppercase text-[#101828]/60">
                  Reliever
                </span>
              </div>
              <div className="mt-3 font-serif-editorial text-3xl font-medium text-[#101828]">
                &lt; 15m
              </div>
              <div className="mt-0.5 text-xs text-[#101828]/70">
                Baner &amp; Wakad hub dispatch
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [-3, 5, -3] }}
              transition={{ duration: 5.1, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
              whileHover={{ y: -6, scale: 1.02 }}
              className="glass-frosted rounded-2xl p-4"
            >
              <div className="flex items-center justify-between">
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
                <span className="font-mono text-[10px] font-bold uppercase text-[#101828]/60">
                  Trust
                </span>
              </div>
              <div className="mt-3 font-serif-editorial text-3xl font-medium text-[#101828]">
                100%
              </div>
              <div className="mt-0.5 text-xs text-[#101828]/70">
                Aadhaar &amp; Police KYC
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
