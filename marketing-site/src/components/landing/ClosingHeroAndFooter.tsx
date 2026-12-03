import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, MapPin, Phone, Mail } from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

interface ClosingProps {
  appUrl: string;
  email: string;
  phoneFormatted: string;
  psaraDisclaimer: string;
}

export const ClosingHeroAndFooter: React.FC<ClosingProps> = ({
  appUrl,
  email,
  phoneFormatted,
  psaraDisclaimer,
}) => {
  const [spot, setSpot] = useState({ x: 0, y: 0, active: false });

  return (
    <>
      {/* Act IV: Closing Editorial Hero CTA */}
      <section className="bg-[#FAF3E0] pb-24 pt-6 sm:pb-32">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-10">
          <motion.div
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setSpot({ x: e.clientX - r.left, y: e.clientY - r.top, active: true });
            }}
            onMouseLeave={() => setSpot((prev) => ({ ...prev, active: false }))}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20 }}
            className="relative overflow-hidden rounded-[2.5rem] bg-[#1A1512] px-6 py-16 text-center text-[#FAF3E0] shadow-2xl sm:px-14 sm:py-20"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: spot.active ? 1 : 0,
                background: `radial-gradient(420px circle at ${spot.x}px ${spot.y}px, rgba(22, 104, 227, 0.22), transparent 65%)`,
              }}
            />
            <div className="relative z-10">
            <div className="mx-auto mb-6 flex justify-center">
              <AltsanHummingbirdLogo variant="light" isFlying size={48} />
            </div>
            <h2 className="font-serif-editorial mx-auto max-w-2xl text-4xl font-normal tracking-[-0.02em] sm:text-5xl sm:leading-[1.08]">
              Book a 20-minute site walk in Pune or PCMC.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#FAF3E0]/75 sm:text-base">
              We map your zones, verify shift headcount, and deliver a transparent
              EPFO/ESIC-compliant staffing proposal within 24 hours.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <a
                href="/contact"
                className="group inline-flex items-center gap-2 rounded-full bg-[#1668E3] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1254B8]"
              >
                <span>Request Proposal</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </a>
              <a
                href={appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#FAF3E0]/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-[#FAF3E0] transition-colors hover:bg-white/15"
              >
                <span>Launch Web App</span>
                <ArrowUpRight className="h-4 w-4 text-[#FF6B57]" />
              </a>
            </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Grounded Espresso Footer */}
      <footer className="bg-[#1A1512] pt-16 pb-10 text-[#FAF3E0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <div className="grid gap-10 border-b border-white/10 pb-12 md:grid-cols-12">
            <div className="md:col-span-4">
              <div className="flex items-center gap-2.5">
                <AltsanHummingbirdLogo variant="light" size={32} />
                <span className="font-display text-lg font-bold tracking-tight text-white">
                  altsan
                </span>
              </div>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#FAF3E0]/70">
                Managed housekeeping, sanitation, and ground-staff operations for housing
                societies, hospitals, and corporate campuses in Pune &amp; PCMC.
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs text-[#FAF3E0]/80">
                <MapPin className="h-4 w-4 shrink-0 text-[#FF6B57]" />
                <span>Main Road, Baner, Pune, Maharashtra 411045</span>
              </div>
            </div>

            <div className="md:col-span-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                Platform
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FAF3E0]/80">
                <li><a href="/how-it-works" className="hover:text-white">How It Works</a></li>
                <li><a href="/for-societies" className="hover:text-white">For Housing Societies</a></li>
                <li><a href="/housekeeping" className="hover:text-white">Housekeeping Services</a></li>
                <li><a href="/faq" className="hover:text-white">FAQ</a></li>
                <li>
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#60A5FA] hover:underline"
                  >
                    Launch Web App <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                Pune &amp; PCMC Hubs
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FAF3E0]/80">
                <li>West Hub: Baner • Balewadi • Aundh</li>
                <li>IT Corridor: Wakad • Hinjawadi</li>
                <li>East Hub: Kharadi • Viman Nagar</li>
                <li className="pt-1 flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-[#FF6B57]" />
                  <span>{phoneFormatted}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-[#FF6B57]" />
                  <a href={`mailto:${email}`} className="hover:text-white">{email}</a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                Compliance
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FAF3E0]/80">
                <li><a href="/about" className="hover:text-white">About Altsan</a></li>
                <li><a href="/contact" className="hover:text-white">Request Proposal</a></li>
                <li><a href="/privacy" className="hover:text-white">Privacy Policy</a></li>
                <li><a href="/terms" className="hover:text-white">Terms of Service</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-4 text-xs text-[#FAF3E0]/55 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} Altsan Facility Services Private Limited. All rights reserved.</p>
            <p className="max-w-xl sm:text-right">{psaraDisclaimer}</p>
          </div>
        </div>
      </footer>
    </>
  );
};
