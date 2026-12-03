import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, animate } from 'framer-motion';
import { AltsanHummingbirdLogo, HummingbirdDivider } from '../AltsanHummingbirdLogo';

const LOCALITIES = [
  'Baner',
  'Balewadi',
  'Wakad',
  'Hinjawadi',
  'Aundh',
  'Kharadi',
  'PCMC',
  'Pimple Saudagar',
  'Viman Nagar',
];

const COMPLIANCE_ITEMS = [
  'EPFO Compliant',
  'ESIC Verified',
  'GST Ready',
  'Geo-Fenced Attendance',
  'Zero Phantom Billing',
  'Photo-Verified Checklists',
  'No PSARA Overlap',
];

interface AnimatedCounterProps {
  target: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
}

const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  target,
  decimals = 0,
  prefix = '',
  suffix = '',
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.4 });
  const [display, setDisplay] = useState(
    `${prefix}${(0).toFixed(decimals)}${suffix}`
  );

  useEffect(() => {
    if (!isInView) return;
    const controls = animate(0, target, {
      duration: 1.4,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        setDisplay(`${prefix}${latest.toFixed(decimals)}${suffix}`);
      },
    });
    return () => controls.stop();
  }, [isInView, target, decimals, prefix, suffix]);

  return (
    <span ref={ref} className="font-mono tabular-nums">
      {display}
    </span>
  );
};

export const MarqueeAndMetrics: React.FC = () => {
  return (
    <>
      {/* 3. Infinite Dual-Row Locality & Compliance Marquee */}
      <section
        id="compliance"
        aria-label="Active Pune and PCMC Localities and Compliance Standards"
        className="marquee-group relative overflow-hidden border-y border-[#1E1B4B]/10 bg-white/55 py-7 backdrop-blur-sm"
      >
        <div className="space-y-4">
          {/* Row 1: Localities */}
          <div className="overflow-hidden">
            <div className="marquee-track-left items-center">
              {[...LOCALITIES, ...LOCALITIES].map((place, idx) => (
                <div key={`loc-${idx}`} className="flex items-center">
                  <span className="whitespace-nowrap px-5 font-display text-sm font-bold tracking-wide text-[#1E1B4B] sm:text-base">
                    {place}
                  </span>
                  <HummingbirdDivider />
                </div>
              ))}
            </div>
          </div>

          {/* Row 2: Compliance */}
          <div className="overflow-hidden">
            <div className="marquee-track-right items-center">
              {[...COMPLIANCE_ITEMS, ...COMPLIANCE_ITEMS].map((item, idx) => (
                <div key={`comp-${idx}`} className="flex items-center">
                  <span className="whitespace-nowrap rounded-full border border-[#1E1B4B]/10 bg-[#FAF7F2] px-4 py-1 font-mono text-xs font-semibold text-[#4E4B70]">
                    {item}
                  </span>
                  <HummingbirdDivider className="mx-3" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Animated Impact Metrics Ribbon */}
      <section className="py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20 }}
            className="relative overflow-hidden rounded-[2rem] bg-[#1E1B4B] px-6 py-10 text-white shadow-indigo-lg sm:px-12 sm:py-14"
          >
            {/* Subtle Embossed Hummingbird Watermark in Corner */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -bottom-10 opacity-[0.07]"
            >
              <AltsanHummingbirdLogo variant="light" size={260} />
            </div>

            <div className="relative z-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border-l-2 border-[#FF6B57] pl-5">
                <div className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  <AnimatedCounter target={99.4} decimals={1} suffix="%" />
                </div>
                <div className="mt-1.5 text-sm font-medium text-[#FAF7F2]/80">
                  Shift Fulfillment Rate
                </div>
              </div>

              <div className="border-l-2 border-[#FF6B57] pl-5">
                <div className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  <AnimatedCounter target={15} prefix="< " suffix=" min" />
                </div>
                <div className="mt-1.5 text-sm font-medium text-[#FAF7F2]/80">
                  Emergency Reliever Dispatch
                </div>
              </div>

              <div className="border-l-2 border-[#FF6B57] pl-5">
                <div className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  <AnimatedCounter target={100} suffix="%" />
                </div>
                <div className="mt-1.5 text-sm font-medium text-[#FAF7F2]/80">
                  Police &amp; Aadhaar Verified Staff
                </div>
              </div>

              <div className="border-l-2 border-[#FF6B57] pl-5">
                <div className="text-3xl font-extrabold tracking-tight text-[#FF6B57] sm:text-4xl">
                  <AnimatedCounter target={0} suffix="%" />
                </div>
                <div className="mt-1.5 text-sm font-medium text-[#FAF7F2]/80">
                  Phantom Billing Tolerance
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </>
  );
};

