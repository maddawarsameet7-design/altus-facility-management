import React, { useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useMotionValueEvent,
} from 'framer-motion';
import { MapPin, Camera, Zap, FileCheck2, CheckCircle2, ShieldCheck } from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

interface Chapter {
  id: string;
  num: string;
  label: string;
  eyebrow: string;
  title: string;
  copy: string;
  theme: 'dark' | 'parchment';
}

const CHAPTERS: Chapter[] = [
  {
    id: 'gps-checkin',
    num: '01',
    label: 'GPS Check-In',
    eyebrow: 'Step 01 • Attendance',
    title: 'Workers clock in with a GPS check at your site.',
    copy: 'Staff record shift start and end times in the mobile app with a location check at your premises, giving committees clear visibility into daily attendance.',
    theme: 'dark',
  },
  {
    id: 'photo',
    num: '02',
    label: 'Photo Checklists',
    eyebrow: 'Step 02 • Hygiene Proof',
    title: 'Before and after checklists for shared zones.',
    copy: 'Lobbies, lift cars, corridors, and washrooms receive timestamped cleaning photos during each shift for supervisor review.',
    theme: 'dark',
  },
  {
    id: 'reliever',
    num: '03',
    label: 'Reliever Offers',
    eyebrow: 'Step 03 • Absence Coverage',
    title: 'Reliever offers sent when someone is absent.',
    copy: 'When an assigned worker is on leave or absent, supervisors send a reliever offer to available standby staff so shifts stay covered.',
    theme: 'parchment',
  },
  {
    id: 'report',
    num: '04',
    label: 'Monthly Report',
    eyebrow: 'Step 04 • Committee Summary',
    title: 'Clear monthly reports for the committee or facility head.',
    copy: 'Each billing cycle includes an organised summary of GPS attendance logs, completed checklist items, and resolved site tickets.',
    theme: 'parchment',
  },
];

