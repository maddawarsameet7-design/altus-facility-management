import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, MapPin, Phone, Mail, ArrowUpRight } from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

type PropertyType = 'rwa' | 'hospital' | 'corporate';
type ShiftPattern = '1' | '2' | '3';

interface EstimatorProps {
  appUrl: string;
  email: string;
  phoneFormatted: string;
  psaraDisclaimer: string;
}

const PROPERTY_MULTIPLIERS: Record<PropertyType, { label: string; ratePerStaff: number; supervisors: string }> = {
  rwa: { label: 'Housing Society (RWA)', ratePerStaff: 16500, supervisors: '2x Weekly Site Audits' },
  hospital: { label: 'Hospital / Clinic', ratePerStaff: 19200, supervisors: 'Daily Sterile Zone Audits' },
  corporate: { label: 'Corporate Office', ratePerStaff: 17800, supervisors: '3x Weekly SLA Audits' },
};

const SHIFT_LABELS: Record<ShiftPattern, { label: string; factor: number }> = {
  '1': { label: '1 Shift (Day • 8 hrs)', factor: 1 },
  '2': { label: '2 Shifts (Day + Evening)', factor: 1.04 },
  '3': { label: '3 Shifts (24x7 Coverage)', factor: 1.08 },
};

export const StaffingEstimatorAndFooter: React.FC<EstimatorProps> = ({
  appUrl,
  email,
  phoneFormatted,
  psaraDisclaimer,
}) => {
  const [propertyType, setPropertyType] = useState<PropertyType>('rwa');
  const [headcount, setHeadcount] = useState<number>(12);
  const [shiftPattern, setShiftPattern] = useState<ShiftPattern>('1');

  const config = PROPERTY_MULTIPLIERS[propertyType];
  const shiftInfo = SHIFT_LABELS[shiftPattern];
  const monthlyEstimate = Math.round(headcount * config.ratePerStaff * shiftInfo.factor);
  const formattedINR = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(monthlyEstimate);

  const proposalHref = `/contact?type=${propertyType}&staff=${headcount}&shifts=${shiftPattern}`;

  return (
    <>
      {/* 7. Interactive Quick Staffing Estimator */}
      <section id="estimator" className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20 }}
            className="overflow-hidden rounded-[2rem] border border-[#1E1B4B]/12 bg-white shadow-indigo-lg"
          >
            <div className="grid lg:grid-cols-12">
              {/* Left Controls */}
              <div className="p-6 sm:p-10 lg:col-span-7">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#FFF0ED] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                  Quick Staffing Estimator
                </span>
                <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[#1E1B4B] sm:text-3xl">
                  Estimate your monthly facility coverage in seconds.
                </h2>
                <p className="mt-2 text-sm text-[#4E4B70]">
                  Configure your Pune or PCMC site parameters for an indicative statutory-compliant
                  budget (includes EPFO, ESIC, uniforms, and reliever pool).
                </p>

                {/* Property Type */}
                <div className="mt-7">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#4E4B70]">
                    1. Select Property Type
                  </label>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                    {(Object.keys(PROPERTY_MULTIPLIERS) as PropertyType[]).map((key) => {
                      const active = propertyType === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPropertyType(key)}
                          className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition-all ${
                            active
                              ? 'border-[#FF6B57] bg-[#FFF0ED] text-[#1E1B4B]'
                              : 'border-[#1E1B4B]/12 bg-[#FAF7F2]/60 text-[#4E4B70] hover:border-[#1E1B4B]/25'
                          }`}
                        >
                          {PROPERTY_MULTIPLIERS[key].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Headcount Slider */}
                <div className="mt-7">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="headcount-slider"
                      className="text-xs font-bold uppercase tracking-wider text-[#4E4B70]"
                    >
                      2. Ground Staff Headcount
                    </label>
                    <span className="rounded-lg bg-[#1E1B4B] px-3 py-1 font-mono text-sm font-bold text-white">
                      {headcount >= 50 ? '50+ Staff' : `${headcount} Staff`}
                    </span>
                  </div>
                  <input
                    id="headcount-slider"
                    type="range"
                    min={2}
                    max={50}
                    step={1}
                    value={headcount}
                    onChange={(e) => setHeadcount(Number(e.target.value))}
                    className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#1E1B4B]/12 accent-[#FF6B57]"
                  />
                  <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[#4E4B70]">
                    <span>2 Staff</span>
                    <span>25 Staff</span>
                    <span>50+ Staff</span>
                  </div>
                </div>

                {/* Shift Pattern */}
                <div className="mt-7">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#4E4B70]">
                    3. Shift Pattern
                  </label>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                    {(Object.keys(SHIFT_LABELS) as ShiftPattern[]).map((key) => {
                      const active = shiftPattern === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setShiftPattern(key)}
                          className={`rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-all ${
                            active
                              ? 'border-[#1E1B4B] bg-[#1E1B4B] text-white'
                              : 'border-[#1E1B4B]/12 bg-[#FAF7F2]/60 text-[#4E4B70] hover:border-[#1E1B4B]/25'
                          }`}
                        >
                          {SHIFT_LABELS[key].label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Summary Panel */}
              <div className="flex flex-col justify-between bg-[#1E1B4B] p-6 text-white sm:p-10 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase tracking-wider text-[#FAF7F2]/70">
                      Indicative Monthly Coverage
                    </span>
                    <AltsanHummingbirdLogo variant="coral" isFlying size={26} />
                  </div>

                  <div className="mt-4 font-mono text-4xl font-extrabold tracking-tight text-white">
                    {formattedINR}
                    <span className="text-sm font-normal text-[#FAF7F2]/70"> / mo*</span>
                  </div>

                  <ul className="mt-6 space-y-3 text-sm text-[#FAF7F2]/85">
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF6B57]" />
                      <span>{headcount >= 50 ? '50+' : headcount} Police &amp; Aadhaar KYC Staff</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF6B57]" />
                      <span>{config.supervisors} &amp; Photo Checklists</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF6B57]" />
                      <span>&lt;15-Min Reliever Hub Coverage Included</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF6B57]" />
                      <span>Full EPFO, ESIC &amp; Statutory Compliance</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-8">
                  <a
                    href={proposalHref}
                    className="group flex w-full items-center justify-center gap-2 rounded-full bg-[#FF6B57] px-6 py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-[#E85642]"
                  >
                    <span>Request Tailored Proposal</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </a>
                  <p className="mt-3 text-center text-[11px] text-[#FAF7F2]/60">
                    *Indicative Pune/PCMC estimate excluding GST. Final quote locked after site walk.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Clean Deep-Indigo Footer */}
      <footer className="bg-[#13112E] pt-16 pb-10 text-[#FAF7F2]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 border-b border-white/10 pb-12 md:grid-cols-12">
            {/* Brand Column */}
            <div className="md:col-span-4">
              <div className="flex items-center gap-2.5">
                <AltsanHummingbirdLogo variant="light" size={34} />
                <span className="font-display text-xl font-extrabold tracking-tight text-white">
                  Altsan
                </span>
              </div>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#FAF7F2]/75">
                Managed housekeeping, sanitation, and ground-staff operations for housing
                societies, hospitals, and corporate campuses in Pune &amp; PCMC.
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs text-[#FAF7F2]/80">
                <MapPin className="h-4 w-4 shrink-0 text-[#FF6B57]" />
                <span>Main Road, Baner, Pune, Maharashtra 411045</span>
              </div>
            </div>

            {/* Navigation */}
            <div className="md:col-span-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                Platform
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FAF7F2]/80">
                <li>
                  <a href="/how-it-works" className="hover:text-white transition-colors">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="/for-societies" className="hover:text-white transition-colors">
                    For Housing Societies
                  </a>
                </li>
                <li>
                  <a href="/housekeeping" className="hover:text-white transition-colors">
                    Housekeeping Services
                  </a>
                </li>
                <li>
                  <a href="/faq" className="hover:text-white transition-colors">
                    FAQ
                  </a>
                </li>
                <li>
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#FF6B57] hover:underline"
                  >
                    Launch Web App <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </li>
              </ul>
            </div>

            {/* Pune / PCMC Operational Hubs */}
            <div className="md:col-span-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                Pune &amp; PCMC Hubs
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FAF7F2]/80">
                <li>West Hub: Baner • Balewadi • Aundh</li>
                <li>IT Corridor: Wakad • Hinjawadi</li>
                <li>East Hub: Kharadi • Viman Nagar</li>
                <li className="pt-1 flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-[#FF6B57]" />
                  <span>{phoneFormatted}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-[#FF6B57]" />
                  <a href={`mailto:${email}`} className="hover:text-white">
                    {email}
                  </a>
                </li>
              </ul>
            </div>

            {/* Compliance & Legal */}
            <div className="md:col-span-2">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                Compliance
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FAF7F2]/80">
                <li>
                  <a href="/about" className="hover:text-white transition-colors">
                    About Altsan
                  </a>
                </li>
                <li>
                  <a href="/contact" className="hover:text-white transition-colors">
                    Request Proposal
                  </a>
                </li>
                <li>
                  <a href="/privacy" className="hover:text-white transition-colors">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="/terms" className="hover:text-white transition-colors">
                    Terms of Service
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-4 text-xs text-[#FAF7F2]/60 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} Altsan Facility Services Private Limited. All rights reserved.</p>
            <p className="max-w-xl sm:text-right">{psaraDisclaimer}</p>
          </div>
        </div>
      </footer>
    </>
  );
};

