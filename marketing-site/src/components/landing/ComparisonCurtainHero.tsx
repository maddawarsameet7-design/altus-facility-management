import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { XCircle, CheckCircle2, MoveHorizontal } from 'lucide-react';

export const ComparisonCurtainHero: React.FC = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(52);
  const [dragging, setDragging] = useState(false);

  const updateSplitFromClientX = (clientX: number) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.min(88, Math.max(12, pct)));
  };

  return (
    <section className="bg-[#FAF3E0] py-20 sm:py-28 text-[#1A1512]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#1668E3]">
              Interactive Comparison
            </span>
            <div className="overflow-hidden">
              <motion.h2
                initial={{ y: 36, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ type: 'spring', stiffness: 100, damping: 20 }}
                className="font-serif-editorial mt-3 text-4xl font-normal tracking-[-0.02em] sm:text-5xl"
              >
                Drag to compare <span className="italic text-[#1668E3]">old vs. verified.</span>
              </motion.h2>
            </div>
          </div>

          <div className="inline-flex rounded-full border border-[#1A1512]/12 bg-white/80 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSplit(82)}
              className="rounded-full px-3.5 py-1.5 text-[#1A1512]/70 hover:bg-[#FAF3E0]"
            >
              Traditional
            </button>
            <button
              type="button"
              onClick={() => setSplit(50)}
              className="rounded-full px-3.5 py-1.5 text-[#1A1512] hover:bg-[#FAF3E0]"
            >
              50 / 50
            </button>
            <button
              type="button"
              onClick={() => setSplit(18)}
              className="rounded-full bg-[#1668E3] px-3.5 py-1.5 text-white"
            >
              Altsan
            </button>
          </div>
        </div>

        {/* Interactive Split Curtain Stage */}
        <div
          ref={stageRef}
          onPointerDown={(e) => {
            setDragging(true);
            updateSplitFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (dragging) updateSplitFromClientX(e.clientX);
          }}
          onPointerUp={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
          className="relative h-[430px] sm:h-[400px] w-full cursor-ew-resize select-none overflow-hidden rounded-[2rem] border border-[#1A1512]/12 shadow-xl touch-none"
        >
          {/* Base Layer (Right): Altsan Verified */}
          <div className="absolute inset-0 flex flex-col justify-between bg-[#090B12] p-7 sm:p-12 text-white">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#1668E3]/20 px-3.5 py-1 font-mono text-xs font-bold text-[#60A5FA]">
                ALTSAN WORKFLOW
              </span>
              <span className="font-mono text-xs text-emerald-300">Shift Visibility</span>
            </div>

            <div className="ml-auto max-w-md space-y-3.5 text-left">
              {[
                'Workers clock in with a GPS check at your site',
                'Timestamped photo checklists for common zones',
                'Reliever offers sent to standby staff during absences',
                'Monthly summary report for the committee or facility head',
              ].map((item) => (
                <div key={item} className="flex items-start gap-3 text-sm sm:text-base font-medium">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Clipped Overlay (Left): Paper-Based Approach */}
          <div
            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
            className="absolute inset-0 flex flex-col justify-between bg-[#E9E2D2] p-7 sm:p-12 text-[#1A1512]"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#1A1512]/10 px-3.5 py-1 font-mono text-xs font-bold text-[#1A1512]/70">
                PAPER REGISTERS
              </span>
            </div>

            <div className="max-w-md space-y-3.5">
              {[
                'Handwritten paper muster rolls without location checks',
                'No visual log of lobby or washroom cleaning',
                'Delayed handovers when assigned staff are absent',
                'Manual spreadsheets at the end of the month',
              ].map((item) => (
                <div key={item} className="flex items-start gap-3 text-sm sm:text-base font-medium text-[#1A1512]/80">
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Draggable Glowing Divider */}
          <div
            style={{ left: `${split}%` }}
            className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 -translate-x-1/2 bg-[#1668E3] shadow-[0_0_20px_rgba(22,104,227,0.85)]"
          >
            <div className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#1668E3] text-white shadow-lg">
              <MoveHorizontal className="h-5 w-5" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

