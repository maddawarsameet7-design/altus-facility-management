import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useInView,
  animate,
} from 'framer-motion';
import { MapPin, CheckCircle2, Camera, Radio, ShieldCheck } from 'lucide-react';

type PortalSector = 'rwa' | 'hospital' | 'corporate';

interface SectorView {
  label: string;
  site: string;
  hub: string;
  geofence: string;
  coverage: string;
  roster: Array<{ name: string; role: string; zone: string; time: string }>;
}

const PORTAL_DATA: Record<PortalSector, SectorView> = {
  rwa: {
    label: 'Housing Society',
    site: 'Baner Crest RWA • Wings A–D',
    hub: 'Baner Hub • 1.2 km away',
    geofence: '25m Gate Lock Active',
    coverage: '12 / 12 Checked In',
    roster: [
      { name: 'Ramesh K.', role: 'Lead Housekeeping', zone: 'Wing A & Lift Lobbies', time: '06:28 AM' },
      { name: 'Sunita M.', role: 'Sanitation Crew', zone: 'Clubhouse & Podium', time: '06:29 AM' },
      { name: 'Prakash D.', role: 'Reliever Standby', zone: 'Basement & Waste Bay', time: '06:31 AM' },
    ],
  },
  hospital: {
    label: 'Hospital',
    site: 'Aundh Care • ICU & OPD Wing',
    hub: 'Aundh Hub • 0.9 km away',
    geofence: '15m Sterile Lock Active',
    coverage: '18 / 18 Checked In',
    roster: [
      { name: 'Kavita S.', role: 'Sterile Zone Lead', zone: 'ICU Scrub & Corridor', time: '06:55 AM' },
      { name: 'Vikram P.', role: 'OPD Hygiene', zone: 'Diagnostic Wing B', time: '06:58 AM' },
      { name: 'Meena R.', role: 'Ward Sanitation', zone: 'Pediatric Ward 2F', time: '06:59 AM' },
    ],
  },
  corporate: {
    label: 'Corporate',
    site: 'Hinjawadi Ph-II • Tower B',
    hub: 'Wakad Hub • 2.4 km away',
    geofence: '30m Campus Lock Active',
    coverage: '24 / 24 Checked In',
    roster: [
      { name: 'Ajay N.', role: 'Floor Supervisor', zone: 'Floors 4–7 Workstations', time: '07:54 AM' },
      { name: 'Pooja G.', role: 'Executive Pantry', zone: 'Boardrooms & Lounge', time: '07:57 AM' },
      { name: 'Sandeep T.', role: 'Atrium Crew', zone: 'Lobby & Reception', time: '07:59 AM' },
    ],
  },
};

const PUNE_HUBS = [
  { name: 'Baner Hub', status: '4 Standby' },
  { name: 'Wakad Hub', status: '3 Standby' },
  { name: 'Hinjawadi Hub', status: '5 Standby' },
  { name: 'Kharadi Hub', status: '4 Standby' },
];

const CountUpStat: React.FC<{
  target: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  label: string;
}> = ({ target, decimals = 0, prefix = '', suffix = '', label }) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [val, setVal] = useState(`${prefix}${(0).toFixed(decimals)}${suffix}`);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, target, {
      duration: 1.4,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        setVal(`${prefix}${latest.toFixed(decimals)}${suffix}`);
      },
    });
    return () => controls.stop();
  }, [inView, target, decimals, prefix, suffix]);

  return (
    <div ref={ref} className="border-l-2 border-[#1668E3] pl-4">
      <div className="font-mono text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
        {val}
      </div>
      <div className="mt-1 text-xs font-medium text-white/65 sm:text-sm">{label}</div>
    </div>
  );
};

