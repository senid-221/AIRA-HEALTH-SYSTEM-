import React, { useEffect, useState } from 'react';
import { Check, Droplets, FileText, Heart, Send, Sparkles, Upload } from 'lucide-react';
import { GlassDialog } from '@/src/components/ui/dialog';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/card';
import { computeBmi } from '@/src/utils/healthLogic';
import type { ReportAnalysis } from '@/src/lib/gemini';
import type {
  ConsultMessageRecord,
  HealthSnapshot,
  MedicalReportRecord,
} from '@/src/types/health';

export type ActiveModalType =
  | null
  | 'reports'
  | 'consult'
  | 'tools'
  | 'upgrade'
  | 'notifications'
  | 'all_access';

interface QuickAccessModalsProps {
  activeModal: ActiveModalType;
  onClose: () => void;
  authToken: string;
  assistantName: string;
  planTier: string;
  snapshot: HealthSnapshot;
  reports: MedicalReportRecord[];
  consultMessages: ConsultMessageRecord[];
  onRefresh: () => Promise<void>;
  onOpenVoice: () => void;
  onSwitchModal: (modal: ActiveModalType) => void;
}

export function QuickAccessModals({
  activeModal,
  onClose,
  authToken,
  assistantName,
  planTier,
  snapshot,
  reports,
  consultMessages,
  onRefresh,
  onOpenVoice,
  onSwitchModal,
}: QuickAccessModalsProps) {
  // Report scanner state
  const [reportText, setReportText] = useState('');
  const [reportImage, setReportImage] = useState<{ base64: string; mime: string; name: string } | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportResult, setReportResult] = useState<ReportAnalysis | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  // Consult chat state
  const [consultInput, setConsultInput] = useState('');
  const [consultLoading, setConsultLoading] = useState(false);
  const [consultError, setConsultError] = useState<string | null>(null);

  // Vitals & Tools state
  const [heartRate, setHeartRate] = useState(String(snapshot.heartRateBpm));
  const [steps, setSteps] = useState(String(snapshot.dailySteps));
  const [sleep, setSleep] = useState(snapshot.sleepHours);
  const [hydration, setHydration] = useState(String(snapshot.hydrationMl));
  const [vitalsSaving, setVitalsSaving] = useState(false);
  const [vitalsSavedMsg, setVitalsSavedMsg] = useState<string | null>(null);

  // BMI tool state
  const [weightKg, setWeightKg] = useState('64');
  const [heightCm, setHeightCm] = useState('170');
  const [bmiResult, setBmiResult] = useState<{ bmi: number; category: string } | null>(() =>
    computeBmi(64, 170),
  );

  // Plan upgrade state
  const [upgrading, setUpgrading] = useState(false);

  useEffect(() => {
    setHeartRate(String(snapshot.heartRateBpm));
    setSteps(String(snapshot.dailySteps));
    setSleep(snapshot.sleepHours);
    setHydration(String(snapshot.hydrationMl));
  }, [snapshot.heartRateBpm, snapshot.dailySteps, snapshot.sleepHours, snapshot.hydrationMl, activeModal]);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const base64 = result.split(',')[1] ?? '';
      setReportImage({ base64, mime: file.type || 'image/jpeg', name: file.name });
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);
    setReportLoading(true);
    try {
      const res = await fetch('/api/ai/analyze-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          reportText,
          imageBase64: reportImage?.base64,
          imageMimeType: reportImage?.mime,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReportError(data.error ?? 'Failed to analyze medical report.');
        return;
      }
      setReportResult(data.analysis);
      setReportText('');
      setReportImage(null);
      await onRefresh();
    } catch {
      setReportError('Unable to reach report analyzer.');
    } finally {
      setReportLoading(false);
    }
  };

  const handleSendConsult = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = consultInput.trim();
    if (!clean) return;
    setConsultError(null);
    setConsultLoading(true);
    try {
      const res = await fetch('/api/ai/consult', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ message: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConsultError(data.error ?? 'Consult request failed.');
        return;
      }
      setConsultInput('');
      await onRefresh();
    } catch {
      setConsultError('Network error sending message.');
    } finally {
      setConsultLoading(false);
    }
  };

  const handleSaveVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    setVitalsSaving(true);
    setVitalsSavedMsg(null);
    try {
      const res = await fetch('/api/dashboard/vitals', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          heartRateBpm: Number(heartRate),
          dailySteps: Number(steps),
          sleepHours: sleep,
          hydrationMl: Number(hydration),
          activityCategory: 'check-in',
          activityTitle: 'Vitals updated',
          activitySubtitle: `${heartRate} bpm · ${Number(steps).toLocaleString()} steps · ${sleep} hrs`,
          activityMetric: `${hydration} ml`,
        }),
      });
      if (res.ok) {
        await onRefresh();
        setVitalsSavedMsg('Daily vitals saved to your health record.');
      }
    } finally {
      setVitalsSaving(false);
    }
  };

  const handleUpgradePlan = async () => {
    setUpgrading(true);
    try {
      const res = await fetch('/api/user/preferences', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ planTier: planTier === 'pro' ? 'free' : 'pro' }),
      });
      if (res.ok) {
        await onRefresh();
        onClose();
      }
    } finally {
      setUpgrading(false);
    }
  };

  return (
    <>
      {/* Scan Medical Report Modal */}
      <GlassDialog
        open={activeModal === 'reports'}
        onClose={onClose}
        title="Scan Medical Report"
        subtitle="Upload a lab snapshot or paste values for plain-language guidance"
      >
        <form onSubmit={handleAnalyzeReport} className="space-y-4">
          <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#CFC6EE] bg-white/70 p-4 text-center cursor-pointer hover:bg-white transition-colors">
            <Upload className="w-5 h-5 text-[#7C6CF6]" />
            <span className="text-xs font-medium text-[#14131B]">
              {reportImage ? `Attached: ${reportImage.name}` : 'Upload lab report image (optional)'}
            </span>
            <input type="file" accept="image/*" onChange={handleImagePick} className="sr-only" />
          </label>

          <div>
            <label htmlFor="report-notes" className="block text-xs font-medium text-[#4D495C] mb-1.5">
              Lab Values or Clinical Notes
            </label>
            <textarea
              id="report-notes"
              rows={3}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder="e.g. Vitamin D: 34 ng/mL, HbA1c: 5.3%, Resting BP: 116/76 mmHg..."
              className="w-full rounded-2xl border border-[#E5DFF3] bg-white/85 p-3.5 text-sm text-[#14131B] placeholder:text-[#9692A6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8775FA]"
            />
          </div>

          {reportError && (
            <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] rounded-xl p-3">{reportError}</p>
          )}

          <Button type="submit" variant="lavender" disabled={reportLoading} className="w-full">
            <FileText className="w-4 h-4" />
            <span>{reportLoading ? 'Analyzing Report...' : 'Analyze with Aira'}</span>
          </Button>
        </form>

        {reportResult && (
          <div className="mt-5 rounded-2xl bg-white/85 border border-[#EAE5F5] p-4 space-y-2.5">
            <p className="text-sm font-semibold text-[#14131B]">{reportResult.title}</p>
            <p className="text-xs text-[#4E4B5C]">{reportResult.summary}</p>
            <ul className="space-y-1 text-xs text-[#545063]">
              {reportResult.keyFindings.map((item) => (
                <li key={item}>· {item}</li>
              ))}
            </ul>
            <p className="text-[11px] text-[#7C6CF6]">{reportResult.normalRangeNotes}</p>
          </div>
        )}

        {reports.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[#EAE5F5] space-y-2">
            <p className="text-xs font-semibold text-[#14131B]">Previous Reports</p>
            {reports.map((rep) => (
              <div key={rep.id} className="rounded-xl bg-white/70 p-3">
                <p className="text-xs font-medium text-[#14131B]">{rep.title}</p>
                <p className="text-[11px] text-[#6B677C] truncate mt-0.5">{rep.rawNotes}</p>
              </div>
            ))}
          </div>
        )}
      </GlassDialog>

      {/* Recent Health Consult Chat Modal */}
      <GlassDialog
        open={activeModal === 'consult'}
        onClose={onClose}
        title="Health Consult"
        subtitle={`Private wellness Q&A with ${assistantName}`}
      >
        <div className="space-y-3 max-h-72 overflow-y-auto pr-1 mb-4">
          {consultMessages.length === 0 ? (
            <div className="rounded-2xl bg-white/75 p-4 text-xs text-[#5E5A6E]">
              Ask {assistantName} about sleep recovery, hydration pacing, lab results, or daily nutrition.
            </div>
          ) : (
            consultMessages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-2xl p-3.5 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#14131B] text-white ml-8'
                    : 'bg-white/90 text-[#14131B] mr-6 border border-[#EAE5F5]'
                }`}
              >
                {msg.content}
              </div>
            ))
          )}
        </div>

        {consultError && (
          <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] rounded-xl p-2.5 mb-3">
            {consultError}
          </p>
        )}

        <form onSubmit={handleSendConsult} className="flex items-center gap-2">
          <label htmlFor="consult-message-input" className="sr-only">
            Ask a health question
          </label>
          <Input
            id="consult-message-input"
            type="text"
            placeholder="Ask about sleep, hydration, or energy..."
            value={consultInput}
            onChange={(e) => setConsultInput(e.target.value)}
          />
          <Button type="submit" variant="lavender" disabled={consultLoading} className="px-4">
            <Send className="w-4 h-4" />
            <span>{consultLoading ? '...' : 'Send'}</span>
          </Button>
        </form>
      </GlassDialog>

      {/* Health Tools & Vitals Editor Modal */}
      <GlassDialog
        open={activeModal === 'tools'}
        onClose={onClose}
        title="Health Tools & Vitals"
        subtitle="Log today's measurements and calculate body metrics"
      >
        <form onSubmit={handleSaveVitals} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="vital-hr" className="block text-xs font-medium text-[#4D495C] mb-1">
                Heart Rate (bpm)
              </label>
              <Input
                id="vital-hr"
                type="number"
                min={35}
                max={220}
                value={heartRate}
                onChange={(e) => setHeartRate(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="vital-steps" className="block text-xs font-medium text-[#4D495C] mb-1">
                Daily Steps
              </label>
              <Input
                id="vital-steps"
                type="number"
                min={0}
                max={100000}
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="vital-sleep" className="block text-xs font-medium text-[#4D495C] mb-1">
                Sleep (hours)
              </label>
              <Input
                id="vital-sleep"
                type="text"
                value={sleep}
                onChange={(e) => setSleep(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="vital-hydration" className="block text-xs font-medium text-[#4D495C] mb-1">
                Hydration (ml)
              </label>
              <Input
                id="vital-hydration"
                type="number"
                min={0}
                max={8000}
                value={hydration}
                onChange={(e) => setHydration(e.target.value)}
              />
            </div>
          </div>

          {vitalsSavedMsg && (
            <p className="text-xs text-[#15803D] bg-[#F0FDF4] rounded-xl px-3 py-2">
              {vitalsSavedMsg}
            </p>
          )}

          <Button type="submit" disabled={vitalsSaving} className="w-full">
            <Heart className="w-4 h-4" />
            <span>{vitalsSaving ? 'Saving...' : 'Save Daily Vitals'}</span>
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#EAE5F5] space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#14131B]">BMI Calculator</p>
            {bmiResult && (
              <span className="text-xs font-medium text-[#7C6CF6] tabular-nums">
                {bmiResult.bmi} · {bmiResult.category}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bmi-weight" className="block text-[11px] text-[#6B677C] mb-1">
                Weight (kg)
              </label>
              <Input
                id="bmi-weight"
                type="number"
                value={weightKg}
                onChange={(e) => {
                  setWeightKg(e.target.value);
                  const w = Number(e.target.value);
                  const h = Number(heightCm);
                  if (w > 0 && h > 0) setBmiResult(computeBmi(w, h));
                }}
              />
            </div>
            <div>
              <label htmlFor="bmi-height" className="block text-[11px] text-[#6B677C] mb-1">
                Height (cm)
              </label>
              <Input
                id="bmi-height"
                type="number"
                value={heightCm}
                onChange={(e) => {
                  setHeightCm(e.target.value);
                  const w = Number(weightKg);
                  const h = Number(e.target.value);
                  if (w > 0 && h > 0) setBmiResult(computeBmi(w, h));
                }}
              />
            </div>
          </div>
        </div>
      </GlassDialog>

      {/* Upgrade Health Plan Modal */}
      <GlassDialog
        open={activeModal === 'upgrade'}
        onClose={onClose}
        title="Health Assistant Plan"
        subtitle="7 integrated features for proactive wellness"
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-[#8977FA] to-[#C8A2FB] p-5 text-white">
            <p className="text-xs font-medium opacity-90">
              Current Plan: {planTier === 'pro' ? 'Aira Pro Active' : 'Essential Free'}
            </p>
            <p className="text-xl font-semibold mt-1">
              {planTier === 'pro' ? 'All 7 Pro Features Unlocked' : 'Upgrade to Aira Pro'}
            </p>
          </div>
          <ul className="space-y-2.5 text-sm text-[#3F3B4D]">
            {[
              '24/7 AI Voice Symptom Check & Triage',
              'Lab & Medical Report Image Scanner',
              'Personal Weekly Wellness Trend Reports',
              'Unlimited Specialist Health Consults',
            ].map((feat) => (
              <li key={feat} className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#EFEAFE] flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 text-[#7C6CF6]" />
                </span>
                <span>{feat}</span>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="lavender"
            disabled={upgrading}
            onClick={handleUpgradePlan}
            className="w-full"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {upgrading
                ? 'Updating Plan...'
                : planTier === 'pro'
                  ? 'Switch to Essential Plan'
                  : 'Activate Health Assistant Pro'}
            </span>
          </Button>
        </div>
      </GlassDialog>

      {/* Notifications Modal */}
      <GlassDialog
        open={activeModal === 'notifications'}
        onClose={onClose}
        title="Health Reminders"
        subtitle="Personalized daily care alerts"
      >
        <div className="space-y-3">
          <div className="rounded-2xl bg-white/80 border border-[#EAE5F5] p-3.5 flex items-start gap-3">
            <Droplets className="w-4 h-4 text-[#7C6CF6] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-[#14131B]">Afternoon Hydration Check</p>
              <p className="text-xs text-[#6B677C] mt-0.5">
                {snapshot.hydrationMl} ml logged today · 350 ml remaining to hit your 2,000 ml goal.
              </p>
            </div>
          </div>
          <div className="rounded-2xl bg-white/80 border border-[#EAE5F5] p-3.5 flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-[#7C6CF6] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-[#14131B]">Evening Medication</p>
              <p className="text-xs text-[#6B677C] mt-0.5">
                {snapshot.eveningMedTaken
                  ? 'Vitamin D3 marked as taken for tonight.'
                  : `${snapshot.eveningMedName} is scheduled for tonight.`}
              </p>
            </div>
          </div>
        </div>
      </GlassDialog>

      {/* See All Quick Health Access Modal */}
      <GlassDialog
        open={activeModal === 'all_access'}
        onClose={onClose}
        title="All Health Services"
        subtitle="Launch any AI health module"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenVoice();
            }}
            className="text-left rounded-2xl bg-white/85 hover:bg-white border border-[#EAE5F5] p-4 cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#14131B]">Symptom Voice Assistant</p>
            <p className="text-xs text-[#6B677C] mt-1">Describe symptoms with voice or chat</p>
          </button>
          <button
            type="button"
            onClick={() => onSwitchModal('reports')}
            className="text-left rounded-2xl bg-white/85 hover:bg-white border border-[#EAE5F5] p-4 cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#14131B]">Scan Medical Report</p>
            <p className="text-xs text-[#6B677C] mt-1">Plain-language lab interpretations</p>
          </button>
          <button
            type="button"
            onClick={() => onSwitchModal('consult')}
            className="text-left rounded-2xl bg-white/85 hover:bg-white border border-[#EAE5F5] p-4 cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#14131B]">Health Consult</p>
            <p className="text-xs text-[#6B677C] mt-1">Multi-turn Q&A with {assistantName}</p>
          </button>
          <button
            type="button"
            onClick={() => onSwitchModal('tools')}
            className="text-left rounded-2xl bg-white/85 hover:bg-white border border-[#EAE5F5] p-4 cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#14131B]">Vitals & BMI Tools</p>
            <p className="text-xs text-[#6B677C] mt-1">Log heart rate, steps, sleep, hydration</p>
          </button>
        </div>
      </GlassDialog>
    </>
  );
}
