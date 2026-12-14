import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Phone, Mail } from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

interface ClosingProps {
  appUrl: string;
  email: string;
  phoneFormatted: string;
  nationalStatement?: string;
  psaraDisclaimer: string;
  showPosLink?: boolean;
}

export const ClosingHeroAndFooter: React.FC<ClosingProps> = ({
  appUrl,
  email,
  phoneFormatted,
  nationalStatement = 'Serving clients across India',
  psaraDisclaimer,
  showPosLink = false,
}) => {
  const [spot, setSpot] = useState({ x: 0, y: 0, active: false });

  return (
    <>
      {/* Closing Editorial Hero CTA */}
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
                Request a housekeeping pilot for your site.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#FAF3E0]/75 sm:text-base">
                Share your building layout, shift timings, and common areas to plan GPS-checked attendance and photo checklists.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <a
                  href="/contact"
                  className="group inline-flex items-center gap-2 rounded-full bg-[#1668E3] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1254B8]"
                >
                  <span>Request a pilot</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </a>
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[#FAF3E0]/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-[#FAF3E0] transition-colors hover:bg-white/15"
                >
                  <span>Sign in</span>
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
                Managed housekeeping with GPS-checked attendance and photo checklists for housing societies, hospitals, and offices. {nationalStatement}.
              </p>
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
                    Sign in <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                Contact
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FAF3E0]/80">
                {nationalStatement && <li>{nationalStatement}</li>}
                {phoneFormatted && (
                  <li className="pt-1 flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-[#FF6B57]" />
                    <span>{phoneFormatted}</span>
                  </li>
                )}
                {email && (
                  <li className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-[#FF6B57]" />
                    <a href={`mailto:${email}`} className="hover:text-white">{email}</a>
                  </li>
                )}
              </ul>
            </div>

            <div className="md:col-span-2">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                Legal &amp; Scope
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FAF3E0]/80">
                <li><a href="/about" className="hover:text-white">About Altsan</a></li>
                <li><a href="/contact" className="hover:text-white">Request a pilot</a></li>
                <li><a href="/privacy" className="hover:text-white">Privacy Policy (Draft)</a></li>
                <li><a href="/terms" className="hover:text-white">Terms of Service (Draft)</a></li>
                {showPosLink && (
                  <li><a href="/restaurant-pos" className="hover:text-white">Restaurant billing pilot</a></li>
                )}
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-4 text-xs text-[#FAF3E0]/55 sm:flex-row sm:items-center">
            <p>{psaraDisclaimer}</p>
            <p>&copy; {new Date().getFullYear()} Altsan Facility Services Private Limited</p>
          </div>
        </div>
      </footer>
    </>
  );
};
