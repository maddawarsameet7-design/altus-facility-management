import React, { useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
} from 'framer-motion';
import { MapPin, CheckCircle2, Camera, Radio, ShieldCheck } from 'lucide-react';

type PortalSector = 'rwa' | 'hospital' | 'corporate';

interface SectorView {
  label: string;
  site: string;
  workflow: string;
  coverage: string;
  roster: Array<{ name: string; role: string; zone: string; time: string }>;
}

const PORTAL_DATA: Record<PortalSector, SectorView> = {
  rwa: {
    label: 'Housing Society',
    site: 'Sample Housing Society • Wings A–D',
    workflow: 'Day Shift Roster (Sample)',
    coverage: 'Shift Check-In View',
    roster: [
      { name: 'Staff Member A', role: 'Housekeeping Lead', zone: 'Wing A & Lift Lobbies', time: '06:30 AM' },
      { name: 'Staff Member B', role: 'Common Area Crew', zone: 'Clubhouse & Courtyard', time: '06:32 AM' },
      { name: 'Staff Member C', role: 'Reliever Standby', zone: 'Basement & Utility Area', time: '06:35 AM' },
    ],
  },
  hospital: {
    label: 'Hospital',
    site: 'Sample Clinic & OPD Wing',
    workflow: 'Morning Shift Roster (Sample)',
    coverage: 'Shift Check-In View',
    roster: [
      { name: 'Staff Member D', role: 'Wing Housekeeping', zone: 'OPD Waiting & Reception', time: '07:00 AM' },
      { name: 'Staff Member E', role: 'Common Area Crew', zone: 'Diagnostic Corridor', time: '07:02 AM' },
      { name: 'Staff Member F', role: 'Washroom Attendant', zone: 'Public Restrooms', time: '07:04 AM' },
    ],
  },
  corporate: {
    label: 'Corporate',
    site: 'Sample Office Campus • Block B',
    workflow: 'Office Shift Roster (Sample)',
    coverage: 'Shift Check-In View',
    roster: [
      { name: 'Staff Member G', role: 'Floor Supervisor', zone: 'Workstation Floors', time: '08:00 AM' },
      { name: 'Staff Member H', role: 'Pantry & Meeting Rooms', zone: 'Conference Wing', time: '08:03 AM' },
      { name: 'Staff Member I', role: 'Lobby Crew', zone: 'Main Reception', time: '08:05 AM' },
    ],
  },
};

const PROCESS_STEPS = [
  {
    step: 'Step 01',
    title: 'GPS-checked attendance',
    detail: 'Workers clock in with a GPS check at your site.',
  },
  {
    step: 'Step 02',
    title: 'Photo checklists',
    detail: 'Common areas are logged with shift photos for supervisor review.',
  },
  {
    step: 'Step 03',
    title: 'Reliever offers when someone is absent',
    detail: 'Supervisors send shift offers to available standby staff when a worker is away.',
  },
  {
    step: 'Step 04',
    title: 'Monthly report for the committee or facility head',
    detail: 'Attendance logs, checklist summaries, and ticket notes compiled each month.',
  },
];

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
      className="relative bg-[#0B0D18] py-8 sm:py-12"
    >
      <motion.div
        style={{ scale, borderRadius: radius }}
        className="mx-auto overflow-hidden bg-[#090B12] px-4 py-16 text-white shadow-2xl sm:px-8 sm:py-24 lg:px-12"
      >
        <div className="mx-auto max-w-7xl">
          {/* Section Title + Sample Data Badge */}
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#60A5FA]">
                  <Radio className="h-3.5 w-3.5 text-[#FF6B57]" />
                  Operations Portal Preview
                </span>
                <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-200">
                  Sample data
                </span>
              </div>
              <div className="overflow-hidden">
                <motion.h2
                  initial={{ y: 40, opacity: 0 }}
                  whileInView={{ y: 0, opacity: 1 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ type: 'spring', stiffness: 100, damping: 20 }}
                  className="font-serif-editorial mt-3 text-4xl font-normal tracking-[-0.02em] text-white sm:text-5xl lg:text-6xl"
                >
                  Every site, every shift,{' '}
                  <span className="italic text-[#60A5FA]">clearly tracked.</span>
                </motion.h2>
              </div>
            </div>

            {/* Sector Pill Switcher */}
            <div
              role="tablist"
              aria-label="Operations Portal Sector"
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

          {/* 4 Process Steps (No invented numbers or counters) */}
          <div className="mt-12 grid gap-6 border-y border-white/10 py-8 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((item) => (
              <div key={item.step} className="border-l-2 border-[#1668E3] pl-4">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#60A5FA]">
                  {item.step}
                </div>
                <div className="mt-1 text-base font-semibold text-white">{item.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-white/65">{item.detail}</p>
              </div>
            ))}
          </div>

          {/* Sample Command Center Grid */}
          <div className="mt-10 grid gap-6 lg:grid-cols-12">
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
                    <span className="font-mono text-[11px] text-white/55">Sample data</span>
                  </div>

                  <h3 className="font-serif-editorial mt-5 text-2xl font-normal text-white sm:text-3xl">
                    {current.site}
                  </h3>
                  <p className="mt-2 flex items-center gap-2 font-mono text-xs text-[#60A5FA]">
                    <MapPin className="h-4 w-4 text-[#FF6B57]" />
                    {current.workflow}
                  </p>
                </motion.div>
              </AnimatePresence>

              <div className="mt-8 border-t border-white/10 pt-5 text-xs leading-relaxed text-white/65">
                Illustrative portal preview showing how shift check-ins, checklist photos, and reliever offers appear for site committees and facility heads.
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-white/75">
                  <Camera className="h-4 w-4 text-[#FF6B57]" />
                  SAMPLE SHIFT ROSTER
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  GPS + Photo Check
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
                          {staff.name.slice(-1)}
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
                          GPS Checked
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
