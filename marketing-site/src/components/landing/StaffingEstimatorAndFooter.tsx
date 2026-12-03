import React from 'react';
import { MapPin, Phone, Mail, ArrowUpRight } from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

interface FooterProps {
  appUrl: string;
  email: string;
  phoneFormatted: string;
  psaraDisclaimer: string;
}

export const StaffingEstimatorAndFooter: React.FC<FooterProps> = ({
  appUrl,
  email,
  phoneFormatted,
  psaraDisclaimer,
}) => {
  return (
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
  );
};
