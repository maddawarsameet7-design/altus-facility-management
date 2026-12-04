import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Minus } from 'lucide-react';

interface FaqItem {
  q: string;
  a: string;
}

const FAQS: FaqItem[] = [
  {
    q: 'How does your under-15-minute reliever dispatch work?',
    a: 'We maintain standby pools of Aadhaar & police-verified relievers at local Pune & PCMC hubs in Baner, Wakad, Hinjawadi, and Kharadi. If an assigned staff member misses check-in or calls in sick, our hub dispatches a trained replacement directly to your gate—typically within 11 to 15 minutes.',
  },
  {
    q: 'How do you prevent proxy attendance and phantom billing?',
    a: 'Staff clock-in buttons remain locked on their mobile app until they physically enter your 15m–30m property geofence. Every shift begins with a live selfie inside the boundary, and monthly GST invoices reconcile 1:1 with verified GPS logs.',
  },
  {
    q: 'Does Altsan provide security guards or PSARA-licensed personnel?',
    a: 'No. Altsan provides dedicated housekeeping, common-area sanitation, and facility upkeep services only. We intentionally exclude private security guards so your cleaning crews remain 100% focused on hygiene and never overlap with PSARA guard duties.',
  },
  {
    q: 'What statutory compliance proof is included each month?',
    a: 'Every monthly billing cycle includes an audit-ready compliance pack containing EPFO ECR challans, ESIC payment receipts, GST tax invoices, and access to each deployed worker’s verified KYC vault.',
  },
  {
    q: 'How quickly can we transition from our current agency?',
    a: 'After a 20-minute site walk in Pune or PCMC to map your wings, basements, and shift timings, we complete KYC onboarding and deploy your dedicated crew within 5 to 7 days with zero service gap.',
  },
  {
    q: 'How do society committees and facility managers monitor daily quality?',
    a: 'You get real-time access to the Altsan Web App (app.altsan.com) featuring live attendance headcount, timestamped before-and-after cleaning photos, weekly supervisor inspection scores, and resident ticket resolution tracking.',
  },
];

export const FaqSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="bg-[#FAF3E0] py-16 sm:py-24 text-[#1A1512]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          className="mb-12 text-center"
        >
          <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#1668E3]">
            Frequently Asked Questions
          </span>
          <h2 className="font-serif-editorial mt-3 text-4xl font-normal tracking-[-0.02em] sm:text-5xl">
            Clear answers for{' '}
            <span className="italic text-[#1668E3]">committees &amp; facility heads.</span>
          </h2>
        </motion.div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <motion.div
                key={item.q}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ type: 'spring', stiffness: 120, damping: 20, delay: idx * 0.04 }}
                className={`overflow-hidden rounded-2xl border transition-colors ${
                  isOpen
                    ? 'border-[#1668E3]/35 bg-white shadow-md'
                    : 'border-[#1A1512]/12 bg-white/75 hover:bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="font-display text-base font-bold text-[#1A1512] sm:text-lg">
                    {item.q}
                  </span>
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                      isOpen
                        ? 'bg-[#1668E3] text-white'
                        : 'bg-[#FAF3E0] text-[#1A1512]'
                    }`}
                  >
                    {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="px-6 pb-6 text-sm leading-relaxed text-[#1A1512]/75 sm:text-base">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

