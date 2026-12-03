import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

interface NavbarProps {
  appUrl: string;
}

const NAV_LINKS = [
  { label: 'how it works', href: '#timeline' },
  { label: 'sectors', href: '#sectors' },
  { label: 'compliance', href: '#timeline' },
  { label: 'faq', href: '/faq' },
];

export const Navbar: React.FC<NavbarProps> = ({ appUrl }) => {
  const [logoHovered, setLogoHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-4 z-50 px-4 sm:px-6 lg:px-10 pointer-events-none">
      <div className="mx-auto max-w-7xl pointer-events-auto">
        <nav
          aria-label="Primary Navigation"
          className="flex items-center justify-between rounded-full border border-white/15 bg-[#0D1020]/65 px-4 py-2 text-white shadow-xl backdrop-blur-xl sm:px-6"
        >
          {/* Minimalist Lowercase Wordmark + Animated Hummingbird */}
          <a
            href="/"
            className="flex items-center gap-2.5 rounded-full py-1 pr-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B57]"
            onMouseEnter={() => setLogoHovered(true)}
            onMouseLeave={() => setLogoHovered(false)}
          >
            <AltsanHummingbirdLogo isHovered={logoHovered} size={32} />
            <span className="font-display text-base font-bold tracking-tight text-white">
              altsan
            </span>
          </a>

          {/* Centered Lowercase Nav Links */}
          <ul className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((item) => (
              <li key={item.label}>
                <a
                  href={item.href}
                  className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>

          {/* Right Pill Actions */}
          <div className="hidden md:flex items-center gap-2">
            <a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[13px] font-semibold text-white transition-all hover:bg-white/20"
            >
              <span>Launch Web App</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#FF6B57]" />
            </a>
            <a
              href="/contact"
              className="inline-flex items-center rounded-full bg-[#FF6B57] px-4 py-1.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-[#E85642]"
            >
              Request Proposal
            </a>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-full bg-white/10 p-2 text-white"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 220, damping: 24 }}
              className="mt-2 rounded-3xl border border-white/15 bg-[#0D1020]/90 p-4 text-white backdrop-blur-xl md:hidden"
            >
              <div className="flex flex-col gap-1.5">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
                  >
                    {item.label}
                  </a>
                ))}
                <div className="my-2 h-px bg-white/10" />
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <span>Launch Web App</span>
                  <ArrowUpRight className="h-4 w-4 text-[#FF6B57]" />
                </a>
                <a
                  href="/contact"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center rounded-xl bg-[#FF6B57] px-4 py-3 text-sm font-semibold text-white"
                >
                  Request Proposal
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};
