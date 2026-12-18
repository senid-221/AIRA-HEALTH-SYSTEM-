import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock, CalendarPlus, ChevronDown, Droplets, FileScan, Footprints, Heart, LogOut, MessageCircle, Moon, SlidersHorizontal, Sparkles, Stethoscope } from '@/src/components/ui/icons';
import { AiraLogo } from '@/src/components/AiraLogo';
import { AssistantAvatar } from '@/src/components/AssistantAvatar';
import { SpotlightGlassCard } from '@/src/components/ui/aceternity';
import { Button } from '@/src/components/ui/button';
import { QuickAccessModals, type ActiveModalType } from '@/src/components/QuickAccessModals';
import { getAssistantById } from '@/src/data/assistants';
import type { AppointmentRecord, DashboardPayload, SymptomCheckRecord } from '@/src/types/health';

interface DashboardScreenProps {
  data: DashboardPayload;
  authToken: string;
  assistantId: string;
  onRefresh: () => Promise<void>;
  onOpenSymptomCheck: () => void;
  onOpenBooking: () => void;
  onOpenAssistantPicker: () => void;
  onSignOut: () => void;
}

const SEVERITY_STYLES: Record<string, string> = {
  mild: 'bg-[#EEF7EF] text-[#15803D]',
  moderate: 'bg-[#FEF6E7] text-[#B45309]',
  urgent: 'bg-[#FEF2F2] text-[#B91C1C]',
};

