import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check } from '@/src/components/ui/icons';
import { AssistantAvatar } from '@/src/components/AssistantAvatar';
import { Button } from '@/src/components/ui/button';
import { ASSISTANTS, getAssistantById } from '@/src/data/assistants';
import { BRAND } from '@/src/data/brand';

interface AssistantPickerScreenProps {
  selectedAssistantId: string;
  onSelect: (id: string) => void;
  onBack: () => void;
}

export function AssistantPickerScreen({ selectedAssistantId, onSelect, onBack }: AssistantPickerScreenProps) {
  const [pendingId, setPendingId] = useState(selectedAssistantId);
  const pending = getAssistantById(pendingId);

  const handleContinue = () => {
    onSelect(pendingId);
    onBack();
  };

  return (
    <div className="min-h-screen aira-canvas pb-28">
      <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7">
        <header className="flex items-center gap-3 mb-5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to dashboard"
            className="h-11 w-11 rounded-full aira-glass flex items-center justify-center text-[#14131B] hover:bg-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[17px] font-semibold text-[#14131B]">Choose your assistant</h1>
            <p className="text-[11px] text-[#736E84] truncate">
              Pick the {BRAND.shortName} assistant that fits what you need today
            </p>
          </div>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {ASSISTANTS.map((assistant, idx) => {
            const isSelected = assistant.id === pendingId;
            return (
              <motion.button
                key={assistant.id}
                type="button"
                onClick={() => setPendingId(assistant.id)}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                aria-pressed={isSelected}
                className={`text-left rounded-[24px] p-5 transition-all cursor-pointer ${
                  isSelected
                    ? 'aira-glass ring-2 ring-[#7C6CF6] shadow-[0_12px_30px_rgba(124,108,246,0.20)]'
                    : 'aira-glass hover:bg-white/90'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <AssistantAvatar assistant={assistant} size={52} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#14131B] truncate">{assistant.name}</p>
                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-[#7C6CF6] flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 text-white" />
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[#7C6CF6]">{assistant.subtitle}</p>
                  </div>
                </div>

                <p className="text-xs text-[#5E5A6E] leading-relaxed mt-3">{assistant.description}</p>

                <span className="inline-block mt-3 text-[10px] font-medium uppercase tracking-wide text-[#736E84] bg-white/70 rounded-full px-2.5 py-1">
                  {assistant.specialty}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="fixed bottom-0 inset-x-0 border-t border-[#EAE5F5] bg-white/80 backdrop-blur-md">
        <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-10 py-3.5 flex items-center gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <AssistantAvatar assistant={pending} size={36} />
            <div className="min-w-0">
              <p className="text-[10px] text-[#736E84]">Selected assistant</p>
              <p className="text-xs font-semibold text-[#14131B] truncate">{pending.name}</p>
            </div>
          </div>
          <Button type="button" variant="lavender" onClick={handleContinue} className="rounded-2xl">
            Continue with {pending.name}
          </Button>
        </div>
      </div>
    </div>
  );
}
