import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/src/lib/utils';

/**
 * Aceternity-inspired Spotlight Glass Card:
 * Tracks subtle pointer highlight across translucent lavender glass surfaces.
 */
export function SpotlightGlassCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);

  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setCoords({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onMouseLeave={() => setCoords(null)}
      className={cn('relative overflow-hidden aira-glass rounded-[22px]', className)}
    >
      {coords && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px transition-opacity duration-200"
          style={{
            background: `radial-gradient(240px circle at ${coords.x}px ${coords.y}px, rgba(135, 117, 250, 0.12), transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/**
 * Aceternity-inspired Text Reveal for editorial voice assistant guidance.
 */
export function StaggeredSentenceReveal({
  sentences,
  active,
}: {
  sentences: string[];
  active: boolean;
}) {
  return (
    <div className="space-y-3 text-left">
      {sentences.map((sentence, idx) => (
        <motion.p
          key={sentence}
          initial={{ opacity: 0, y: 8 }}
          animate={active ? { opacity: 1, y: 0 } : { opacity: 0.45, y: 0 }}
          transition={{ duration: 0.45, delay: idx * 0.38, ease: [0.16, 1, 0.3, 1] }}
          className="text-[15px] leading-relaxed text-[#4E4B5C]"
        >
          {sentence}
        </motion.p>
      ))}
    </div>
  );
}
