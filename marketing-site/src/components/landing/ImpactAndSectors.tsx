import React from 'react';
import { motion } from 'framer-motion';
import { Building2, HeartPulse, Briefcase, ArrowUpRight, ShieldAlert } from 'lucide-react';

const SECTORS = [
  {
    icon: <Building2 className="h-5 w-5 text-[#1668E3]" />,
    tag: 'Residential',
    title: 'Housing Societies (RWAs)',
    desc: 'Wing lobbies, basements, clubhouses, and podium decks maintained with resident ticket SLAs and transparent committee billing.',
    href: '/for-societies',
  },
  {
    icon: <HeartPulse className="h-5 w-5 text-[#FF6B57]" />,
    tag: 'Healthcare',
    title: 'Hospitals & Clinics',
    desc: 'Sterile-zone sanitation for ICUs, OPDs, diagnostic wings, and patient wards with round-the-clock rotational rosters.',
    href: '/housekeeping',
  },
  {
    icon: <Briefcase className="h-5 w-5 text-emerald-700" />,
    tag: 'Commercial',
    title: 'Corporate Campuses',
    desc: 'Workstations, boardrooms, cafeterias, and reception floors across Hinjawadi, Baner, and Kharadi.',
    href: '/how-it-works',
  },
];

const HUBS = [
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
      id="sectors"
      className="bg-[#FAF3E0] py-24 sm:py-32 text-[#1A1512]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        {/* Aurelia-style Uppercase Editorial Statement */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          className="border-b border-[#1A1512]/12 pb-12"
        >
          <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#1A1512]/60">
            Not just staffing. A verified standard.
          </p>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
            <h2 className="font-serif-editorial max-w-3xl text-4xl font-normal tracking-[-0.02em] sm:text-6xl sm:leading-[1.06]">
              Tailored crews for Pune’s most demanding properties.
            </h2>

            <span className="inline-flex items-center gap-2 rounded-full border border-[#1A1512]/15 bg-white/80 px-4 py-2 text-xs font-semibold text-[#1A1512]">
              <ShieldAlert className="h-4 w-4 text-[#FF6B57]" />
              Dedicated Housekeeping &amp; Sanitation — No PSARA Guard Overlap
            </span>
          </div>
        </motion.div>

        {/* Asymmetrical 3-Card Sector Collage */}
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {SECTORS.map((sec, idx) => (
            <motion.a
              key={sec.title}
              href={sec.href}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20, delay: idx * 0.08 }}
              whileHover={{ y: -6 }}
              className={`group flex flex-col justify-between rounded-[2rem] border border-[#1A1512]/10 bg-white/85 p-8 shadow-sm transition-shadow hover:shadow-xl ${
                idx === 1 ? 'md:translate-y-6' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FAF3E0]">
                    {sec.icon}
                  </div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1A1512]/50">
                    {sec.tag}
                  </span>
                </div>

                <h3 className="font-serif-editorial mt-7 text-2xl font-medium text-[#1A1512] sm:text-3xl">
                  {sec.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#1A1512]/70">
                  {sec.desc}
                </p>
              </div>

              <div className="mt-8 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1668E3]">
                <span>Explore Scope</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </motion.a>
          ))}
        </div>

        {/* Active Micro-Markets */}
        <div className="mt-20 flex flex-wrap items-center justify-center gap-2.5">
          <span className="mr-2 font-mono text-xs uppercase tracking-widest text-[#1A1512]/55">
            Active Pune &amp; PCMC Hubs:
          </span>
          {HUBS.map((hub) => (
            <span
              key={hub}
              className="rounded-full border border-[#1A1512]/12 bg-white/70 px-3.5 py-1 text-xs font-semibold text-[#1A1512]/80"
            >
              {hub}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};
