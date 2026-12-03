import React, { useRef, useState } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  AnimatePresence,
} from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Clock,
  Camera,
  Sparkles,
} from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

type SectorTab = 'rwa' | 'hospital' | 'corporate';

const SECTOR_SNAPSHOTS: Record<
  SectorTab,
  {
    label: string;
    site: string;
    coords: string;
    shift: string;
    roster: Array<{ name: string; zone: string; time: string }>;
  }
> = {
  rwa: {
    label: 'Housing Society',
    site: 'Baner Crest RWA • Wing A–D',
    coords: '18.5590° N, 73.7868° E • 25m Fence',
    shift: '12 / 12 Staff Checked In',
    roster: [
      { name: 'Ramesh K.', zone: 'Wing A & Lift Lobbies', time: '06:28 AM' },
      { name: 'Sunita M.', zone: 'Clubhouse & Podium', time: '06:29 AM' },
      { name: 'Prakash D.', zone: 'Basement & Waste Bay', time: '06:31 AM' },
    ],
  },
  hospital: {
    label: 'Hospital',
    site: 'Aundh Care • ICU & OPD Wing',
    coords: '18.5602° N, 73.8075° E • 15m Fence',
    shift: '18 / 18 Sterile Crew Active',
    roster: [
      { name: 'Kavita S.', zone: 'ICU Scrub & Corridor', time: '06:55 AM' },
      { name: 'Vikram P.', zone: 'Diagnostic Wing B', time: '06:58 AM' },
      { name: 'Meena R.', zone: 'Pediatric Ward 2F', time: '06:59 AM' },
    ],
  },
  corporate: {
    label: 'Corporate',
    site: 'Hinjawadi Ph-II • Tower B',
    coords: '18.5913° N, 73.7389° E • 30m Fence',
    shift: '24 / 24 Floor Crew Active',
    roster: [
      { name: 'Ajay N.', zone: 'Floors 4–7 Workstations', time: '07:54 AM' },
      { name: 'Pooja G.', zone: 'Boardrooms & Pantry', time: '07:57 AM' },
      { name: 'Sandeep T.', zone: 'Atrium & Reception', time: '07:59 AM' },
    ],
  },
};