export const CommandPortalHero: React.FC = () => {
  const portalRef = useRef<HTMLDivElement>(null);
  const [sector, setSector] = useState<PortalSector>('rwa');

  const { scrollYProgress } = useScroll({
    target: portalRef,
    offset: ['start 90%', 'center 45%'],
  });

  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 20 });
  const scale = useTransform(smooth, [0, 1], [0.91, 1]);
  const radius = useTransform(smooth, [0, 1], [40, 0]);

  const current = PORTAL_DATA[sector];

  return (
    <section
      ref={portalRef}
      className="relative bg-[#DCE6F0] py-8 sm:py-12"
    >
      <motion.div
        style={{ scale, borderRadius: radius }}
        className="mx-auto overflow-hidden bg-[#090B12] px-4 py-16 text-white shadow-2xl sm:px-8 sm:py-24 lg:px-12"
      >
        <div className="mx-auto max-w-7xl">
          {/* Kinetic Masked Section Title */}
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#60A5FA]">
                <Radio className="h-3.5 w-3.5 animate-pulse text-[#FF6B57]" />
                Live Command Portal
              </span>
              <div className="overflow-hidden">
                <motion.h2
                  initial={{ y: 40, opacity: 0 }}
                  whileInView={{ y: 0, opacity: 1 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ type: 'spring', stiffness: 100, damping: 20 }}
                  className="font-serif-editorial mt-3 text-4xl font-normal tracking-[-0.02em] text-white sm:text-5xl lg:text-6xl"
                >
                  Every site, every shift,{' '}
                  <span className="italic text-[#60A5FA]">in real time.</span>
                </motion.h2>
              </div>
            </div>

            {/* Sector Pill Switcher */}
            <div
              role="tablist"
              aria-label="Live Command Portal Sector"
              className="inline-flex rounded-full border border-white/15 bg-white/5 p-1.5 backdrop-blur-md"
            >
              {(Object.keys(PORTAL_DATA) as PortalSector[]).map((key) => {
                const active = sector === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSector(key)}
                    className={`relative rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                      active ? 'text-white' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="portalSectorPill"
                        transition={{ type: 'spring', stiffness: 250, damping: 24 }}
                        className="absolute inset-0 rounded-full bg-[#1668E3]"
                      />
                    )}
                    <span className="relative z-10">{PORTAL_DATA[key].label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Animated Count-Up Metrics Strip */}
          <div className="mt-12 grid gap-6 border-y border-white/10 py-8 sm:grid-cols-2 lg:grid-cols-4">
            <CountUpStat target={99.4} decimals={1} suffix="%" label="Shift Fulfillment Rate" />
            <CountUpStat target={15} prefix="< " suffix=" min" label="Emergency Reliever Dispatch" />
            <CountUpStat target={100} suffix="%" label="Police & Aadhaar KYC Verified" />
            <CountUpStat target={0} suffix="%" label="Phantom Billing Tolerance" />
          </div>

          {/* Interactive Command Center Grid */}
          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            {/* Left: Site & Pune Hub Pings */}
            <div className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.04] p-6 lg:col-span-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={sector}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ type: 'spring', stiffness: 160, damping: 22 }}
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-300">
                      {current.coverage}
                    </span>
                    <span className="font-mono text-[11px] text-white/55">{current.hub}</span>
                  </div>

                  <h3 className="font-serif-editorial mt-5 text-2xl font-normal text-white sm:text-3xl">
                    {current.site}
                  </h3>
                  <p className="mt-2 flex items-center gap-2 font-mono text-xs text-[#60A5FA]">
                    <MapPin className="h-4 w-4 text-[#FF6B57]" />
                    {current.geofence}
                  </p>
                </motion.div>
              </AnimatePresence>

              {/* Pulsing Pune/PCMC Standby Hubs */}
              <div className="mt-8 border-t border-white/10 pt-5">
                <div className="mb-3 font-mono text-[11px] uppercase tracking-wider text-white/50">
                  Active Pune &amp; PCMC Reliever Hubs
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {PUNE_HUBS.map((hub) => (
                    <motion.div
                      key={hub.name}
                      whileHover={{ scale: 1.03, borderColor: 'rgba(255,107,87,0.45)' }}
                      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-white/90">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF6B57] opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF6B57]" />
                        </span>
                        {hub.name}
                      </span>
                      <span className="font-mono text-[10px] text-emerald-300">{hub.status}</span>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Live Roster Feed */}
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-white/75">
                  <Camera className="h-4 w-4 text-[#FF6B57]" />
                  VERIFIED ON-SITE ROSTER
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  GPS + Selfie Locked
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={`roster-${sector}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ type: 'spring', stiffness: 160, damping: 22 }}
                  className="space-y-3"
                >
                  {current.roster.map((staff, idx) => (
                    <motion.div
                      key={staff.name}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ type: 'spring', stiffness: 180, damping: 20, delay: idx * 0.08 }}
                      whileHover={{ x: 4, backgroundColor: 'rgba(255,255,255,0.09)' }}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3.5 transition-colors"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1668E3] text-xs font-bold text-white">
                          {staff.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white">
                            {staff.name}{' '}
                            <span className="text-xs font-normal text-white/55">
                              • {staff.role}
                            </span>
                          </div>
                          <div className="text-xs text-white/65">{staff.zone}</div>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Verified
                        </span>
                        <div className="mt-1 font-mono text-[11px] text-white/55">
                          {staff.time}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};

