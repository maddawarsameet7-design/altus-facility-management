import React from 'react';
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
  return (
    <>
      {/* Act IV: Closing Editorial Hero CTA */}
      <section className="py-20 sm:py-28">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20 }}
            className="relative overflow-hidden rounded-[2.5rem] border border-[#1E1B4B]/12 bg-white px-6 py-14 text-center shadow-indigo-lg sm:px-14 sm:py-20"
          >
            <div className="mx-auto mb-5 flex justify-center">
              <AltsanHummingbirdLogo isFlying size={48} />
            </div>
            <h2 className="mx-auto max-w-2xl font-display text-3xl font-extrabold tracking-tight text-[#1E1B4B] sm:text-5xl">
              Ready to eliminate phantom shifts for good?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-[#4E4B70]">
              Schedule a 20-minute site walk in Pune or PCMC. We’ll map your zones,
              verify headcount needs, and deliver an EPFO/ESIC-compliant proposal.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <a
                href="/contact"
                className="group inline-flex items-center gap-2 rounded-full bg-[#FF6B57] px-7 py-3.5 text-sm font-bold text-white shadow-indigo-md transition-all hover:bg-[#E85642]"
              >
                <span>Request Site Walk &amp; Proposal</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </a>
              <a
                href={appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#1E1B4B]/15 bg-[#FAF7F2] px-6 py-3.5 text-sm font-semibold text-[#1E1B4B] transition-colors hover:bg-white"
              >
                <span>Launch Web App</span>
                <ArrowUpRight className="h-4 w-4 text-[#FF6B57]" />
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0E0D24] pt-16 pb-10 text-[#FAF7F2]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 border-b border-white/10 pb-12 md:grid-cols-12">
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

            <div className="md:col-span-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                Platform
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FAF7F2]/80">
                <li><a href="/how-it-works" className="hover:text-white">How It Works</a></li>
                <li><a href="/for-societies" className="hover:text-white">For Housing Societies</a></li>
                <li><a href="/housekeeping" className="hover:text-white">Housekeeping Services</a></li>
                <li><a href="/faq" className="hover:text-white">FAQ</a></li>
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
                  <a href={`mailto:${email}`} className="hover:text-white">{email}</a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF6B57]">
                Compliance
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FAF7F2]/80">
                <li><a href="/about" className="hover:text-white">About Altsan</a></li>
                <li><a href="/contact" className="hover:text-white">Request Proposal</a></li>
                <li><a href="/privacy" className="hover:text-white">Privacy Policy</a></li>
                <li><a href="/terms" className="hover:text-white">Terms of Service</a></li>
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

