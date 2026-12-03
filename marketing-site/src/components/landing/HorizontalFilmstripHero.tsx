import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { MapPin, ArrowUpRight } from 'lucide-react';

const FILMSTRIP_CARDS = [
  {
    hub: 'Baner & Balewadi',
    title: 'High-Rise Residential RWAs',
    stat: '12–24 Staff • 25m Gate Lock',
    image: '/assets/sectors/rwa-lobby.jpg',
    alt: 'Baner and Balewadi residential society lobby maintained by Altsan',
    href: '/for-societies',
  },
  {
    hub: 'Aundh & Shivajinagar',
    title: 'Hospitals & Diagnostic Wings',
    stat: '24x7 Sterile Sanitation',
    image: '/assets/sectors/hospital-wing.jpg',
    alt: 'Sterile hospital wing and reception in Aundh maintained by Altsan',
    href: '/housekeeping',
  },
  {
    hub: 'Hinjawadi & Wakad',
    title: 'IT Parks & Corporate Towers',
    stat: 'SLA-Backed Floor Teams',
    image: '/assets/sectors/corporate-atrium.jpg',
    alt: 'Hinjawadi corporate campus atrium maintained by Altsan',
    href: '/how-it-works',
  },
  {
    hub: 'Kharadi & Viman Nagar',
    title: 'East Pune Standby Hub',
    stat: '< 15m Reliever Dispatch',
    image: '/assets/sectors/rwa-lobby.jpg',
    alt: 'Kharadi and Viman Nagar commercial and residential hub coverage',
    href: '/contact',
  },
];

export const HorizontalFilmstripHero: React.FC = () => {
  const runwayRef = useRef<HTMLDivElement>(null);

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
            Pune &amp; PCMC Operational Filmstrip
          </span>
          <div className="overflow-hidden">
            <motion.h2
              initial={{ y: 36, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20 }}
              className="font-serif-editorial mt-3 text-4xl font-normal tracking-[-0.02em] sm:text-5xl"
            >
              Across every micro-market,{' '}
              <span className="italic text-[#FF6B57]">always on standby.</span>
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
                  className="absolute inset-0 h-full w-full object-cover opacity-75 transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090B12] via-[#090B12]/45 to-transparent" />

                <div className="relative z-10 p-6 sm:p-7">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-mono text-[11px] font-semibold backdrop-blur-md">
                      <MapPin className="h-3 w-3 text-[#FF6B57]" />
                      {card.hub}
                    </span>
                    <ArrowUpRight className="h-5 w-5 text-white/75 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <h3 className="font-serif-editorial mt-3 text-2xl font-normal text-white sm:text-3xl">
                    {card.title}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-[#60A5FA]">{card.stat}</p>
                </div>
              </motion.a>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
};

