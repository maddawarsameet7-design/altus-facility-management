import React, { useState, useRef } from 'react';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  MapPin,
  ShieldCheck,
  FileCheck2,
  Camera,
  CheckCircle2,
  Clock,
  ArrowRight,
  Users,
} from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

type SectorKey = 'rwa' | 'hospital' | 'corporate';

interface SectorData {
  id: SectorKey;
  label: string;
  zoneTitle: string;
  location: string;
  shiftTime: string;
  attendance: string;
  staff: Array<{
    name: string;
    role: string;
    zone: string;
    status: string;
    checkedIn: string;
  }>;
  auditTag: string;
}

const SECTORS: Record<SectorKey, SectorData> = {
  rwa: {
    id: 'rwa',
    label: 'Housing Society RWA',
    zoneTitle: 'Baner Society — Wing A Lobby',
    location: 'Baner-Pashan Link Rd • Geofence 25m',
    shiftTime: '06:30 AM – 02:30 PM',
    attendance: '12 / 12 On-Site',
    auditTag: '14 Photo Audits Verified',
    staff: [
      { name: 'Ramesh K.', role: 'Lead Housekeeping', zone: 'Wing A & Lift Lobbies', status: 'Verified', checkedIn: '06:28 AM' },
      { name: 'Sunita M.', role: 'Sanitation Specialist', zone: 'Clubhouse & Podium', status: 'Verified', checkedIn: '06:29 AM' },
      { name: 'Prakash D.', role: 'Reliever Pool', zone: 'Basement & Waste Bay', status: 'Active', checkedIn: '06:31 AM' },
    ],
  },
  hospital: {
    id: 'hospital',
    label: 'Hospital',
    zoneTitle: 'ICU Sanitation Wing',
    location: 'Aundh Medical Zone • Geofence 15m',
    shiftTime: '07:00 AM – 03:00 PM',
    attendance: '18 / 18 On-Site',
    auditTag: 'Bio-Clean Protocol Signed',
    staff: [
      { name: 'Kavita S.', role: 'Sterile Zone Lead', zone: 'ICU Corridor & Scrub', status: 'Verified', checkedIn: '06:55 AM' },
      { name: 'Vikram P.', role: 'OPD Floor Crew', zone: 'Diagnostic Wing B', status: 'Verified', checkedIn: '06:58 AM' },
      { name: 'Meena R.', role: 'Ward Hygiene', zone: 'Pediatric Ward 2F', status: 'Active', checkedIn: '06:59 AM' },
    ],
  },
  corporate: {
    id: 'corporate',
    label: 'Corporate Office',
    zoneTitle: 'Hinjawadi Phase II — Tower B',
    location: 'Rajiv Gandhi Infotech Park • Geofence 30m',
    shiftTime: '08:00 AM – 05:00 PM',
    attendance: '24 / 24 On-Site',
    auditTag: 'Pantry & Washroom SLA 100%',
    staff: [
      { name: 'Ajay N.', role: 'Floor Supervisor', zone: 'Floors 4–7 Workstations', status: 'Verified', checkedIn: '07:54 AM' },
      { name: 'Pooja G.', role: 'Pantry & Executive', zone: 'Boardrooms & Cafeteria', status: 'Verified', checkedIn: '07:57 AM' },
      { name: 'Sandeep T.', role: 'Deep Cleaning Crew', zone: 'Atrium & Reception', status: 'Active', checkedIn: '07:59 AM' },
    ],
  },
};

