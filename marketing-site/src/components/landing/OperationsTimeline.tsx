import React, { useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
  useMotionValueEvent,
} from 'framer-motion';
import {
  ClipboardCheck,
  UserCheck,
  MapPin,
  Camera,
  Zap,
  FileSpreadsheet,
  CheckCircle2,
} from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

interface Stage {
  number: string;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ReactNode;
  screenHeader: string;
  screenBadge: string;
  screenMetrics: Array<{ label: string; value: string }>;
  screenItems: string[];
}

const STAGES: Stage[] = [
  {
    number: '01',
    title: 'Site Audit & Scope',
    subtitle: 'Zone mapping & shift blueprint',
    description:
      'Our Pune field lead walks every wing, basement, lobby, and sanitation block to lock exact headcount, shift timings, and clear housekeeping-only boundaries.',
    icon: <ClipboardCheck className="h-5 w-5" />,
    screenHeader: 'Site Blueprint • Baner RWA',
    screenBadge: 'Scope Locked',
    screenMetrics: [
      { label: 'Zones Mapped', value: '14 Areas' },
      { label: 'Daily Shifts', value: '06:30 – 22:30' },
    ],
    screenItems: [
      'Wing A–D Lift Lobbies & Stairwells',
      'Clubhouse, Gym & Podium Deck',
      'Dedicated Housekeeping (Zero PSARA Overlap)',
    ],
  },
  {
    number: '02',
    title: 'Verified Deployment',
    subtitle: 'Aadhaar, Police KYC & uniform kit',
    description:
      'Every assigned staff member completes government ID verification, police clearance documentation, and zone-specific hygiene protocol training before day one.',
    icon: <UserCheck className="h-5 w-5" />,
    screenHeader: 'Onboarding Roster',
    screenBadge: '100% KYC Cleared',
    screenMetrics: [
      { label: 'Aadhaar + Police', value: 'Verified' },
      { label: 'Uniform & ID', value: 'Issued' },
    ],
    screenItems: [
      'Digital KYC Vault accessible to Committee',
      'Biometric & Mobile App Profile Linked',
      'Emergency Contact & Medical Check Logged',
    ],
  },
  {
    number: '03',
    title: 'Geo-Fenced Check-In',
    subtitle: 'Hardware-locked gate attendance',
    description:
      'Clock-in buttons stay disabled until the worker physically crosses your property boundary. Every shift starts with a live timestamped selfie inside the perimeter.',
    icon: <MapPin className="h-5 w-5" />,
    screenHeader: 'Geofence Gate Control',
    screenBadge: 'Inside 25m Radius',
    screenMetrics: [
      { label: 'GPS Accuracy', value: '± 4.2m' },
      { label: 'Check-In Time', value: '06:28:14 AM' },
    ],
    screenItems: [
      'Off-site proxy punch-ins blocked automatically',
      'Late arrival alerts ping Zone Supervisor at T+5m',
      'Real-time headcount visible on Web App',
    ],
  },
  {
    number: '04',
    title: 'Photo-Verified Hygiene Audits',
    subtitle: 'Before & after zone proof',
    description:
      'Staff capture timestamped photos after completing lobbies, washrooms, and waste bays. Supervisors score cleanliness weekly with resident ticket closure SLAs.',
    icon: <Camera className="h-5 w-5" />,
    screenHeader: 'Daily Photo Audit Feed',
    screenBadge: '18 / 18 Tasks Done',
    screenMetrics: [
      { label: 'Lobby Score', value: '9.8 / 10' },
      { label: 'Last Upload', value: '09:14 AM' },
    ],
    screenItems: [
      'Wing A Lobby Floor Sanitized • Photo Verified',
      'Basement Parking Swept • Photo Verified',
      'ICU / Washroom Disinfection Log Signed',
    ],
  },
  {
    number: '05',
    title: 'Instant <15m Reliever Backup',
    subtitle: 'Local hub standby pool',
    description:
      'If a staff member calls in sick or misses check-in, our nearest Baner, Wakad, or Kharadi hub dispatches a KYC-verified reliever in under 15 minutes.',
    icon: <Zap className="h-5 w-5" />,
    screenHeader: 'Reliever Dispatch Engine',
    screenBadge: 'Dispatched 11m 40s',
    screenMetrics: [
      { label: 'Origin Hub', value: 'Baner Hub' },
      { label: 'ETA On-Site', value: '11m 40s' },
    ],
    screenItems: [
      'Absence flagged automatically at 06:35 AM',
      'Nearest standby reliever auto-assigned',
      'Zero billing gap or unstaffed wing',
    ],
  },
  {
    number: '06',
    title: 'Monthly PF/ESIC Audit Pack',
    subtitle: 'Zero-dispute statutory billing',
    description:
      'Receive one clean invoice reconciled strictly against verified GPS attendance logs, bundled with EPFO ECR challans, ESIC receipts, and GST filings.',
    icon: <FileSpreadsheet className="h-5 w-5" />,
    screenHeader: 'Monthly Compliance Pack',
    screenBadge: 'Audit Ready',
    screenMetrics: [
      { label: 'Phantom Shifts', value: '0 Billed' },
      { label: 'EPFO / ESIC', value: 'Attached' },
    ],
    screenItems: [
      'Attendance-linked GST Tax Invoice',
      'EPFO & ESIC Payment Challan PDFs',
      'Monthly SLA & Ticket Resolution Summary',
    ],
  },
];

