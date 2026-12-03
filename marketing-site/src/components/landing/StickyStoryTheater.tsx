import React, { useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useMotionValueEvent,
} from 'framer-motion';
import {
  MapPin,
  Camera,
  Zap,
  FileCheck2,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

interface Chapter {
  id: string;
  step: string;
  tag: string;
  title: string;
  body: string;
  statLabel: string;
  statValue: string;
}

const CHAPTERS: Chapter[] = [
  {
    id: 'geofence',
    step: '01',
    tag: 'Hardware Geofence Lock',
    title: 'Zero proxy clock-ins. Verified at the gate.',
    body: 'Attendance stays locked until the staff member physically enters your 15m–30m property perimeter. Off-site check-ins are impossible.',
    statLabel: 'Perimeter Accuracy',
    statValue: '± 4.2m GPS',
  },
  {
    id: 'photo',
    step: '02',
    tag: 'Photo-Verified Hygiene',
    title: 'Timestamped proof for every lobby, lift, and ward.',
    body: 'Workers capture live zone photos upon task completion. Committees and facility heads inspect spotless proof without chasing supervisors.',
    statLabel: 'Daily Audit Compliance',
    statValue: '100% Stamped',
  },
  {
    id: 'reliever',
    step: '03',
    tag: '<15-Min Reliever Flight',
    title: 'Instant hub dispatch when someone calls in sick.',
    body: 'Missed check-ins trigger our nearest Baner, Wakad, or Kharadi standby hub—routing a KYC-verified reliever to your gate in under 15 minutes.',
    statLabel: 'Avg Hub Dispatch',
    statValue: '11m 40s',
  },
  {
    id: 'compliance',
    step: '04',
    tag: 'Zero Phantom Billing',
    title: 'Every billed rupee backed by GPS & EPFO/ESIC proof.',
    body: 'Monthly GST invoices reconcile 1:1 with verified attendance logs, bundled with EPFO ECR challans and ESIC payment receipts.',
    statLabel: 'Phantom Shifts Billed',
    statValue: '0%',
  },
];

export const StickyStoryTheater: React.FC = () => {
  const storyRef = useRef<HTMLDivElement>(null);
  const [activeChapter, setActiveChapter] = useState(0);

  const { scrollYProgress } = useScroll({
    target: storyRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const idx = Math.min(
      CHAPTERS.length - 1,
      Math.max(0, Math.floor(v * CHAPTERS.length))
    );
    setActiveChapter(idx);
  });

  const current = CHAPTERS[activeChapter];

  return (
    <section
      id="timeline"
      ref={storyRef}
      className="relative py-10 sm:py-16 lg:h-[260vh]"
    >
      <div className="lg:sticky lg:top-20 lg:flex lg:h-[calc(100vh-5rem)] lg:items-center">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            {/* Left Narrative Column */}
            <div className="lg:col-span-5">
              <div className="mb-5 flex items-center gap-2">
                {CHAPTERS.map((ch, idx) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChapter(idx)}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx === activeChapter
                        ? 'w-10 bg-[#FF6B57]'
                        : 'w-3 bg-[#1E1B4B]/20 hover:bg-[#1E1B4B]/40'
                    }`}
                    aria-label={`Jump to chapter ${ch.step}: ${ch.tag}`}
                  />
                ))}
                <span className="ml-2 font-mono text-xs font-bold text-[#4E4B70]">
                  {current.step} / 04
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -18 }}
                  transition={{ type: 'spring', stiffness: 140, damping: 20 }}
                >
                  <span className="inline-flex items-center gap-2 rounded-full bg-[#FFF0ED] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                    {current.tag}
                  </span>
                  <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#1E1B4B] sm:text-4xl">
                    {current.title}
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-[#4E4B70]">
                    {current.body}
                  </p>

                  <div className="mt-7 inline-flex items-center gap-4 rounded-2xl border border-[#1E1B4B]/10 bg-white px-5 py-3.5 shadow-indigo-sm">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#4E4B70]">
                        {current.statLabel}
                      </div>
                      <div className="font-mono text-xl font-extrabold text-[#1E1B4B]">
                        {current.statValue}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Desktop Chapter List for quick inspection */}
              <div className="mt-8 hidden space-y-2 lg:block">
                {CHAPTERS.map((ch, idx) => {
                  const isActive = idx === activeChapter;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActiveChapter(idx)}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-left text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-[#1E1B4B] text-white shadow-sm'
                          : 'text-[#4E4B70] hover:bg-[#1E1B4B]/5 hover:text-[#1E1B4B]'
                      }`}
                    >
                      <span>
                        <span className="mr-2 font-mono opacity-75">{ch.step}</span>
                        {ch.tag}
                      </span>
                      {isActive && <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B57]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Interactive Hero Visual Stage */}
            <div className="lg:col-span-7">
              <div className="relative overflow-hidden rounded-[2.25rem] border border-[#1E1B4B]/12 bg-[#13112E] p-6 sm:p-10 text-white shadow-indigo-lg min-h-[380px] sm:min-h-[440px] flex items-center justify-center">
                <AnimatePresence mode="wait">
                  {activeChapter === 0 && (
                    <motion.div
                      key="vis-geofence"
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      transition={{ type: 'spring', stiffness: 140, damping: 20 }}
                      className="flex w-full flex-col items-center text-center"
                    >
                      <div className="relative flex h-52 w-52 items-center justify-center">
                        <motion.div
                          animate={{ scale: [0.85, 1.35, 0.85], opacity: [0.6, 0.1, 0.6] }}
                          transition={{ duration: 2.6, repeat: Infinity }}
                          className="absolute inset-0 rounded-full border-2 border-[#FF6B57]"
                        />
                        <div className="absolute inset-6 rounded-full border border-dashed border-white/25" />
                        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FF6B57] text-white shadow-lg">
                          <MapPin className="h-8 w-8" />
                        </div>
                      </div>
                      <div className="mt-5 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 font-mono text-xs">
                        Baner Society Gate • Inside 25m Fence • Verified 06:28:14 AM
                      </div>
                    </motion.div>
                  )}

                  {activeChapter === 1 && (
                    <motion.div
                      key="vis-photo"
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -16 }}
                      transition={{ type: 'spring', stiffness: 140, damping: 20 }}
                      className="w-full max-w-md space-y-3"
                    >
                      <div className="flex items-center justify-between pb-2">
                        <span className="inline-flex items-center gap-2 font-mono text-xs text-[#FF6B57]">
                          <Camera className="h-4 w-4" />
                          LIVE HYGIENE AUDIT LOG
                        </span>
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                          18 / 18 Verified
                        </span>
                      </div>
                      {[
                        { zone: 'Wing A Lobby & Glass', time: '06:42 AM', score: '9.9/10' },
                        { zone: 'ICU Scrub Corridor', time: '07:15 AM', score: '10/10' },
                        { zone: 'Basement Parking & Waste Bay', time: '08:05 AM', score: '9.8/10' },
                      ].map((row, i) => (
                        <motion.div
                          key={row.zone}
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.1 }}
                          className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/8 px-4 py-3.5"
                        >
                          <div className="flex items-center gap-3">
                            <CheckCircle2 className="h-5 w-5 text-[#FF6B57]" />
                            <div>
                              <div className="text-sm font-bold">{row.zone}</div>
                              <div className="font-mono text-[11px] text-white/60">
                                Photo Stamped • {row.time}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-bold text-emerald-300">
                            {row.score}
                          </span>
                        </motion.div>
                      ))}
                    </motion.div>
                  )}

                  {activeChapter === 2 && (
                    <motion.div
                      key="vis-reliever"
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      transition={{ type: 'spring', stiffness: 140, damping: 20 }}
                      className="w-full max-w-md"
                    >
                      <div className="flex items-center justify-between rounded-2xl border border-[#FF6B57]/30 bg-[#FF6B57]/10 p-4">
                        <div className="flex items-center gap-3">
                          <Zap className="h-5 w-5 text-[#FF6B57]" />
                          <div>
                            <div className="text-sm font-bold">Standby Reliever Dispatched</div>
                            <div className="text-xs text-white/70">Baner Hub → Wing A Site</div>
                          </div>
                        </div>
                        <span className="font-mono text-base font-extrabold text-[#FF6B57]">
                          11m 40s
                        </span>
                      </div>

                      <div className="relative my-8 flex items-center justify-between px-4">
                        <div className="h-0.5 flex-1 bg-gradient-to-r from-[#FF6B57] via-[#FF8573] to-emerald-400" />
                        <motion.div
                          animate={{ x: [-90, 90] }}
                          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute left-1/2 -translate-x-1/2 rounded-full bg-[#13112E] p-2 ring-2 ring-[#FF6B57]"
                        >
                          <AltsanHummingbirdLogo variant="coral" isFlying size={28} />
                        </motion.div>
                      </div>

                      <div className="flex justify-between font-mono text-xs text-white/70">
                        <span>Baner Standby Pool</span>
                        <span>On-Site Gate Check-In</span>
                      </div>
                    </motion.div>
                  )}

                  {activeChapter === 3 && (
                    <motion.div
                      key="vis-compliance"
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -16 }}
                      transition={{ type: 'spring', stiffness: 140, damping: 20 }}
                      className="w-full max-w-md space-y-3"
                    >
                      <div className="flex items-center gap-2 font-mono text-xs text-[#FF6B57]">
                        <FileCheck2 className="h-4 w-4" />
                        MONTHLY STATUTORY AUDIT PACK
                      </div>
                      <div className="rounded-2xl border border-white/12 bg-white/8 p-5">
                        <div className="flex items-center justify-between border-b border-white/10 pb-3">
                          <span className="text-sm font-semibold">GPS-Verified Shift Match</span>
                          <span className="font-mono text-sm font-bold text-emerald-300">100.0%</span>
                        </div>
                        <div className="mt-3 space-y-2.5 text-xs text-white/80">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-2">
                              <ShieldCheck className="h-4 w-4 text-[#FF6B57]" />
                              EPFO ECR Challan PDF
                            </span>
                            <span className="font-mono text-emerald-300">Attached</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-2">
                              <ShieldCheck className="h-4 w-4 text-[#FF6B57]" />
                              ESIC Contribution Receipt
                            </span>
                            <span className="font-mono text-emerald-300">Attached</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-2">
                              <ShieldCheck className="h-4 w-4 text-[#FF6B57]" />
                              GST Tax Invoice (Zero Phantom Shifts)
                            </span>
                            <span className="font-mono text-emerald-300">Ready</span>
                          </div>
                        </div>
                      </div>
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

