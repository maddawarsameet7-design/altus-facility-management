import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { Building2, HeartPulse, Briefcase, ArrowUpRight, ShieldAlert } from 'lucide-react';

const SECTORS = [
  {
    icon: <Building2 className="h-5 w-5 text-[#1668E3]" />,
    tag: 'Residential',
    title: 'Housing Societies (RWAs)',
    desc: 'Wing lobbies, basements, clubhouses, and common decks with GPS-checked attendance and monthly committee reports.',
    href: '/for-societies',
    image: '/assets/sectors/rwa-lobby.jpg',
    imageAlt: 'Illustrative image of a residential society lobby',
  },
  {
    icon: <HeartPulse className="h-5 w-5 text-[#FF6B57]" />,
    tag: 'Healthcare',
    title: 'Hospitals & Clinics',
    desc: 'OPD areas, waiting lounges, corridors, and washrooms cleaned on scheduled shift checklists with photo logs.',
    href: '/housekeeping',
    image: '/assets/sectors/hospital-wing.jpg',
    imageAlt: 'Illustrative image of a hospital reception corridor',
  },
  {
    icon: <Briefcase className="h-5 w-5 text-emerald-700" />,
    tag: 'Commercial',
    title: 'Corporate Offices',
    desc: 'Workstations, meeting rooms, pantries, and reception floors managed across India.',
    href: '/how-it-works',
    image: '/assets/sectors/corporate-atrium.jpg',
    imageAlt: 'Illustrative image of an office atrium',
  },
];

export const ImpactAndSectors: React.FC = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const smoothScroll = useSpring(scrollYProgress, { stiffness: 90, damping: 20 });
  const centerCardY = useTransform(smoothScroll, [0, 1], [36, -24]);

  return (
    <section
      id="sectors"
      ref={sectionRef}
      className="bg-[#FAF3E0] py-24 sm:py-32 text-[#1A1512]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          className="border-b border-[#1A1512]/12 pb-12"
        >
          <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#1A1512]/60">
            Managed Housekeeping Across India
          </p>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
            <h2 className="font-serif-editorial max-w-3xl text-4xl font-normal tracking-[-0.02em] sm:text-6xl sm:leading-[1.06]">
              Housekeeping teams for societies, hospitals, and offices.
            </h2>

            <span className="inline-flex items-center gap-2 rounded-full border border-[#1A1512]/15 bg-white/80 px-4 py-2 text-xs font-semibold text-[#1A1512]">
              <ShieldAlert className="h-4 w-4 text-[#FF6B57]" />
              Housekeeping and facility upkeep only; no security guards or PSARA-licensed services
            </span>
          </div>
        </motion.div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {SECTORS.map((sec, idx) => (
            <motion.a
              key={sec.title}
              href={sec.href}
              style={idx === 1 ? { y: centerCardY } : undefined}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20, delay: idx * 0.08 }}
              whileHover={{ y: -8 }}
              className="group flex flex-col justify-between overflow-hidden rounded-[2rem] border border-[#1A1512]/10 bg-white/90 shadow-sm transition-shadow hover:shadow-xl"
            >
              <div>
                <div className="relative h-52 w-full overflow-hidden bg-[#EFEAE0]">
                  <img
                    src={sec.image}
                    alt={sec.imageAlt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <span className="absolute top-4 left-4 rounded-full bg-[#FAF3E0]/90 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#1A1512] backdrop-blur-sm">
                    {sec.tag}
                  </span>
                  <span className="absolute bottom-3 right-3 rounded-full bg-[#1A1512]/75 px-2.5 py-0.5 font-mono text-[10px] text-[#FAF3E0]">
                    Illustrative image
                  </span>
                </div>

                <div className="p-7 pb-0">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF3E0]">
                    {sec.icon}
                  </div>
                  <h3 className="font-serif-editorial mt-4 text-2xl font-medium text-[#1A1512] sm:text-3xl">
                    {sec.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#1A1512]/70">
                    {sec.desc}
                  </p>
                </div>
              </div>

              <div className="p-7 pt-6 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1668E3]">
                <span>Explore Scope</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </motion.a>
          ))}
        </div>
      </div>
    </section>
  );
};
