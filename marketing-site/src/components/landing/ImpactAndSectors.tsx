import React from 'react';
import { motion } from 'framer-motion';
import { Building2, HeartPulse, Briefcase, CheckCircle2, ShieldAlert } from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

const METRICS = [
  { value: '99.4%', label: 'Shift Fulfillment Rate' },
  { value: '< 15 min', label: 'Reliever Hub Dispatch' },
  { value: '100%', label: 'Police & Aadhaar KYC' },
  { value: '0%', label: 'Phantom Billing Tolerance' },
];

const SECTORS = [
  {
    icon: <Building2 className="h-6 w-6 text-[#FF6B57]" />,
    title: 'Housing Societies (RWAs)',
    desc: 'Wing lobbies, basements, clubhouses, and podium decks kept spotless with resident ticket tracking and committee-ready billing.',
    bullets: ['Morning & evening shifts', 'Weekly supervisor scores'],
  },
  {
    icon: <HeartPulse className="h-6 w-6 text-[#FF6B57]" />,
    title: 'Hospitals & Clinics',
    desc: 'Sterile-zone sanitation protocols for ICUs, OPDs, diagnostic wings, and patient wards with strict infection-control checklists.',
    bullets: ['24x7 rotational rosters', 'Bio-clean audit logs'],
  },
  {
    icon: <Briefcase className="h-6 w-6 text-[#FF6B57]" />,
    title: 'Corporate Campuses',
    desc: 'Workstations, boardrooms, cafeterias, and executive restrooms managed seamlessly across Hinjawadi, Baner, and Kharadi.',
    bullets: ['Zero disruption upkeep', 'SLA-backed attendance'],
  },
];

const LOCALITIES = [
  'Baner',
  'Balewadi',
  'Wakad',
  'Hinjawadi',
  'Aundh',
  'Kharadi',
  'Pimple Saudagar',
  'Viman Nagar',
  'PCMC',
];

export const ImpactAndSectors: React.FC = () => {
  return (
    <section
      id="compliance"
      className="relative overflow-hidden bg-[#0E0D24] py-20 sm:py-28 text-white"
    >
      {/* Subtle Ambient Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 opacity-[0.06]"
      >
        <AltsanHummingbirdLogo variant="light" size={340} />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Metrics Strip */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          className="grid gap-8 border-b border-white/10 pb-14 sm:grid-cols-2 lg:grid-cols-4"
        >
          {METRICS.map((m) => (
            <div key={m.label} className="border-l-2 border-[#FF6B57] pl-5">
              <div className="font-mono text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {m.value}
              </div>
              <div className="mt-1.5 text-sm text-[#FAF7F2]/75">{m.label}</div>
            </div>
          ))}
        </motion.div>

        {/* Sector Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          className="mt-16 flex flex-wrap items-end justify-between gap-6"
        >
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#FF6B57]/35 bg-[#FF6B57]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
              Built For Three Core Sectors
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Specialized teams, never generic labor.
            </h2>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#FAF7F2]/90">
            <ShieldAlert className="h-4 w-4 text-[#FF6B57]" />
            <span>Dedicated Housekeeping &amp; Sanitation — No PSARA Guard Overlap</span>
          </div>
        </motion.div>

        {/* Sector Cards */}
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {SECTORS.map((sec, idx) => (
            <motion.div
              key={sec.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20, delay: idx * 0.08 }}
              whileHover={{ y: -4 }}
              className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/5 p-7 backdrop-blur-sm transition-colors hover:border-[#FF6B57]/40 hover:bg-white/8"
            >
              <div>
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF6B57]/15">
                  {sec.icon}
                </div>
                <h3 className="mt-5 font-display text-xl font-bold text-white">
                  {sec.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#FAF7F2]/75">
                  {sec.desc}
                </p>
              </div>

              <div className="mt-6 space-y-2 border-t border-white/10 pt-4">
                {sec.bullets.map((b) => (
                  <div key={b} className="flex items-center gap-2 text-xs font-medium text-[#FAF7F2]/85">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#FF6B57]" />
                    <span>{b}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Active Pune & PCMC Micro-Markets */}
        <div className="mt-14 flex flex-wrap items-center justify-center gap-2.5">
          <span className="mr-2 font-mono text-xs uppercase tracking-wider text-[#FAF7F2]/60">
            Active Hubs:
          </span>
          {LOCALITIES.map((loc) => (
            <span
              key={loc}
              className="rounded-full border border-white/12 bg-white/5 px-3.5 py-1 text-xs font-semibold text-[#FAF7F2]/90"
            >
              {loc}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};

