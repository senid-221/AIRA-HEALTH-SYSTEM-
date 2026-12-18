import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  MessageSquare,
  MoreVertical,
  Send,
  X,
} from 'lucide-react';
import { LiquidOrb } from '@/src/components/LiquidOrb';
import { StaggeredSentenceReveal } from '@/src/components/ui/aceternity';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/card';
import type { SymptomGuidance } from '@/src/lib/gemini';
import type { SymptomCheckRecord } from '@/src/types/health';

const GUIDANCE_SENTENCES = [
  'Please describe your symptoms using your voice.',
  'Mention when they started and how strong they feel.',
  'Our assistant uses the information you share to guide next steps.',
  'Include details like fever, cough, or fatigue if present.',
  'Speak naturally — you can pause and continue anytime.',
  'We will suggest safe care options after understanding your symptoms.',
];

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SymptomVoiceScreenProps {
  authToken: string;
  assistantName: string;
  recentChecks: SymptomCheckRecord[];
  onBack: () => void;
  onCheckSaved: () => Promise<void>;
}

export function SymptomVoiceScreen({
  authToken,
  assistantName,
  recentChecks,
  onBack,
  onCheckSaved,
}: SymptomVoiceScreenProps) {
  const [listening, setListening] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [chatInputOpen, setChatInputOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [guidance, setGuidance] = useState<SymptomGuidance | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup stop errors
      }
    };
  }, []);

  const submitSymptoms = async (textToAnalyze: string) => {
    const clean = textToAnalyze.trim();
    if (clean.length < 3) {
      setError('Please share at least a short description of your symptoms.');
      return;
    }

    setError(null);
    setAnalyzing(true);
    try {
      const res = await fetch('/api/ai/symptom-check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ symptomsText: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not analyze symptoms right now.');
        return;
      }
      setGuidance(data.guidance);
      await onCheckSaved();
    } catch {
      setError('Network error while connecting to your health assistant.');
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleVoiceCapture = () => {
    setError(null);
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setListening(false);
      if (transcript.trim().length >= 3) {
        void submitSymptoms(transcript);
      }
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setChatInputOpen(true);
      setError('Voice recognition is unavailable in this browser. You can type your symptoms below.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.onresult = (event) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript + ' ';
        }
        setTranscript(combined.trim());
      };
      rec.onerror = () => {
        setListening(false);
        setChatInputOpen(true);
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setChatInputOpen(true);
    }
  };

  return (
    <div className="min-h-screen aira-canvas flex flex-col justify-between px-5 py-6 lg:px-12">
      {/* Top Bar matching Screen 3 */}
      <header className="w-full max-w-[920px] mx-auto flex items-center justify-between relative">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to dashboard"
          className="h-11 w-11 rounded-full aira-glass flex items-center justify-center text-[#14131B] hover:bg-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h1 className="text-[15px] sm:text-base font-semibold text-[#14131B]">
          Symptom Voice Assistant
        </h1>

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Symptom assistant options"
          aria-expanded={menuOpen}
          className="h-11 w-11 rounded-full aira-glass flex items-center justify-center text-[#14131B] hover:bg-white transition-colors cursor-pointer"
        >
          <MoreVertical className="w-5 h-5" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-14 z-30 w-72 aira-glass rounded-2xl p-4 shadow-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#14131B]">Recent Symptom Checks</p>
              <button
                type="button"
                onClick={() => {
                  setGuidance(null);
                  setTranscript('');
                  setError(null);
                  setMenuOpen(false);
                }}
                className="text-xs font-medium text-[#7C6CF6] hover:underline cursor-pointer"
              >
                New check
              </button>
            </div>
            {recentChecks.length === 0 ? (
              <p className="text-xs text-[#6B677B]">No saved checks yet.</p>
            ) : (
              <ul className="space-y-2 max-h-48 overflow-y-auto">
                {recentChecks.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setTranscript(item.symptomsText);
                        try {
                          setGuidance(JSON.parse(item.aiGuidance) as SymptomGuidance);
                        } catch {
                          setGuidance(null);
                        }
                        setMenuOpen(false);
                      }}
                      className="w-full text-left rounded-xl bg-white/70 hover:bg-white p-2.5 transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-medium text-[#14131B] truncate">
                        {item.symptomsText}
                      </p>
                      <p className="text-[11px] text-[#78748A] mt-0.5 capitalize">
                        Severity: {item.severity}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </header>

      {/* Center Stage: Iridescent Orb + Progressive Sentences / Guidance */}
      <main className="w-full max-w-[640px] mx-auto flex-1 flex flex-col items-center justify-center py-6 gap-7">
        <div className="flex flex-col items-center">
          <LiquidOrb size={208} listening={listening} analyzing={analyzing} />
          <p className="text-xs font-medium text-[#6C687D] mt-2">
            {analyzing
              ? `${assistantName} is reviewing your symptoms...`
              : listening
                ? 'Listening — tap the center orb again when finished'
                : `${assistantName} is ready`}
          </p>
        </div>

        {!guidance ? (
          <div className="w-full space-y-5">
            <StaggeredSentenceReveal sentences={GUIDANCE_SENTENCES} active={true} />

            {transcript && (
              <div className="aira-glass rounded-2xl p-4 text-sm text-[#14131B]">
                <p className="text-[11px] font-medium text-[#7C6CF6] mb-1">Captured Symptoms</p>
                <p>{transcript}</p>
              </div>
            )}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full aira-glass rounded-[24px] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#7C6CF6]">
                  Triage Guidance · {guidance.severity.toUpperCase()}
                </p>
                <h2 className="text-base font-semibold text-[#14131B] mt-1">
                  {guidance.summary}
                </h2>
              </div>
              <CheckCircle2 className="w-5 h-5 text-[#7C6CF6] shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EAE5F5]">
              <div className="rounded-2xl bg-white/75 p-3.5">
                <p className="text-xs font-semibold text-[#14131B] mb-2">Safe Self-Care Steps</p>
                <ul className="space-y-1.5 text-xs text-[#545063]">
                  {guidance.selfCareSteps.map((step) => (
                    <li key={step}>· {step}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl bg-white/75 p-3.5">
                <p className="text-xs font-semibold text-[#14131B] mb-2">Possible Factors</p>
                <ul className="space-y-1.5 text-xs text-[#545063]">
                  {guidance.possibleFactors.map((factor) => (
                    <li key={factor}>· {factor}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFF6F6] border border-[#FCE2E2] p-3.5">
              <p className="text-xs font-semibold text-[#991B1B] mb-1">
                Seek Urgent Care Immediately If You Notice
              </p>
              <ul className="space-y-1 text-xs text-[#7F1D1D]">
                {guidance.urgentWarningSigns.map((sign) => (
                  <li key={sign}>· {sign}</li>
                ))}
              </ul>
            </div>

            <p className="text-xs text-[#5E5A6E]">
              Follow-up: {guidance.followUpQuestion}
            </p>
          </motion.div>
        )}

        {error && (
          <div
            role="alert"
            className="w-full rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 flex items-center gap-2.5 text-xs text-[#B91C1C]"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Expandable Text Input Bar */}
        <AnimatePresence>
          {chatInputOpen && (
            <motion.form
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              onSubmit={(e) => {
                e.preventDefault();
                void submitSymptoms(transcript);
              }}
              className="w-full flex items-center gap-2 aira-glass rounded-2xl p-2"
            >
              <label htmlFor="symptom-text-input" className="sr-only">
                Describe your symptoms
              </label>
              <Input
                id="symptom-text-input"
                type="text"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="e.g. Mild headache and fatigue since yesterday evening..."
                className="border-0 bg-transparent focus-visible:ring-0 h-11"
              />
              <Button
                type="submit"
                variant="lavender"
                size="sm"
                disabled={analyzing}
                className="h-10 px-4 rounded-xl"
              >
                <Send className="w-4 h-4" />
                <span>{analyzing ? 'Sending' : 'Analyze'}</span>
              </Button>
            </motion.form>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom 3-Button Control Dock matching Screen 3 */}
      <footer className="w-full max-w-[420px] mx-auto flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={() => setChatInputOpen((v) => !v)}
          aria-label="Toggle text symptom input"
          aria-expanded={chatInputOpen}
          className="h-12 w-12 rounded-full aira-glass flex items-center justify-center text-[#14131B] hover:bg-white transition-colors cursor-pointer"
        >
          <MessageSquare className="w-5 h-5" />
        </button>

        <LiquidOrb
          size={68}
          listening={listening}
          analyzing={analyzing}
          onClick={toggleVoiceCapture}
          ariaLabel={listening ? 'Stop voice capture and analyze' : 'Start voice symptom capture'}
        />

        <button
          type="button"
          onClick={onBack}
          aria-label="Close symptom voice assistant"
          className="h-12 w-12 rounded-full aira-glass flex items-center justify-center text-[#14131B] hover:bg-white transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </footer>
    </div>
  );
}
