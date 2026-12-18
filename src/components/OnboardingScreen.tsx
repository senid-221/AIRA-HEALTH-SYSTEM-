import React from 'react';
import { motion } from 'framer-motion';
import { AiraLogo } from '@/src/components/AiraLogo';
import { Button } from '@/src/components/ui/button';
import { BRAND, MASCOT_IMAGE_URL } from '@/src/data/brand';

interface OnboardingScreenProps {
  onGetStarted: () => void;
  onOpenSignIn: () => void;
}

const HIGHLIGHTS = [
  'Describe how you feel by voice or text',
  'Understand how urgent your symptoms are',
  'Book the right available doctor when needed',
];

export function OnboardingScreen({ onGetStarted, onOpenSignIn }: OnboardingScreenProps) {
  return (
    <div className="min-h-screen aira-canvas flex flex-col justify-between px-5 pt-7 pb-8 lg:px-12 lg:py-10">
      <header className="w-full max-w-[1080px] mx-auto flex items-center gap-3">
        <AiraLogo size={34} />
        <span className="font-[var(--font-display)] text-base font-semibold tracking-tight text-[#14131B]">
          {BRAND.name}
        </span>
      </header>

      <main className="w-full max-w-[760px] mx-auto flex-1 flex flex-col items-center justify-center gap-6 py-6">
        <section className="flex items-center justify-center">
          <motion.img
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            src={MASCOT_IMAGE_URL}
            alt="AIRA health assistant"
            referrerPolicy="no-referrer"
            className="w-full max-w-[200px] sm:max-w-[240px] rounded-[32px] object-cover aira-portrait-mask select-none"
          />
        </section>

        <section className="text-center space-y-5">
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-[#14131B] leading-snug max-w-[440px] mx-auto">
            {BRAND.tagline}
          </h1>
          <p className="text-sm sm:text-[15px] text-[#625E73] leading-relaxed max-w-[440px] mx-auto">
            {BRAND.description}
          </p>

          <ul className="space-y-2.5 max-w-[440px] mx-auto text-left">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-3 text-sm text-[#4D495C]">
                <span className="w-2 h-2 rounded-full bg-gradient-to-br from-[#8775FA] to-[#C8A2FB] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col sm:flex-row gap-3 pt-2 max-w-[440px] mx-auto">
            <Button
              type="button"
              size="lg"
              onClick={onGetStarted}
              className="flex-1 h-[52px] rounded-2xl bg-[#111115] hover:bg-[#23222A] text-white text-[15px] font-semibold"
            >
              Get Started
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={onOpenSignIn}
              className="flex-1 h-[52px] rounded-2xl text-[15px] font-semibold"
            >
              I have an account
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