function formatAppointment(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DashboardScreen({
  data,
  authToken,
  assistantId,
  onRefresh,
  onOpenSymptomCheck,
  onOpenBooking,
  onOpenAssistantPicker,
  onSignOut,
}: DashboardScreenProps) {
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const { user, snapshot, symptomChecks, medicalReports, consultMessages, appointments } = data;
  const assistant = getAssistantById(assistantId);

  const upcomingAppointments = useMemo<AppointmentRecord[]>(
    () =>
      [...appointments]
        .filter((a) => new Date(a.scheduledFor).getTime() >= Date.now() - 60_000)
        .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime())
        .slice(0, 3),
    [appointments],
  );

  const firstName = user.fullName.split(/\s+/).filter(Boolean)[0] ?? user.fullName;

  const circumference = 2 * Math.PI * 26;
  const scoreOffset = circumference * (1 - snapshot.wellnessScore / 100);

  const vitals = [
    { label: 'Heart', value: `${snapshot.heartRateBpm}`, unit: 'bpm', icon: Heart, color: '#E11D48' },
    { label: 'Steps', value: `${(snapshot.dailySteps / 1000).toFixed(1)}k`, unit: '', icon: Footprints, color: '#2563EB' },
    { label: 'Sleep', value: snapshot.sleepHours, unit: 'hrs', icon: Moon, color: '#6D28D9' },
    { label: 'Water', value: `${snapshot.hydrationMl}`, unit: 'ml', icon: Droplets, color: '#0EA5E9' },
  ];

  return (
    <div className="min-h-screen aira-canvas pb-10">
      <div className="w-full max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 space-y-4">
        {/* Header */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <AiraLogo size={40} />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#736E84]">Welcome back</p>
              <h1 className="text-[17px] sm:text-lg font-semibold text-[#14131B] truncate">
                {firstName}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAssistantPicker}
              title="Change assistant"
              className="h-11 pl-1.5 pr-3 rounded-full aira-glass flex items-center gap-2 text-[#14131B] hover:bg-white transition-colors cursor-pointer max-w-[190px]"
            >
              <AssistantAvatar assistant={assistant} size={30} />
              <span className="text-xs font-medium truncate hidden sm:block">{assistant.name}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#8C879E] shrink-0" />
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              className="h-11 w-11 rounded-full aira-glass flex items-center justify-center text-[#656178] hover:text-[#14131B] hover:bg-white transition-colors cursor-pointer"
            >
              <LogOut className="w-[17px] h-[17px]" />
            </button>
          </div>
        </header>

        {/* Primary AI triage hero */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-[24px] p-5 sm:p-6 text-white bg-gradient-to-br from-[#8977FA] via-[#A48CF8] to-[#DEA8EA] shadow-[0_14px_36px_rgba(124,108,246,0.28)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1.5 max-w-[520px]">
              <p className="text-[11px] font-medium text-white/85">AI symptom check</p>
              <h2 className="text-xl font-semibold leading-snug">Not feeling well today?</h2>
              <p className="text-[13px] text-white/90 leading-relaxed">
                Describe your symptoms in your own words. {assistant.name} tells you how urgent they
                are and whether you should visit a hospital or see a doctor.
              </p>
            </div>
            <Button
              type="button"
              onClick={onOpenSymptomCheck}
              className="h-12 rounded-2xl bg-white text-[#14131B] hover:bg-white/90 font-semibold gap-2 shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              Check my symptoms
            </Button>
          </div>
        </motion.section>

        {/* Wellness score + vitals */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <SpotlightGlassCard className="lg:col-span-5 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-[15px] font-semibold text-[#14131B]">Daily Wellness Score</h2>
                <p className="text-xs text-[#6B677C] mt-1">
                  Calculated from your latest heart rate, sleep, steps and hydration.
                </p>
              </div>
              <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                  <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(124,108,246,0.16)" strokeWidth="6" />
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke="#7C6CF6"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={scoreOffset}
                  />
                </svg>
                <span className="absolute text-base font-bold text-[#14131B] tabular-nums">
                  {snapshot.wellnessScore}
                </span>
              </div>
            </div>
          </SpotlightGlassCard>

          <SpotlightGlassCard className="lg:col-span-7 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-semibold text-[#14131B]">Today&apos;s Vitals</h2>
              <button
                type="button"
                onClick={() => setActiveModal('tools')}
                className="text-xs font-medium text-[#7C6CF6] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Update</span>
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              {vitals.map((v) => {
                const Icon = v.icon;
                return (
                  <div key={v.label} className="rounded-2xl bg-white/70 border border-[#EFEAF8] p-2.5">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <Icon className="w-3.5 h-3.5" style={{ color: v.color }} />
                      <span className="text-[11px] font-medium text-[#6C687D]">{v.label}</span>
                    </div>
                    <p className="text-base font-bold text-[#14131B] tabular-nums leading-none">
                      {v.value}
                      {v.unit && <span className="text-[10px] font-medium text-[#6C687D] ml-1">{v.unit}</span>}
                    </p>
                  </div>
                );
              })}
            </div>
          </SpotlightGlassCard>
        </div>

        {/* Appointments */}
        <SpotlightGlassCard className="p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-semibold text-[#14131B]">Upcoming Appointments</h2>
            <Button
              type="button"
              size="sm"
              variant="lavender"
              onClick={onOpenBooking}
              className="rounded-xl gap-1.5"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              Book
            </Button>
          </div>

          {upcomingAppointments.length === 0 ? (
            <p className="text-xs text-[#6B677C]">
              You have no upcoming appointments. Book one when AIRA suggests seeing a doctor.
            </p>
          ) : (
            <ul className="divide-y divide-[#EFEAF8]">
              {upcomingAppointments.map((appt) => (
                <li key={appt.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-[#EFEAFE] flex items-center justify-center text-[#7C6CF6] shrink-0">
                    <CalendarClock className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#14131B] truncate">
                      {appt.doctorName} · {appt.doctorSpecialty}
                    </p>
                    <p className="text-[11px] text-[#6E6A7D] truncate">
                      {formatAppointment(appt.scheduledFor)} · {appt.doctorFacility}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SpotlightGlassCard>

        {/* Recent symptom checks + tools */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <SpotlightGlassCard className="lg:col-span-7 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-semibold text-[#14131B]">Recent Symptom Checks</h2>
              <button
                type="button"
                onClick={onOpenSymptomCheck}
                className="text-xs font-medium text-[#7C6CF6] hover:underline cursor-pointer"
              >
                New check
              </button>
            </div>
            {symptomChecks.length === 0 ? (
              <p className="text-xs text-[#6B677C]">
                No symptom checks yet. Run your first check to see your triage history here.
              </p>
            ) : (
              <ul className="space-y-2">
                {symptomChecks.slice(0, 4).map((check: SymptomCheckRecord) => (
                  <li
                    key={check.id}
                    className="rounded-2xl bg-white/70 border border-[#EFEAF8] p-3 flex items-start justify-between gap-3"
                  >
                    <p className="text-xs text-[#3F3B4D] line-clamp-2 min-w-0">{check.symptomsText}</p>
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full shrink-0 ${
                        SEVERITY_STYLES[check.severity] ?? 'bg-[#F1EEF9] text-[#5E5A6E]'
                      }`}
                    >
                      {check.severity}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SpotlightGlassCard>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4 content-start">
            <UtilityTile
              icon={FileScan}
              title="Scan report"
              subtitle="Explain a lab result"
              onClick={() => setActiveModal('reports')}
            />
            <UtilityTile
              icon={MessageCircle}
              title="Ask assistant"
              subtitle={assistant.name}
              onClick={() => setActiveModal('consult')}
            />
            <UtilityTile
              icon={Stethoscope}
              title="Book a doctor"
              subtitle="Available specialists"
              onClick={onOpenBooking}
            />
            <UtilityTile
              icon={Sparkles}
              title="Symptom check"
              subtitle="Voice or text"
              onClick={onOpenSymptomCheck}
            />
          </div>
        </div>
      </div>

      <QuickAccessModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        authToken={authToken}
        assistantName={assistant.name}
        snapshot={snapshot}
        reports={medicalReports}
        consultMessages={consultMessages}
        onRefresh={onRefresh}
      />
    </div>
  );
}

function UtilityTile({
  icon: Icon,
  title,
  subtitle,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left aira-glass rounded-[22px] p-4 min-h-[112px] flex flex-col justify-between hover:bg-white/90 transition-colors cursor-pointer"
    >
      <span className="w-9 h-9 rounded-full bg-white shadow-xs flex items-center justify-center text-[#5A4EE6]">
        <Icon className="w-4 h-4" />
      </span>
      <span className="pt-3">
        <span className="block text-[14px] font-semibold text-[#14131B]">{title}</span>
        <span className="block text-xs text-[#68647A] mt-0.5 leading-snug">{subtitle}</span>
      </span>
    </button>
  );
}
