import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronsRight, ShieldCheck } from 'lucide-react';
import { ASSISTANTS } from '@/src/data/assistants';
import { Button } from '@/src/components/ui/button';
import type { AssistantProfile } from '@/src/types/health';

interface OnboardingScreenProps {
  selectedAssistantId: string;
  onSelectAssistant: (id: AssistantProfile['id']) => void;
  onGetStarted: () => void;
  onOpenSignIn: () => void;
}

export function OnboardingScreen({
  selectedAssistantId,
  onSelectAssistant,
  onGetStarted,
  onOpenSignIn,
}: OnboardingScreenProps) {
  const activeIndex = Math.max(
    0,
    ASSISTANTS.findIndex((a) => a.id === selectedAssistantId),
  );
  const activeAssistant = ASSISTANTS[activeIndex];

  return (
    <div className="min-h-screen aira-canvas flex flex-col justify-between px-5 pt-6 pb-8 lg:px-12 lg:py-10">
      {/* Subtle Top Header */}
      <header className="w-full max-w-[1160px] mx-auto flex items-center justify-between">
        <span className="font-[var(--font-display)] text-base font-semibold tracking-tight text-[#14131B]">
          Aira Health
        </span>
        <p className="hidden sm:block text-sm font-medium text-[#6C687D]">
          Choose Your AI Health Assistant
        </p>
        <button
          type="button"
          onClick={onOpenSignIn}
          className="text-sm font-medium text-[#5A5570] hover:text-[#14131B] transition-colors cursor-pointer min-h-[44px] px-3"
        >
          Sign In
        </button>
      </header>

      {/* Main Content: Matches reference video & PNG on mobile; expands cleanly on desktop */}
      <main className="w-full max-w-[1160px] mx-auto flex-1 flex flex-col lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 py-4">
        {/* Mobile header title */}
        <p className="sm:hidden text-center text-[13px] font-medium text-[#6D697E] mb-2">
          Choose Your AI Health Assistant
        </p>

        {/* Left / Center Visual Stage: Portrait + Meet Title + Arc Carousel */}
        <section className="lg:col-span-7 flex flex-col items-center">
          <div className="relative w-full max-w-[320px] sm:max-w-[360px] h-[300px] sm:h-[360px] flex items-center justify-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeAssistant.id}
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -6 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="w-full h-full flex items-center justify-center"
              >
                <img
                  src={activeAssistant.avatarUrl}
                  alt={activeAssistant.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_24%] aira-portrait-mask select-none"
                />
              </motion.div>
            </AnimatePresence>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeAssistant.id}-copy`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22 }}
              className="text-center -mt-3 mb-5"
            >
              <h1 className="text-[26px] sm:text-[30px] font-semibold tracking-tight text-[#14131B]">
                {activeAssistant.meetTitle}
              </h1>
              <p className="text-[13px] sm:text-sm text-[#6C687D] mt-1">
                {activeAssistant.subtitle}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Curved Arc Avatar Carousel matching avatar_carousel.dart */}
          <div
            className="relative flex items-center justify-center w-[310px] sm:w-[340px] h-[96px] mb-5"
            role="radiogroup"
            aria-label="Select AI health assistant"
          >
            {ASSISTANTS.map((assistant, idx) => {
              const total = ASSISTANTS.length;
              let relOffset = idx - activeIndex;
              if (relOffset > total / 2) relOffset -= total;
              if (relOffset < -total / 2) relOffset += total;

              const absOffset = Math.abs(relOffset);
              const xOffset = relOffset * 76;
              const arcY = absOffset === 0 ? -4 : Math.min(20, absOffset * absOffset * 8);
              const scale = absOffset === 0 ? 1.05 : Math.max(0.72, 1 - absOffset * 0.16);
              const isSelected = idx === activeIndex;

              return (
                <motion.button
                  key={assistant.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`Choose ${assistant.name}`}
                  onClick={() => onSelectAssistant(assistant.id)}
                  animate={{
                    x: xOffset,
                    y: arcY,
                    scale,
                    opacity: absOffset >= 2 ? 0.65 : isSelected ? 1 : 0.88,
                    zIndex: isSelected ? 20 : 10 - absOffset,
                  }}
                  transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                  className="absolute cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6CF6] rounded-full"
                >
                  <div
                    className={`w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full overflow-hidden transition-shadow duration-200 ${
                      isSelected
                        ? 'ring-[3px] ring-white shadow-[0_12px_28px_rgba(124,108,246,0.3)]'
                        : 'ring-2 ring-white/80 shadow-sm'
                    }`}
                  >
                    <img
                      src={assistant.avatarUrl}
                      alt={assistant.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full bg-white object-cover object-[50%_24%] scale-[1.14]"
                    />
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Right / Bottom Action Column */}
        <section className="lg:col-span-5 w-full max-w-[400px] mx-auto lg:max-w-none flex flex-col gap-5">
          <div className="hidden lg:block aira-glass rounded-[28px] p-7 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#7C6CF6]">Personal Health Companion</p>
              <h2 className="text-2xl font-semibold text-[#14131B] leading-snug">
                Calm, voice-first guidance tailored to your daily vitals
              </h2>
              <p className="text-sm text-[#625E73] leading-relaxed">
                Pair with {activeAssistant.name} for natural symptom check-ins, lab report summaries, and connected wellness tracking.
              </p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#EAE5F5]">
              <div className="flex items-center justify-between text-xs text-[#5E5A6E]">
                <span>Selected Specialist</span>
                <span className="font-medium text-[#14131B]">{activeAssistant.name}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#5E5A6E]">
                <span>Focus Area</span>
                <span className="font-medium text-[#14131B]">{activeAssistant.specialty}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#5E5A6E] pt-1">
                <ShieldCheck className="w-4 h-4 text-[#7C6CF6] shrink-0" />
                <span>Protected by ID Card, Phone & Passcode verification</span>
              </div>
            </div>
          </div>

          {/* Primary CTA matching video ("Get Started") & PNG ("Slide to Start") */}
          <div className="flex flex-col items-center gap-3 w-full">
            <Button
              type="button"
              size="lg"
              onClick={onGetStarted}
              className="w-full h-[54px] rounded-2xl bg-[#111115] hover:bg-[#23222A] text-white text-[15px] font-semibold justify-between px-4 shadow-[0_12px_28px_rgba(17,17,21,0.18)]"
            >
              <span className="w-9 h-9 rounded-xl bg-white/12 flex items-center justify-center">
                <ChevronsRight className="w-4 h-4 text-white" />
              </span>
              <span>Get Started</span>
              <span className="w-9 h-9 rounded-xl flex items-center justify-center">
                <ArrowRight className="w-4 h-4 text-white/80" />
              </span>
            </Button>

            <button
              type="button"
              onClick={onOpenSignIn}
              className="text-xs font-medium text-[#646075] hover:text-[#14131B] transition-colors py-1.5 cursor-pointer"
            >
              Already registered with your ID card? Sign in
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
