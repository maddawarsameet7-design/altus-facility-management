import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { AltsanHummingbirdLogo } from '../AltsanHummingbirdLogo';

interface NavbarProps {
  appUrl: string;
}

const NAV_LINKS = [
  { label: 'How It Works', href: '#timeline' },
  { label: 'Compliance', href: '#compliance' },
  { label: 'Sectors', href: '#hero-command' },
  { label: 'FAQ', href: '/faq' },
];

export const Navbar: React.FC<NavbarProps> = ({ appUrl }) => {
  const [logoHovered, setLogoHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-3 z-50 px-4 sm:px-6 lg:px-8 pointer-events-none">
      <div className="mx-auto max-w-6xl pointer-events-auto">
        <nav
          aria-label="Primary Navigation"
          className="flex items-center justify-between rounded-full border border-[#1E1B4B]/10 bg-[#FAF7F2]/80 px-4 py-2.5 backdrop-blur-md shadow-indigo-sm transition-all"
        >
          {/* Animated Hummingbird Brand Mark */}
          <a
            href="/"
            className="flex items-center gap-2.5 rounded-full px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B57]"
            onMouseEnter={() => setLogoHovered(true)}
            onMouseLeave={() => setLogoHovered(false)}
          >
            <AltsanHummingbirdLogo isHovered={logoHovered} size={34} />
            <span className="font-display text-lg font-extrabold tracking-tight text-[#1E1B4B]">
              Altsan
            </span>
          </a>

          {/* Desktop Navigation Links */}
          <ul className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((item) => (
              <li key={item.label}>
                <a
                  href={item.href}
                  className="rounded-full px-3.5 py-1.5 text-sm font-medium text-[#4E4B70] transition-colors hover:bg-[#1E1B4B]/5 hover:text-[#1E1B4B]"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-2.5">
            <a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#1E1B4B]/15 bg-white/75 px-4 py-2 text-sm font-semibold text-[#1E1B4B] transition-all hover:border-[#1E1B4B]/30 hover:bg-white"
            >
              <span>Launch Web App</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#4E4B70]" />
            </a>

            <a
              href="#estimator"
              className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-[#FF6B57] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#E85642] hover:shadow-md"
            >
              <span
                aria-hidden="true"
                className="animate-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
              />
              <span className="relative">Request Proposal</span>
            </a>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-full border border-[#1E1B4B]/10 bg-white/80 p-2 text-[#1E1B4B]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 220, damping: 24 }}
              className="mt-2 rounded-2xl border border-[#1E1B4B]/10 bg-[#FAF7F2]/95 p-4 backdrop-blur-lg shadow-indigo-md md:hidden"
            >
              <div className="flex flex-col gap-1.5">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1E1B4B] hover:bg-[#1E1B4B]/5"
                  >
                    {item.label}
                  </a>
                ))}
                <div className="my-2 h-px bg-[#1E1B4B]/10" />
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-xl border border-[#1E1B4B]/15 bg-white px-4 py-2.5 text-sm font-semibold text-[#1E1B4B]"
                >
                  <span>Launch Web App</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
                <a
                  href="#estimator"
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