export const HeroSection: React.FC = () => {
  const [activeSector, setActiveSector] = useState<SectorKey>('rwa');
  const [ctaHovered, setCtaHovered] = useState(false);
  const heroRightRef = useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const smoothX = useSpring(mouseX, { stiffness: 100, damping: 20 });
  const smoothY = useSpring(mouseY, { stiffness: 100, damping: 20 });

  const tiltRotateX = useTransform(smoothY, [-0.5, 0.5], [5, -5]);
  const tiltRotateY = useTransform(smoothX, [-0.5, 0.5], [-6, 6]);
  const birdX = useTransform(smoothX, [-0.5, 0.5], [-18, 18]);
  const birdY = useTransform(smoothY, [-0.5, 0.5], [-14, 14]);
  const birdRotate = useTransform(smoothX, [-0.5, 0.5], [-6, 6]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!heroRightRef.current) return;
    const rect = heroRightRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const sector = SECTORS[activeSector];

  return (
    <section
      id="hero-command"
      className="relative overflow-hidden pt-10 pb-20 sm:pt-14 sm:pb-24 lg:pt-16 lg:pb-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Copy & Conversion */}
          <div className="lg:col-span-6">
            {/* Animated Status Badge Pill */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20 }}
              className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-[#1E1B4B]/10 bg-white/85 px-4 py-1.5 text-xs font-semibold tracking-wide text-[#1E1B4B] shadow-indigo-sm backdrop-blur-sm"
            >
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF6B57] opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#FF6B57]" />
              </span>
              <span>Live Operations Across Pune &amp; PCMC</span>
            </motion.div>

            {/* Kinetic Masked Text-Reveal H1 */}
            <div className="overflow-hidden">
              <motion.h1
                initial={{ y: 36, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.06 }}
                className="font-display text-4xl font-extrabold tracking-tight text-[#1E1B4B] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]"
              >
                Ground staff management{' '}
                <span className="inline-block">that </span>{' '}
                <span className="bg-gradient-to-r from-[#FF6B57] via-[#FF543D] to-[#E85642] bg-clip-text text-transparent">
                  moves with precision.
                </span>
              </motion.h1>
            </div>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.14 }}
              className="mt-5 max-w-xl text-base leading-relaxed text-[#4E4B70] sm:text-lg"
            >
              Built for housing societies, hospitals, and corporate campuses in Pune &amp; PCMC.
              Achieve <strong className="font-semibold text-[#1E1B4B]">99.4% shift fulfillment</strong>,{' '}
              <strong className="font-semibold text-[#1E1B4B]">&lt;15-min reliever dispatch</strong>,
              geo-tagged photo audits, and zero phantom billing.
            </motion.p>

            {/* Primary Magnetic CTA + Secondary Ghost Button */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20, delay: 0.22 }}
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <motion.a
                href="#estimator"
                whileHover={{ scale: 1.025, y: -2 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                onMouseEnter={() => setCtaHovered(true)}
                onMouseLeave={() => setCtaHovered(false)}
                className="group relative inline-flex items-center gap-2.5 overflow-hidden rounded-full bg-[#FF6B57] px-6 py-3.5 text-sm font-semibold text-white shadow-indigo-md transition-colors hover:bg-[#E85642]"
              >
                <AltsanHummingbirdLogo variant="light" isHovered={ctaHovered} size={20} />
                <span>Get a Staffing Estimate</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </motion.a>

              <motion.a
                href="#timeline"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center gap-2 rounded-full border border-[#1E1B4B]/15 bg-white/80 px-6 py-3.5 text-sm font-semibold text-[#1E1B4B] shadow-indigo-sm backdrop-blur-sm transition-colors hover:border-[#1E1B4B]/30 hover:bg-white"
              >
                <FileCheck2 className="h-4 w-4 text-[#FF6B57]" />
                <span>View Sample Audit Pack</span>
              </motion.a>
            </motion.div>

            {/* Quick Proof Strip */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.34, duration: 0.5 }}
              className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#4E4B70]"
            >
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#FF6B57]" />
                Dedicated Housekeeping &amp; Sanitation
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#FF6B57]" />
                Full EPFO / ESIC / GST Compliance
              </span>
            </motion.div>
          </div>

          {/* Right Column: Interactive 3D-Tilted Command Center + Hummingbird Backdrop */}
          <div
            ref={heroRightRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="relative lg:col-span-6"
            style={{ perspective: 1200 }}
          >
            {/* Ambient Geometric Hummingbird Watermark with Mouse Parallax */}
            <motion.div
              aria-hidden="true"
              style={{ x: birdX, y: birdY, rotate: birdRotate }}
              className="pointer-events-none absolute -top-14 -right-10 z-0 opacity-[0.14] sm:-top-16 sm:-right-12"
            >
              <AltsanHummingbirdLogo variant="watermark" isFlying size={380} />
            </motion.div>

            {/* Sliding Animated Pill Switcher */}
            <div className="relative z-20 mb-4 flex justify-center lg:justify-start">
              <div
                role="tablist"
                aria-label="Facility Sector Preview"
                className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#1E1B4B]/10 bg-white/85 p-1.5 backdrop-blur-md shadow-indigo-sm"
              >
                {(Object.keys(SECTORS) as SectorKey[]).map((key) => {
                  const isActive = activeSector === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveSector(key)}
                      className={`relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        isActive ? 'text-white' : 'text-[#4E4B70] hover:text-[#1E1B4B]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="heroSectorPill"
                          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                          className="absolute inset-0 rounded-full bg-[#1E1B4B]"
                        />
                      )}
                      <span className="relative z-10">{SECTORS[key].label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3D Tilted Dashboard Card */}
            <motion.div
              style={{
                rotateX: tiltRotateX,
                rotateY: tiltRotateY,
                transformStyle: 'preserve-3d',
              }}
              className="relative z-10 rounded-3xl border border-[#1E1B4B]/10 bg-white/95 p-5 sm:p-6 shadow-indigo-lg backdrop-blur-md"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={sector.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ type: 'spring', stiffness: 180, damping: 22 }}
                >
                  {/* Dashboard Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E1B4B]/10 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#4E4B70]">
                          Live Command Feed
                        </span>
                      </div>
                      <h2 className="mt-1 font-display text-lg font-bold text-[#1E1B4B] sm:text-xl">
                        {sector.zoneTitle}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#4E4B70]">
                        <MapPin className="h-3.5 w-3.5 text-[#FF6B57]" />
                        {sector.location}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#1E1B4B]/10 bg-[#FAF7F2] px-3 py-2 text-right">
                      <div className="font-mono text-xs font-bold text-[#1E1B4B]">
                        {sector.attendance}
                      </div>
                      <div className="font-mono text-[11px] text-[#4E4B70]">
                        {sector.shiftTime}
                      </div>
                    </div>
                  </div>

                  {/* Active Staff Roster */}
                  <div className="mt-4 space-y-2.5">
                    {sector.staff.map((member) => (
                      <div
                        key={member.name}
                        className="flex items-center justify-between rounded-2xl border border-[#1E1B4B]/8 bg-[#FAF7F2]/70 px-3.5 py-2.5 transition-colors hover:bg-[#FFF0ED]/60"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1E1B4B] text-xs font-bold text-white">
                            {member.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-[#1E1B4B]">
                              {member.name}{' '}
                              <span className="text-xs font-normal text-[#4E4B70]">
                                • {member.role}
                              </span>
                            </div>
                            <div className="text-xs text-[#4E4B70]">{member.zone}</div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            {member.status}
                          </span>
                          <div className="mt-0.5 font-mono text-[11px] text-[#4E4B70]">
                            {member.checkedIn}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Bottom Telemetry Footer */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#1E1B4B] px-4 py-2.5 text-xs text-white">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Camera className="h-3.5 w-3.5 text-[#FF6B57]" />
                      {sector.auditTag}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#FAF7F2]/80">
                      <Users className="h-3.5 w-3.5 text-[#FF6B57]" />
                      Zero Phantom Billing
                    </span>
                  </div>
                </motion.div>
              </AnimatePresence>
            </motion.div>

            {/* Floating Micro-Card 1: Top-Right Reliever Dispatch */}
            <motion.div
              animate={{ y: [-6, 6, -6] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="relative z-20 mt-3 sm:mt-0 sm:absolute sm:-top-5 sm:-right-4 rounded-2xl border border-[#FF6B57]/25 bg-white/95 px-3.5 py-2.5 shadow-indigo-md backdrop-blur-md"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF0ED]">
                  <AltsanHummingbirdLogo variant="coral" isFlying size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E1B4B]">
                    <Clock className="h-3 w-3 text-[#FF6B57]" />
                    <span>Reliever Dispatched:</span>
                    <span className="font-mono text-[#FF6B57]">11m 40s</span>
                  </div>
                  <div className="text-[11px] text-[#4E4B70]">Baner Hub Standby Pool</div>
                </div>
              </div>
            </motion.div>

            {/* Floating Micro-Card 2: Bottom-Left Trust Badge */}
            <motion.div
              animate={{ y: [5, -5, 5] }}
              transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
              className="relative z-20 mt-2.5 sm:mt-0 sm:absolute sm:-bottom-5 sm:-left-5 rounded-2xl border border-[#1E1B4B]/10 bg-white/95 px-3.5 py-2.5 shadow-indigo-md backdrop-blur-md"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#1E1B4B]">
                    100% Aadhaar &amp; Police Verified
                  </div>
                  <div className="text-[11px] text-[#4E4B70]">Geo-Fenced Check-in Active</div>
                </div>
              </div>
            </motion.div>

            {/* Floating Micro-Card 3: Bottom-Right Compliance */}
            <motion.div
              animate={{ y: [-4, 6, -4] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
              className="relative z-20 mt-2.5 sm:mt-0 sm:absolute sm:-bottom-5 sm:right-3 rounded-2xl border border-[#1E1B4B]/10 bg-[#13112E] px-3.5 py-2.5 text-white shadow-indigo-md"
            >
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-[#FF6B57]" />
                <span className="text-xs font-semibold">EPFO / ESIC Challan Pack Ready</span>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};