export const StickyStoryTheater: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const idx = Math.min(CHAPTERS.length - 1, Math.max(0, Math.floor(v * CHAPTERS.length)));
    setActive(idx);
  });

  const current = CHAPTERS[active];
  const isParchment = current.theme === 'parchment';

  return (
    <section
      id="timeline"
      ref={containerRef}
      className="relative lg:h-[260vh]"
    >
      <div
        className={`lg:sticky lg:top-0 lg:flex lg:h-screen lg:items-center transition-colors duration-700 ${
          isParchment ? 'bg-parchment-topo text-[#1A1512]' : 'bg-[#0C0D14] text-[#FAF7F2]'
        }`}
      >
        {/* Topographic Contour Lines in Parchment Chapters (IRONHILL inspired) */}
        {isParchment && (
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 700"
            fill="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.09]"
            preserveAspectRatio="xMidYMid slice"
          >
            <path d="M-40 160 C 240 60, 480 280, 780 140 C 980 40, 1140 190, 1260 120" stroke="#1A1512" strokeWidth="1.2" />
            <motion.path
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.6, ease: 'easeInOut' }}
              d="M-40 240 C 260 150, 520 350, 820 220 C 1020 130, 1150 280, 1260 210"
              stroke="#1A1512"
              strokeWidth="1.2"
            />
            <motion.path
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.9, ease: 'easeInOut', delay: 0.15 }}
              d="M-40 420 C 220 320, 460 520, 760 390 C 990 290, 1120 450, 1260 380"
              stroke="#1A1512"
              strokeWidth="1.2"
            />
            <path d="M-40 530 C 280 450, 540 620, 860 510 C 1060 440, 1170 570, 1260 520" stroke="#1A1512" strokeWidth="1.2" />
          </svg>
        )}

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-0">
          {/* Mobile Sticky Chapter Pills */}
          <div className="sticky top-16 z-30 -mx-4 mb-6 flex items-center gap-2 overflow-x-auto px-4 py-2 backdrop-blur-md lg:hidden">
            {CHAPTERS.map((ch, idx) => {
              const isActive = idx === active;
              return (
                <button
                  key={`mob-${ch.id}`}
                  type="button"
                  onClick={() => setActive(idx)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-all ${
                    isActive
                      ? 'bg-[#1668E3] text-white shadow-sm'
                      : isParchment
                        ? 'border border-[#1A1512]/15 bg-white/80 text-[#1A1512]/70'
                        : 'border border-white/15 bg-white/10 text-white/75'
                  }`}
                >
                  {ch.num} {ch.label}
                </button>
              );
            })}
          </div>

          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Persistent Left Vertical Chapter Index (Shopify Editions inspired) */}
            <div className="lg:col-span-2">
              <div className="flex flex-row flex-wrap gap-2 lg:flex-col lg:gap-3">
                {CHAPTERS.map((ch, idx) => {
                  const isActive = idx === active;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActive(idx)}
                      className={`group flex items-center gap-2.5 text-left transition-all ${
                        isActive
                          ? isParchment
                            ? 'text-[#1A1512] font-bold'
                            : 'text-white font-bold'
                          : isParchment
                            ? 'text-[#1A1512]/45 hover:text-[#1A1512]/80'
                            : 'text-white/40 hover:text-white/75'
                      }`}
                    >
                      <span
                        className={`h-1.5 rounded-full transition-all ${
                          isActive
                            ? 'w-5 bg-[#1668E3]'
                            : 'w-1.5 bg-current opacity-50'
                        }`}
                      />
                      <span className="font-mono text-[11px] uppercase tracking-wider">
                        {ch.num} {ch.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Center Editorial Narrative */}
            <div className="lg:col-span-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ type: 'spring', stiffness: 130, damping: 20 }}
                >
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#1668E3]">
                    {current.eyebrow}
                  </span>
                  <h2 className="font-serif-editorial mt-4 text-3xl font-normal tracking-[-0.02em] sm:text-5xl sm:leading-[1.08]">
                    {current.title}
                  </h2>
                  <p
                    className={`mt-5 text-base leading-relaxed ${
                      isParchment ? 'text-[#1A1512]/75' : 'text-white/70'
                    }`}
                  >
                    {current.copy}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Right Floating Scene Visual */}
            <div className="lg:col-span-5">
              <div
                className={`relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-[2rem] p-7 transition-all ${
                  isParchment
                    ? 'border border-[#1A1512]/12 bg-white/85 shadow-xl backdrop-blur-md'
                    : 'glass-dark'
                }`}
              >
                <AnimatePresence mode="wait">
                  {active === 0 && (
                    <motion.div
                      key="scene-0"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ type: 'spring', stiffness: 140, damping: 20 }}
                      className="flex flex-col items-center text-center"
                    >
                      <div className="relative flex h-44 w-44 items-center justify-center">
                        <motion.div
                          animate={{ scale: [0.85, 1.35, 0.85], opacity: [0.65, 0.1, 0.65] }}
                          transition={{ duration: 2.5, repeat: Infinity }}
                          className="absolute inset-0 rounded-full border-2 border-[#1668E3]"
                        />
                        <div className="absolute inset-6 rounded-full border border-dashed border-white/25" />
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1668E3] text-white shadow-lg">
                          <MapPin className="h-7 w-7" />
                        </div>
                      </div>
                      <div className="mt-5 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 font-mono text-xs text-white">
                        Sample Site Gate · GPS Check Active
                      </div>
                    </motion.div>
                  )}

                  {active === 1 && (
                    <motion.div
                      key="scene-1"
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -16 }}
                      transition={{ type: 'spring', stiffness: 140, damping: 20 }}
                      className="w-full space-y-3"
                    >
                      <div className="flex items-center justify-between font-mono text-xs text-[#60A5FA]">
                        <span className="inline-flex items-center gap-1.5">
                          <Camera className="h-4 w-4" /> PHOTO AUDIT FEED
                        </span>
                        <span>18 / 18 DONE</span>
                      </div>
                      {[
                        { zone: 'Wing A Lobby & Glass', time: 'Sample shift' },
                        { zone: 'OPD Waiting Corridor', time: 'Sample shift' },
                        { zone: 'Basement Waste Bay', time: 'Sample shift' },
                      ].map((row, i) => (
                        <motion.div
                          key={row.zone}
                          initial={{ opacity: 0, x: -16 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ type: 'spring', stiffness: 180, damping: 20, delay: i * 0.1 }}
                          className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/8 px-4 py-3 text-white"
                        >
                          <span className="flex items-center gap-2.5 text-sm font-medium">
                            <CheckCircle2 className="h-4 w-4 text-[#1668E3]" />
                            {row.zone}
                          </span>
                          <span className="font-mono text-xs text-white/60">{row.time}</span>
                        </motion.div>
                      ))}
                    </motion.div>
                  )}

                  {active === 2 && (
                    <motion.div
                      key="scene-2"
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      transition={{ type: 'spring', stiffness: 140, damping: 20 }}
                      className="w-full"
                    >
                      <div className="flex items-center justify-between rounded-2xl border border-[#1A1512]/10 bg-[#EFEAE0] p-4">
                        <div className="flex items-center gap-3">
                          <Zap className="h-5 w-5 text-[#FF6B57]" />
                          <div>
                            <div className="text-sm font-bold text-[#1A1512]">Standby Reliever Offer</div>
                            <div className="text-xs text-[#1A1512]/65">Supervisor-assigned shift cover</div>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#1668E3]">Sample data</span>
                      </div>

                      <div className="relative my-9 flex items-center">
                        <div className="h-0.5 w-full bg-gradient-to-r from-[#1668E3] via-[#FF6B57] to-emerald-600" />
                        <motion.div
                          animate={{ x: [-80, 80] }}
                          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute left-1/2 -translate-x-1/2 rounded-full bg-white p-2 shadow-md ring-2 ring-[#1668E3]/30"
                        >
                          <AltsanHummingbirdLogo isFlying size={28} />
                        </motion.div>
                      </div>

                      <div className="flex justify-between font-mono text-[11px] text-[#1A1512]/65">
                        <span>Standby Hub</span>
                        <span>On-Site Check-In</span>
                      </div>
                    </motion.div>
                  )}

                  {active === 3 && (
                    <motion.div
                      key="scene-3"
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -16 }}
                      transition={{ type: 'spring', stiffness: 140, damping: 20 }}
                      className="w-full space-y-3"
                    >
                      <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#1668E3]">
                        <FileCheck2 className="h-4 w-4" /> MONTHLY COMMITTEE REPORT (SAMPLE)
                      </div>
                      {[
                        { label: 'GPS-Checked Shift Logs', badge: 'Included' },
                        { label: 'Shift Photo Checklists', badge: 'Included' },
                        { label: 'Reliever Coverage Summary', badge: 'Included' },
                        { label: 'Site Ticket Status', badge: 'Included' },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="flex items-center justify-between rounded-2xl border border-[#1A1512]/10 bg-[#EFEAE0]/70 px-4 py-3 text-xs font-semibold text-[#1A1512]"
                        >
                          <span className="flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 text-[#1668E3]" />
                            {item.label}
                          </span>
                          <span className="font-mono font-bold text-emerald-700">{item.badge}</span>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
