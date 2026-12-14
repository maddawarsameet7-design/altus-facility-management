import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Minus } from 'lucide-react';

interface FaqItem {
  q: string;
  a: string;
}

const FAQS: FaqItem[] = [
  {
    q: 'How does the reliever workflow handle absences?',
    a: 'When an assigned worker is absent or on leave, supervisors send a reliever offer to available standby staff for your site.',
  },
  {
    q: 'How does GPS-checked attendance work?',
    a: 'Workers clock in and out using the mobile app with a GPS check at your site, so committees and facility heads see verified shift logs.',
  },
  {
    q: 'Does Altsan provide security guards or PSARA-licensed personnel?',
    a: 'No. Altsan provides housekeeping and facility upkeep only; no security guards or PSARA-licensed services.',
  },
  {
    q: 'What reporting is shared with the committee or facility head?',
    a: 'Every month, committees and facility heads receive a structured report covering GPS attendance logs, shift photo checklists, and resolved site tickets.',
  },
  {
    q: 'How do we request a pilot for our site?',
    a: 'Use the Request a pilot form with your site details and shift requirements. Our operations team will schedule an assessment and share a tailored plan.',
  },
  {
    q: 'How do committees and facility heads monitor daily checklists?',
    a: 'Signed-in clients can view daily shift attendance, timestamped common-area checklist photos, and open site tickets in the web portal.',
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

