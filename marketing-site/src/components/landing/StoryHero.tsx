import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useMotionValue,
} from 'framer-motion';
import { ArrowRight, ArrowUpRight, ShieldCheck, Clock, Sparkles } from 'lucide-react';

const SculptureHero = lazy(() => import('../ui/liquid-sculpture-hero'));

const DUST_MOTES = [
  { left: '18%', top: '34%', delay: 0, duration: 5.5 },
  { left: '34%', top: '52%', delay: 0.8, duration: 6.2 },
  { left: '62%', top: '28%', delay: 1.4, duration: 5.8 },
  { left: '78%', top: '46%', delay: 0.4, duration: 6.6 },
  { left: '48%', top: '64%', delay: 1.9, duration: 5.2 },
];

export const StoryHero: React.FC<{ appUrl: string; nationalStatement?: string }> = ({
  appUrl,
  nationalStatement = 'Serving clients across India',
}) => {
  const heroRef = useRef<HTMLDivElement>(null);
  const [enableCanvas, setEnableCanvas] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const wideScreen = window.matchMedia('(min-width: 900px)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!wideScreen || reducedMotion) return undefined;

    let cancelled = false;
    const activate = () => {
      if (!cancelled) setEnableCanvas(true);
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(activate, { timeout: 1500 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }
    const timer = window.setTimeout(activate, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothMouseX = useSpring(mouseX, { stiffness: 90, damping: 20 });
  const smoothMouseY = useSpring(mouseY, { stiffness: 90, damping: 20 });

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const smoothScroll = useSpring(scrollYProgress, { stiffness: 90, damping: 22 });

  // 3D Depth Scroll Parallax
  const bgY = useTransform(smoothScroll, [0, 1], ['0%', '18%']);
  const bgScale = useTransform(smoothScroll, [0, 1], [1.04, 1.16]);
  const mistX = useTransform(smoothScroll, [0, 1], ['0%', '-8%']);
  const wordmarkScale = useTransform(smoothScroll, [0, 1], [1, 1.12]);
  const wordmarkOpacity = useTransform(smoothScroll, [0, 0.85], [0.16, 0.02]);

  // Hummingbird scroll departure
  const birdScrollY = useTransform(smoothScroll, [0, 1], [0, -160]);
  const birdScrollRotate = useTransform(smoothScroll, [0, 1], [0, 14]);
  const birdParallaxX = useTransform(smoothMouseX, [-0.5, 0.5], [-28, 28]);
  const birdParallaxY = useTransform(smoothMouseY, [-0.5, 0.5], [-20, 20]);
  const birdTiltY = useTransform(smoothMouseX, [-0.5, 0.5], [-12, 12]);
  const birdTiltX = useTransform(smoothMouseY, [-0.5, 0.5], [10, -10]);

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
      style={{ perspective: 1200 }}
      className="relative flex min-h-[94vh] flex-col justify-between overflow-hidden bg-[#0B0D18] pt-8 pb-10 text-white sm:pt-12 sm:pb-14"
    >
      {/* Layer 1: Sunset / Dusk Sahyadri Mountains & Forest Horizon */}
      <motion.div
        aria-hidden="true"
        style={{ y: bgY, scale: bgScale }}
        className="pointer-events-none absolute inset-0 z-0"
      >
        <picture>
          <source
            type="image/avif"
            media="(max-width: 767px)"
            srcSet="/assets/sculpture/dusk-mountains-mobile.avif"
          />
          <source
            type="image/webp"
            media="(max-width: 767px)"
            srcSet="/assets/sculpture/dusk-mountains-mobile.webp"
          />
          <source type="image/avif" srcSet="/assets/sculpture/dusk-mountains.avif" />
          <source type="image/webp" srcSet="/assets/sculpture/dusk-mountains.webp" />
          <img
            src="/assets/sculpture/dusk-mountains.jpg"
            alt=""
            width={1440}
            height={810}
            fetchPriority="high"
            decoding="sync"
            className="h-full w-full object-cover object-center"
          />
        </picture>
        {/* Deep Twilight Vignette for crisp text legibility */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#090B14]/70 via-[#0E1122]/30 to-[#090B12]/90" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090B12]/65 via-transparent to-[#090B12]/55" />
      </motion.div>

      {/* Layer 2: Drifting Dusk Valley Mist */}
      <motion.div
        aria-hidden="true"
        style={{ x: mistX }}
        animate={{ opacity: [0.28, 0.45, 0.28] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute inset-x-0 bottom-20 z-0 h-56 bg-gradient-to-t from-[#FF6B57]/15 via-[#FAF3E0]/10 to-transparent blur-2xl"
      />

      {/* Floating Golden Dusk Motes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {DUST_MOTES.map((mote, i) => (
          <motion.span
            key={i}
            style={{ left: mote.left, top: mote.top }}
            animate={{
              y: [-12, 14, -12],
              x: [-6, 8, -6],
              opacity: [0.2, 0.75, 0.2],
            }}
            transition={{
              duration: mote.duration,
              delay: mote.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute h-1.5 w-1.5 rounded-full bg-[#FFB49A] shadow-[0_0_10px_#FF6B57]"
          />
        ))}
      </div>

      {/* Top Micro Eyebrow */}
      <div className="relative z-20 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.4 }}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0D1020]/55 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FAF3E0]/90 backdrop-blur-md"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B57]" />
          <span>{nationalStatement || 'Managed Housekeeping'}</span>
        </motion.div>
      </div>

      {/* Layer 3: Giant Edge-to-Edge Wordmark + 3D Hummingbird Flying From the Dusk Horizon */}
      <div className="relative flex flex-1 items-center justify-center py-10 sm:py-6">
        <motion.div
          aria-hidden="true"
          style={{ scale: wordmarkScale, opacity: wordmarkOpacity }}
          className="font-serif-editorial pointer-events-none select-none text-center font-light tracking-[-0.04em] text-[#FAF3E0] text-[22vw] leading-[0.82] sm:text-[18vw]"
        >
          ALTSAN
        </motion.div>

        {/* 3D Liquid-Particle Hummingbird Emerging from Distant Dusk Trees/Mountains */}
        <motion.div
          style={{
            x: birdParallaxX,
            y: birdScrollY,
            rotate: birdScrollRotate,
            rotateX: birdTiltX,
            rotateY: birdTiltY,
            transformStyle: 'preserve-3d',
          }}
          className="absolute inset-0 z-10 flex items-center justify-center"
        >
          <motion.div
            initial={{
              scale: 0.14,
              x: -200,
              y: 95,
              rotate: -16,
              opacity: 0,
            }}
            animate={{
              scale: [0.14, 0.62, 1],
              x: [-200, -35, 0],
              y: [95, -18, 0],
              rotate: [-16, -4, 0],
              opacity: [0, 0.95, 1],
            }}
            transition={{
              duration: 2.0,
              ease: [0.16, 1, 0.3, 1],
            }}
            style={{ y: birdParallaxY }}
            className="relative h-full w-full"
          >
            {/* Warm Sunset Rim Halo Behind Hummingbird */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 m-auto h-72 w-72 rounded-full bg-radial from-[#FF6B57]/30 via-[#1668E3]/20 to-transparent blur-3xl"
            />
            {!enableCanvas && (
              <div className="absolute inset-0 flex items-center justify-center">
                <picture>
                  <source type="image/webp" srcSet="/assets/sculpture/hummingbird-hero.webp" />
                  <img
                    src="/assets/sculpture/hummingbird-hero.png"
                    alt="Altsan 3D hummingbird mark"
                    width={320}
                    height={320}
                    decoding="async"
                    className="h-56 w-56 object-contain sm:h-72 sm:w-72"
                  />
                </picture>
              </div>
            )}
            {enableCanvas && (
              <Suspense fallback={null}>
                <SculptureHero
                  src="/assets/sculpture/hummingbird-3d.png"
                  darkSrc="/assets/sculpture/hummingbird-3d.png"
                  mobileSrc="/assets/sculpture/hummingbird-3d.png"
                  mobileDarkSrc="/assets/sculpture/hummingbird-3d.png"
                  imageAlt="Altsan 3D hummingbird mark"
                  showNav={false}
                  showCredit={false}
                  theme="dark"
                  themeToggle={false}
                  loadFonts={false}
                  background="transparent"
                  darkBackground="transparent"
                  backdropText=""
                  eyebrow=""
                  headline=""
                  body=""
                  hint=""
                  hintTouch=""
                  primaryCta={{ label: '', href: '' }}
                  secondaryCta={{ label: '', href: '' }}
                  height="100%"
                  sculptureScale={0.85}
                  mobileSculptureScale={0.95}
                  sculptureY={-4}
                  particleDensity={1.35}
                  dotSize={1.15}
                  strength={1.3}
                  liquid={1.25}
                  ambient={true}
                  ambientIntensity={0.6}
                  intro={true}
                  style={{ position: 'absolute', inset: 0, background: 'transparent' }}
                />
              </Suspense>
            )}
          </motion.div>
        </motion.div>
      </div>

      {/* Asymmetrical Bottom Corners */}
      <div className="relative z-20 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          {/* Bottom-Left: Editorial Headline + Dual Pill CTAs */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden">
              <motion.h1
                initial={{ y: 48, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.7 }}
                className="font-serif-editorial text-4xl font-normal tracking-[-0.02em] text-[#FAF3E0] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.06]"
              >
                Housekeeping you can see at work.
              </motion.h1>
            </div>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.9 }}
              className="mt-3 max-w-md text-sm leading-relaxed text-[#FAF3E0]/80 sm:text-base"
            >
              GPS-checked attendance and photo checklists for every shift.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 1.05 }}
              className="mt-6 flex flex-wrap items-center gap-3"
            >
              <motion.a
                href="/contact"
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.98 }}
                className="group inline-flex items-center gap-2 rounded-full bg-[#FF6B57] px-6 py-3 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#E85642]"
              >
                <span>Request a pilot</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </motion.a>

              <a
                href={appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20"
              >
                <span>Sign in</span>
                <ArrowUpRight className="h-4 w-4 text-[#FF8573]" />
              </a>
            </motion.div>
          </div>

          {/* Bottom-Right: Dark Frosted Glass Operational Pillars (no invented numbers) */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 1.1 }}
            className="grid gap-3 sm:grid-cols-3 lg:col-span-6"
          >
            <motion.div
              animate={{ y: [-4, 4, -4] }}
              transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
              whileHover={{ y: -6, scale: 1.02 }}
              className="glass-dark rounded-2xl p-4"
            >
              <div className="flex items-center justify-between">
                <Sparkles className="h-4 w-4 text-[#60A5FA]" />
                <span className="font-mono text-[10px] font-bold uppercase text-white/55">
                  Attendance
                </span>
              </div>
              <div className="mt-3 font-serif-editorial text-xl font-medium text-white">
                GPS check-in
              </div>
              <div className="mt-0.5 text-xs text-white/70">
                Workers clock in at your site
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [4, -4, 4] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
              whileHover={{ y: -6, scale: 1.02 }}
              className="glass-dark rounded-2xl p-4"
            >
              <div className="flex items-center justify-between">
                <Clock className="h-4 w-4 text-[#FF6B57]" />
                <span className="font-mono text-[10px] font-bold uppercase text-white/55">
                  Checklists
                </span>
              </div>
              <div className="mt-3 font-serif-editorial text-xl font-medium text-white">
                Photo proof
              </div>
              <div className="mt-0.5 text-xs text-white/70">
                Zone photos per shift
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [-3, 5, -3] }}
              transition={{ duration: 5.1, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
              whileHover={{ y: -6, scale: 1.02 }}
              className="glass-dark rounded-2xl p-4"
            >
              <div className="flex items-center justify-between">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span className="font-mono text-[10px] font-bold uppercase text-white/55">
                  Scope
                </span>
              </div>
              <div className="mt-3 font-serif-editorial text-xl font-medium text-white">
                Upkeep only
              </div>
              <div className="mt-0.5 text-xs text-white/70">
                No security or PSARA guards
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