export const OperationsTimeline: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeStage, setActiveStage] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 30%', 'end 75%'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 22,
    restDelta: 0.001,
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const idx = Math.min(
      STAGES.length - 1,
      Math.max(0, Math.floor(latest * STAGES.length))
    );
    setActiveStage(idx);
  });

  const current = STAGES[activeStage];

  return (
    <section id="timeline" ref={containerRef} className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          className="mb-14 max-w-2xl"
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-[#FFF0ED] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
            6-Stage Operations
          </span>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-[#1E1B4B] sm:text-4xl">
            From site walk to audit-ready compliance, every single day.
          </h2>
          <p className="mt-3 text-base text-[#4E4B70]">
            Scroll through how Altsan replaces manual muster rolls with verifiable,
            clockwork execution across Pune &amp; PCMC.
          </p>
        </motion.div>

        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left: Vertical Progress Line + Gliding Coral Hummingbird */}
          <div className="relative lg:col-span-6">
            {/* Track Background Line */}
            <div
              aria-hidden="true"
              className="absolute top-4 bottom-4 left-5 w-0.5 bg-[#1E1B4B]/12"
            />

            {/* Glowing Warm-Coral Progress Line */}
            <motion.div
              aria-hidden="true"
              style={{ scaleY: smoothProgress, originY: 0 }}
              className="absolute top-4 bottom-4 left-5 w-0.5 bg-gradient-to-b from-[#FF6B57] to-[#E85642] shadow-[0_0_12px_rgba(255,107,87,0.65)]"
            />

            {/* Miniature Coral Hummingbird Gliding Along the Tip */}
            <motion.div
              aria-hidden="true"
              style={{
                top: '16px',
                y: useSpring(
                  scrollYProgress,
                  { stiffness: 100, damping: 22 }
                ),
              }}
              className="pointer-events-none absolute left-5 z-20 hidden"
            />
            <div className="pointer-events-none absolute top-4 bottom-4 left-5 z-20 w-0">
              <motion.div
                style={{
                  top: `${Math.min(96, Math.max(2, (activeStage / (STAGES.length - 1)) * 92))}%`,
                }}
                animate={{
                  top: `${(activeStage / (STAGES.length - 1)) * 90 + 2}%`,
                }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                className="absolute -left-4 -translate-y-1/2 rounded-full bg-[#FAF7F2] p-1 shadow-indigo-sm ring-2 ring-[#FF6B57]/30"
              >
                <AltsanHummingbirdLogo variant="coral" isFlying size={22} />
              </motion.div>
            </div>

            <div className="space-y-6">
              {STAGES.map((stage, index) => {
                const isActive = index === activeStage;
                return (
                  <motion.button
                    key={stage.number}
                    type="button"
                    onClick={() => setActiveStage(index)}
                    initial={{ opacity: 0, x: -12 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ type: 'spring', stiffness: 100, damping: 20 }}
                    className={`group relative flex w-full items-start gap-5 rounded-2xl border p-5 pl-14 text-left transition-all ${
                      isActive
                        ? 'border-[#FF6B57]/35 bg-white shadow-indigo-md'
                        : 'border-[#1E1B4B]/8 bg-white/50 hover:border-[#1E1B4B]/20 hover:bg-white/80'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        isActive
                          ? 'bg-[#FF6B57] text-white'
                          : 'bg-[#1E1B4B]/6 text-[#1E1B4B]'
                      }`}
                    >
                      {stage.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#FF6B57]">
                          STAGE {stage.number}
                        </span>
                        <span className="text-xs text-[#4E4B70]">• {stage.subtitle}</span>
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold text-[#1E1B4B]">
                        {stage.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#4E4B70]">
                        {stage.description}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Right: Sticky Device Frame Transitioning per Stage */}
          <div className="lg:col-span-6">
            <div className="sticky top-24">
              <div className="rounded-[2rem] border border-[#1E1B4B]/12 bg-[#13112E] p-4 sm:p-6 shadow-indigo-lg">
                {/* Device Top Chrome */}
                <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FF6B57]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  </div>
                  <span className="font-mono text-[11px] text-[#FAF7F2]/65">
                    app.altsan.com • Stage {current.number}
                  </span>
                </div>

                {/* Animated Screen Body */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={current.number}
                    initial={{ opacity: 0, y: 14, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -14, scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 160, damping: 22 }}
                    className="rounded-2xl bg-[#FAF7F2] p-5 sm:p-6 text-[#1E1B4B]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display text-lg font-bold text-[#1E1B4B]">
                        {current.screenHeader}
                      </h4>
                      <span className="rounded-full bg-[#FFF0ED] px-3 py-1 font-mono text-xs font-bold text-[#FF6B57]">
                        {current.screenBadge}
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      {current.screenMetrics.map((metric) => (
                        <div
                          key={metric.label}
                          className="rounded-xl border border-[#1E1B4B]/10 bg-white p-3.5"
                        >
                          <div className="text-[11px] font-medium uppercase tracking-wide text-[#4E4B70]">
                            {metric.label}
                          </div>
                          <div className="mt-1 font-mono text-base font-bold text-[#1E1B4B]">
                            {metric.value}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 space-y-2.5">
                      {current.screenItems.map((item) => (
                        <div
                          key={item}
                          className="flex items-center gap-2.5 rounded-xl border border-[#1E1B4B]/8 bg-white px-3.5 py-2.5 text-sm font-medium text-[#1E1B4B]"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF6B57]" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

