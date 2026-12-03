import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  MapPin,
  Camera,
  ShieldAlert,
  Zap,
  FileCheck2,
  CheckCircle2,
} from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
}

const SpotlightCard: React.FC<SpotlightCardProps> = ({ children, className = '' }) => {
  const [coords, setCoords] = useState({ x: 0, y: 0, active: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setCoords((prev) => ({ ...prev, active: false }))}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ type: 'spring', stiffness: 100, damping: 20 }}
      className={`group relative overflow-hidden rounded-3xl border border-[#1E1B4B]/10 bg-white p-6 sm:p-7 shadow-indigo-sm transition-shadow hover:shadow-indigo-md ${className}`}
    >
      {/* Cursor-Tracking Radial Spotlight Border/Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: coords.active ? 1 : 0,
          background: `radial-gradient(380px circle at ${coords.x}px ${coords.y}px, rgba(255, 107, 87, 0.14), transparent 65%)`,
        }}
      />
      <div className="relative z-10 flex h-full flex-col justify-between">
        {children}
      </div>
    </motion.div>
  );
};

export const BentoDifferentiators: React.FC = () => {
  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          className="mb-12 max-w-2xl"
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-[#FFF0ED] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
            Core Differentiators
          </span>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-[#1E1B4B] sm:text-4xl">
            Engineered to eliminate agency guesswork.
          </h2>
          <p className="mt-3 text-base text-[#4E4B70]">
            Every operational gap committees complain about—ghost shifts, skipped zones,
            and compliance blind spots—is solved directly in our field workflow.
          </p>
        </motion.div>

        {/* Asymmetrical Bento Grid 2.0 */}
        <div className="grid gap-5 md:grid-cols-6">
          {/* Card 1: Animated Geo-fence Radius Pulse (Wide) */}
          <SpotlightCard className="md:col-span-4">
            <div className="grid items-center gap-6 sm:grid-cols-2">
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF0ED] text-[#FF6B57]">
                  <MapPin className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-[#1E1B4B]">
                  Hardware Geo-Fenced Check-In
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4E4B70]">
                  Attendance unlocks only when staff are physically inside your society
                  perimeter or hospital wing. No off-site proxy check-ins.
                </p>
              </div>

              {/* Miniature Animated Radar */}
              <div className="relative flex h-44 items-center justify-center rounded-2xl border border-[#1E1B4B]/10 bg-[#FAF7F2]">
                <motion.div
                  animate={{ scale: [0.85, 1.35, 0.85], opacity: [0.5, 0.12, 0.5] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute h-28 w-28 rounded-full border-2 border-[#FF6B57]"
                />
                <div className="absolute h-20 w-20 rounded-full border border-dashed border-[#1E1B4B]/30" />
                <div className="relative flex flex-col items-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1E1B4B] text-white shadow-indigo-sm">
                    <MapPin className="h-4 w-4 text-[#FF6B57]" />
                  </span>
                  <span className="mt-2 rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#1E1B4B] shadow-sm">
                    25m Radius • Verified
                  </span>
                </div>
              </div>
            </div>
          </SpotlightCard>

          {/* Card 2: Scope Callout Badge */}
          <SpotlightCard className="md:col-span-2 bg-[#1E1B4B] text-white">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#FF6B57]">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <span className="mt-4 inline-block rounded-full border border-[#FF6B57]/40 bg-[#FF6B57]/15 px-3 py-1 text-[11px] font-bold text-[#FF6B57]">
                Dedicated Housekeeping &amp; Sanitation — No PSARA Guard Overlap
              </span>
              <h3 className="mt-3 font-display text-xl font-bold text-white">
                100% Focused Facility Hygiene
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#FAF7F2]/75">
                We specialize purely in housekeeping, sanitation, and upkeep—never mixing
                cleaning crews with private security guard roles.
              </p>
            </div>
          </SpotlightCard>

          {/* Card 3: Live Photo-Audit Checklist */}
          <SpotlightCard className="md:col-span-2">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF0ED] text-[#FF6B57]">
                <Camera className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-[#1E1B4B]">
                Live Photo-Audit Checklists
              </h3>
              <p className="mt-1.5 text-sm text-[#4E4B70]">
                Timestamped visual proof stamped per zone.
              </p>

              <div className="mt-4 space-y-2">
                {['Wing A Lobby & Glass', 'Lift Cars & Mirrors', 'Basement Waste Bay'].map(
                  (zone, idx) => (
                    <motion.div
                      key={zone}
                      initial={{ opacity: 0.6, x: -4 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true, amount: 0.3 }}
                      transition={{ delay: idx * 0.15, duration: 0.35 }}
                      className="flex items-center justify-between rounded-xl border border-[#1E1B4B]/8 bg-[#FAF7F2] px-3 py-2 text-xs font-semibold text-[#1E1B4B]"
                    >
                      <span>{zone}</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Stamped
                      </span>
                    </motion.div>
                  )
                )}
              </div>
            </div>
          </SpotlightCard>

          {/* Card 4: <15-Min Reliever Hub */}
          <SpotlightCard className="md:col-span-2">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF0ED] text-[#FF6B57]">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-[#1E1B4B]">
                &lt;15m Hub Reliever Pool
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4E4B70]">
                Standby KYC-verified teams stationed in Baner, Wakad, and Kharadi cover
                unexpected absences before residents notice.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#FF6B57]/20 bg-[#FFF0ED]/70 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <AltsanHummingbirdLogo variant="coral" isFlying size={18} />
                <span className="font-mono text-xs font-bold text-[#1E1B4B]">
                  AVG DISPATCH
                </span>
              </div>
              <span className="font-mono text-sm font-extrabold text-[#FF6B57]">
                11m 40s
              </span>
            </div>
          </SpotlightCard>

          {/* Card 5: Zero Phantom Billing & EPFO/ESIC */}
          <SpotlightCard className="md:col-span-2">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF0ED] text-[#FF6B57]">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-[#1E1B4B]">
                Zero Phantom Billing
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4E4B70]">
                Invoices reconcile automatically with GPS check-in logs—paired with monthly
                EPFO, ESIC, and GST compliance packs.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#1E1B4B]/10 bg-[#FAF7F2] px-3.5 py-2.5 font-mono text-xs font-semibold text-[#1E1B4B]">
              <span>EPFO + ESIC + GST</span>
              <span className="text-emerald-700">100% Match</span>
            </div>
          </SpotlightCard>
        </div>
      </div>
    </section>
  );
};

