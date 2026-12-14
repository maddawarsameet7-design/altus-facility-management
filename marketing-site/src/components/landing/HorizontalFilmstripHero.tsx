import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { MapPin, ArrowUpRight } from 'lucide-react';

const FILMSTRIP_CARDS = [
  {
    hub: 'Residential Societies',
    title: 'Apartment Complexes & RWAs',
    stat: 'GPS-Checked Shifts',
    image: '/assets/sectors/rwa-lobby.jpg',
    alt: 'Illustrative image of a residential society lobby',
    href: '/for-societies',
  },
  {
    hub: 'Hospitals & Clinics',
    title: 'OPD, Waiting & Common Wings',
    stat: 'Photo Checklists',
    image: '/assets/sectors/hospital-wing.jpg',
    alt: 'Illustrative image of a hospital reception corridor',
    href: '/housekeeping',
  },
  {
    hub: 'Corporate Offices',
    title: 'Office Floors & Campuses',
    stat: 'Reliever Workflows',
    image: '/assets/sectors/corporate-atrium.jpg',
    alt: 'Illustrative image of an office atrium',
    href: '/how-it-works',
  },
  {
    hub: 'Monthly Oversight',
    title: 'Committee & Facility Reporting',
    stat: 'Monthly Reports',
    image: '/assets/sectors/rwa-lobby.jpg',
    alt: 'Illustrative image of a managed building lobby',
    href: '/contact',
  },
];

export const HorizontalFilmstripHero: React.FC<{ nationalStatement?: string }> = ({
  nationalStatement = '',
}) => {
  const runwayRef = useRef<HTMLDivElement>(null);
  const headingText = nationalStatement?.trim()
    ? `Housekeeping for societies, hospitals, and offices — ${nationalStatement.trim()}`
    : 'Housekeeping for societies, hospitals and offices';

  const { scrollYProgress } = useScroll({
    target: runwayRef,
    offset: ['start start', 'end end'],
  });

  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 22 });
  const trackX = useTransform(smooth, [0, 1], ['0%', '-48%']);

  return (
    <section
      ref={runwayRef}
      className="relative bg-[#10131C] text-white md:h-[210vh]"
    >
      <div className="md:sticky md:top-0 md:flex md:h-screen md:flex-col md:justify-center md:overflow-hidden py-16 md:py-0">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10 mb-8">
          <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#60A5FA]">
            Where We Work
          </span>
          <div className="overflow-hidden">
            <motion.h2
              initial={{ y: 36, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20 }}
              className="font-serif-editorial mt-3 text-4xl font-normal tracking-[-0.02em] sm:text-5xl"
            >
              {headingText}
            </motion.h2>
          </div>
        </div>

        {/* Desktop Scroll-Driven Horizontal Track; Mobile Touch Scroll */}
        <div className="overflow-x-auto md:overflow-visible px-4 sm:px-6 lg:px-10">
          <motion.div
            style={{ x: trackX }}
            className="flex gap-6 w-max md:w-max"
          >
            {FILMSTRIP_CARDS.map((card) => (
              <motion.a
                key={card.hub}
                href={card.href}
                whileHover={{ y: -6 }}
                transition={{ type: 'spring', stiffness: 220, damping: 20 }}
                className="group relative flex h-[380px] w-[300px] sm:w-[420px] shrink-0 flex-col justify-end overflow-hidden rounded-[2rem] border border-white/12 bg-[#181C28]"
              >
                <img
                  src={card.image}
                  alt={card.alt}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover opacity-65 transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090B12] via-[#090B12]/55 to-transparent" />

                <span className="absolute top-5 right-5 rounded-full border border-white/15 bg-black/50 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-white/80">
                  Illustrative image
                </span>

                <div className="relative z-10 p-6">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#60A5FA]">
                    <MapPin className="h-3.5 w-3.5 text-[#FF6B57]" />
                    <span>{card.hub}</span>
                  </div>
                  <h3 className="font-serif-editorial mt-2 text-2xl font-normal text-white">
                    {card.title}
                  </h3>
                  <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3 text-xs text-white/75">
                    <span className="font-mono">{card.stat}</span>
                    <ArrowUpRight className="h-4 w-4 text-[#FF6B57] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </motion.a>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
};