export const StoryHero: React.FC<{ appUrl: string }> = ({ appUrl }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sector, setSector] = useState<SectorTab>('rwa');
  const [ctaHover, setCtaHover] = useState(false);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 22,
  });

  // Multi-element scroll parallax choreography
  const headlineY = useTransform(smoothScroll, [0, 1], [0, -70]);
  const deckY = useTransform(smoothScroll, [0, 1], [0, -110]);
  const deckScale = useTransform(smoothScroll, [0, 1], [1, 0.94]);
  const birdX = useTransform(smoothScroll, [0, 1], [0, 140]);
  const birdY = useTransform(smoothScroll, [0, 1], [0, -160]);
  const birdRotate = useTransform(smoothScroll, [0, 1], [-4, 14]);
  const floatLeftY = useTransform(smoothScroll, [0, 1], [0, -180]);
  const floatRightY = useTransform(smoothScroll, [0, 1], [0, -140]);

  const current = SECTOR_SNAPSHOTS[sector];

  return (
    <section
      ref={containerRef}
      id="hero-command"
      className="relative pt-10 pb-20 sm:pt-14 sm:pb-28 lg:pt-16 lg:pb-32"
    >
      {/* Ambient Parallax Hummingbird Flying Across the Stage */}
      <motion.div
        aria-hidden="true"
        style={{ x: birdX, y: birdY, rotate: birdRotate }}
        className="pointer-events-none absolute top-12 right-[4%] z-0 opacity-[0.13] sm:opacity-[0.18]"
      >
        <AltsanHummingbirdLogo variant="watermark" isFlying size={440} />
      </motion.div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Centered Editorial Hero Copy */}
        <motion.div
          style={{ y: headlineY }}
          className="mx-auto max-w-4xl text-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-[#1E1B4B]/12 bg-white/90 px-4 py-1.5 text-xs font-semibold text-[#1E1B4B] shadow-indigo-sm backdrop-blur-md"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF6B57] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF6B57]" />
            </span>
            <span>Pune &amp; PCMC • Live Facility Operations</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.05 }}
            className="font-display text-4xl font-extrabold tracking-tight text-[#1E1B4B] sm:text-6xl lg:text-[4.25rem] lg:leading-[1.05]"
          >
            Ground staff that{' '}
            <span className="bg-gradient-to-r from-[#FF6B57] via-[#FF543D] to-[#E85642] bg-clip-text text-transparent">
              moves with precision.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.12 }}
            className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#4E4B70] sm:text-lg"
          >
            Altsan replaces unverified muster rolls with hardware geofencing,
            timestamped photo audits, and &lt;15-minute reliever dispatch for housing
            societies, hospitals, and corporate campuses.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.18 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3.5"
          >
            <motion.a
              href="/contact"
              whileHover={{ scale: 1.03, y: -2 }}
              whileTap={{ scale: 0.98 }}
              onMouseEnter={() => setCtaHover(true)}
              onMouseLeave={() => setCtaHover(false)}
              className="group inline-flex items-center gap-2.5 rounded-full bg-[#FF6B57] px-7 py-3.5 text-sm font-bold text-white shadow-indigo-md transition-colors hover:bg-[#E85642]"
            >
              <AltsanHummingbirdLogo variant="light" isHovered={ctaHover} size={20} />
              <span>Request Staffing Proposal</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </motion.a>

            <motion.a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ y: -2 }}
              className="inline-flex items-center gap-2 rounded-full border border-[#1E1B4B]/15 bg-white/90 px-6 py-3.5 text-sm font-semibold text-[#1E1B4B] shadow-indigo-sm backdrop-blur-sm transition-colors hover:border-[#1E1B4B]/30 hover:bg-white"
            >
              <span>Launch Web App</span>
              <ArrowUpRight className="h-4 w-4 text-[#FF6B57]" />
            </motion.a>
          </motion.div>
        </motion.div>

        {/* Multi-Element Hero Stage Below Copy */}
        <div className="relative mx-auto mt-14 max-w-5xl">
          {/* Floating Parallax Element 1 (Left): Geo-Fence & KYC Trust Card */}
          <motion.div
            style={{ y: floatLeftY }}
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.25 }}
            className="mb-4 lg:mb-0 lg:absolute lg:-left-8 lg:top-14 lg:z-20 lg:w-64 rounded-2xl border border-[#1E1B4B]/10 bg-white/95 p-4 shadow-indigo-md backdrop-blur-md"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#1E1B4B]">100% Police &amp; Aadhaar KYC</div>
                <div className="text-[11px] text-[#4E4B70]">Geo-Fenced Gate Lock</div>
              </div>
            </div>
          </motion.div>

          {/* Floating Parallax Element 2 (Right): <15m Reliever Dispatch */}
          <motion.div
            style={{ y: floatRightY }}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.3 }}
            className="mb-4 lg:mb-0 lg:absolute lg:-right-8 lg:bottom-12 lg:z-20 lg:w-68 rounded-2xl border border-[#FF6B57]/25 bg-[#13112E] p-4 text-white shadow-indigo-lg"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF6B57]/15">
                <AltsanHummingbirdLogo variant="coral" isFlying size={22} />
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Clock className="h-3.5 w-3.5 text-[#FF6B57]" />
                  <span>Reliever Dispatched:</span>
                  <span className="font-mono text-[#FF6B57]">11m 40s</span>
                </div>
                <div className="text-[11px] text-[#FAF7F2]/70">Baner Standby Hub • Zero Gap</div>
              </div>
            </div>
          </motion.div>

          {/* Center Hero Element: Interactive Live Command Deck */}
          <motion.div
            style={{ y: deckY, scale: deckScale }}
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 100, damping: 22, delay: 0.2 }}
            className="relative z-10 rounded-[2rem] border border-[#1E1B4B]/12 bg-white/95 p-5 sm:p-8 shadow-indigo-lg backdrop-blur-md"
          >
            {/* Top Bar + Sector Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E1B4B]/10 pb-5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF0ED] text-[#FF6B57]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#4E4B70]">
                    Altsan Command Center
                  </div>
                  <div className="text-sm font-bold text-[#1E1B4B]">Live Multi-Site Telemetry</div>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Facility Sector"
                className="inline-flex rounded-full border border-[#1E1B4B]/10 bg-[#FAF7F2] p-1"
              >
                {(Object.keys(SECTOR_SNAPSHOTS) as SectorTab[]).map((tab) => {
                  const active = sector === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSector(tab)}
                      className={`relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active ? 'text-white' : 'text-[#4E4B70] hover:text-[#1E1B4B]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="storyHeroTab"
                          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                          className="absolute inset-0 rounded-full bg-[#1E1B4B]"
                        />
                      )}
                      <span className="relative z-10">{SECTOR_SNAPSHOTS[tab].label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Animated Sector Snapshot */}
            <AnimatePresence mode="wait">
              <motion.div
                key={sector}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 180, damping: 22 }}
                className="mt-5 grid gap-5 md:grid-cols-12"
              >
                <div className="flex flex-col justify-between rounded-2xl bg-[#FAF7F2] p-5 md:col-span-5">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                      {current.shift}
                    </span>
                    <h2 className="mt-3 font-display text-xl font-bold text-[#1E1B4B]">
                      {current.site}
                    </h2>
                    <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] text-[#4E4B70]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FF6B57]" />
                      {current.coords}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[#1E1B4B]/10 pt-4 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E1B4B]">
                      <Camera className="h-4 w-4 text-[#FF6B57]" />
                      Photo Audits Active
                    </span>
                    <span className="font-mono font-bold text-emerald-700">99.4% SLA</span>
                  </div>
                </div>

                <div className="space-y-2.5 md:col-span-7">
                  {current.roster.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between rounded-2xl border border-[#1E1B4B]/8 bg-white px-4 py-3 shadow-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1E1B4B] text-xs font-bold text-white">
                          {item.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#1E1B4B]">{item.name}</div>
                          <div className="text-xs text-[#4E4B70]">{item.zone}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Verified
                        </span>
                        <div className="mt-0.5 font-mono text-[11px] text-[#4E4B70]">
                          {item.time}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

