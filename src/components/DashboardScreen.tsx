import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Camera,
  Check,
  FileScan,
  Footprints,
  Heart,
  LogOut,
  Megaphone,
  Mic,
  Moon,
  Pill,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { getAssistantById, MASCOT_IMAGE_URL } from '@/src/data/assistants';
import { SpotlightGlassCard } from '@/src/components/ui/aceternity';
import { QuickAccessModals, type ActiveModalType } from '@/src/components/QuickAccessModals';
import { parseWeeklySteps } from '@/src/utils/healthLogic';
import type { DashboardPayload } from '@/src/types/health';

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface DashboardScreenProps {
  data: DashboardPayload;
  authToken: string;
  onRefresh: () => Promise<void>;
  onOpenVoice: () => void;
  onSignOut: () => void;
}

export function DashboardScreen({
  data,
  authToken,
  onRefresh,
  onOpenVoice,
  onSignOut,
}: DashboardScreenProps) {
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(6);
  const [updatingAction, setUpdatingAction] = useState(false);

  const { user, snapshot, activities, medicalReports, consultMessages } = data;
  const assistant = getAssistantById(user.selectedAssistant);
  const weeklySteps = parseWeeklySteps(snapshot.weeklySteps);
  const maxSteps = Math.max(...weeklySteps, 10000);

  const scoreCircumference = 2 * Math.PI * 26;
  const scoreOffset = scoreCircumference * (1 - snapshot.wellnessScore / 100);

  const handleToggleMedication = async () => {
    if (updatingAction) return;
    setUpdatingAction(true);
    try {
      const nextTaken = !snapshot.eveningMedTaken;
      await fetch('/api/dashboard/vitals', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          eveningMedTaken: nextTaken,
          activityCategory: 'medication',
          activityTitle: nextTaken ? 'Evening medication taken' : 'Medication reminder reset',
          activitySubtitle: snapshot.eveningMedName,
          activityMetric: nextTaken ? 'Done' : 'Pending',
        }),
      });
      await onRefresh();
    } finally {
      setUpdatingAction(false);
    }
  };

  const handleAdvanceFocus = async () => {
    if (updatingAction) return;
    setUpdatingAction(true);
    try {
      const nextProgress = snapshot.focusProgress >= 100 ? 65 : Math.min(100, snapshot.focusProgress + 35);
      const nextStreak =
        snapshot.focusProgress < 100 && nextProgress === 100
          ? snapshot.streakDays + 1
          : snapshot.streakDays;
      await fetch('/api/dashboard/vitals', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          focusProgress: nextProgress,
          streakDays: nextStreak,
          activityCategory: 'check-in',
          activityTitle: nextProgress === 100 ? 'Daily focus completed' : 'Mindful walk updated',
          activitySubtitle: snapshot.focusTitle,
          activityMetric: `${nextProgress}%`,
        }),
      });
      await onRefresh();
    } finally {
      setUpdatingAction(false);
    }
  };

  const hasCustomAvatar = Boolean(
    user.avatarUrl && !user.avatarUrl.includes('user_profile_avatar_1797576248522'),
  );

  const initials = user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'U';

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 1_800_000) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result ?? '');
      if (!dataUrl.startsWith('data:image/')) return;
      const res = await fetch('/api/user/preferences', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ avatarUrl: dataUrl }),
      });
      if (res.ok) {
        await onRefresh();
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen aira-canvas pb-28 lg:pb-12">
      <div className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7">
        {/* Top Bar matching reference video ("Stay Healthy" / User Name + Bell) */}
        <header className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <label
              htmlFor="dashboard-avatar-upload"
              title="Upload or update your profile photo"
              className="relative w-11 h-11 rounded-full bg-gradient-to-br from-[#8977FA] to-[#C8A2FB] text-white font-semibold text-sm flex items-center justify-center ring-2 ring-white shadow-sm shrink-0 overflow-hidden cursor-pointer group"
            >
              {hasCustomAvatar ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{initials}</span>
              )}
              <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Camera className="w-3.5 h-3.5 text-white" />
              </span>
              <input
                id="dashboard-avatar-upload"
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="sr-only"
              />
            </label>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#736E84]">Stay Healthy</p>
              <h1 className="text-[17px] sm:text-lg font-semibold text-[#14131B] truncate">
                {user.fullName}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenVoice}
              className="hidden lg:inline-flex items-center gap-2 h-10 px-4 rounded-full bg-gradient-to-r from-[#8775FA] to-[#7C6CF6] text-white text-xs font-semibold shadow-[0_8px_22px_rgba(124,108,246,0.3)] hover:brightness-105 transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Health Check</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('notifications')}
              aria-label="Open health notifications"
              className="h-11 w-11 rounded-full aira-glass flex items-center justify-center text-[#14131B] hover:bg-white transition-colors cursor-pointer"
            >
              <Bell className="w-[18px] h-[18px]" />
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

        {/* Quick 4-Icon Action Row matching 00:06 in reference video */}
        <section
          aria-label="Quick health actions"
          className="grid grid-cols-4 gap-3 mb-5 max-w-[460px] lg:max-w-none lg:grid-cols-4"
        >
          {[
            { label: 'Voice', icon: Mic, onClick: onOpenVoice },
            { label: 'Scan', icon: ScanLine, onClick: () => setActiveModal('reports') },
            { label: 'Meds', icon: Pill, onClick: handleToggleMedication },
            { label: 'Aira', icon: Sparkles, onClick: () => setActiveModal('consult') },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="flex flex-col items-center justify-center gap-1.5 py-2.5 rounded-2xl aira-glass-subtle hover:bg-white/85 transition-colors cursor-pointer min-h-[68px]"
              >
                <span className="w-9 h-9 rounded-full bg-white/90 shadow-xs flex items-center justify-center text-[#5A4EE6]">
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-medium text-[#464254]">{item.label}</span>
              </button>
            );
          })}
        </section>

        {/* Responsive 12-Col Bento Grid: Mobile stacks naturally in exact video order; Desktop balances 2 columns */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
          {/* LEFT COLUMN (7 cols on Desktop) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Daily Wellness Score Card */}
            <SpotlightGlassCard className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#14131B]">
                    Daily Wellness Score
                  </h2>
                  <p className="text-xs text-[#6B677C] mt-1">
                    Your vitals & sleep are in balance · {assistant.name}
                  </p>
                </div>

                <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                  <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="rgba(124,108,246,0.16)"
                      strokeWidth="6"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="#7C6CF6"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={scoreCircumference}
                      strokeDashoffset={scoreOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <span
                    data-testid="wellness-score-value"
                    className="absolute text-base font-bold text-[#14131B] tabular-nums"
                  >
                    {snapshot.wellnessScore}
                  </span>
                </div>
              </div>
            </SpotlightGlassCard>

            {/* Today's Focus Gradient Banner matching 00:06 in video */}
            <motion.button
              type="button"
              onClick={handleAdvanceFocus}
              whileTap={{ scale: 0.99 }}
              className="relative overflow-hidden aceternity-shimmer w-full text-left rounded-[22px] p-5 text-white bg-gradient-to-br from-[#8977FA] via-[#A48CF8] to-[#DEA8EA] shadow-[0_12px_32px_rgba(124,108,246,0.28)] cursor-pointer"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-white/85">Today&apos;s Focus</p>
                  <h2 className="text-lg font-semibold leading-snug">{snapshot.focusTitle}</h2>
                </div>
                <div className="rounded-2xl bg-white/22 backdrop-blur-md px-3.5 py-2 text-center shrink-0">
                  <p className="text-lg font-bold leading-none tabular-nums">
                    {snapshot.streakDays}
                  </p>
                  <p className="text-[10px] font-medium text-white/90 mt-1">Days streak</p>
                </div>
              </div>

              <div className="mt-4 space-y-1.5">
                <div className="h-2 w-full rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-300"
                    style={{ width: `${snapshot.focusProgress}%` }}
                  />
                </div>
                <p className="text-[11px] text-white/90 tabular-nums">
                  {snapshot.focusProgress}% complete · Tap to update progress
                </p>
              </div>
            </motion.button>

            {/* 3-Column Vitals Strip (Heart, Steps, Sleep) */}
            <section aria-label="Daily vitals" className="grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setActiveModal('tools')}
                className="text-left aira-glass rounded-[20px] p-3.5 hover:bg-white/90 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-[#6C687D]">Heart</span>
                  <Heart className="w-3.5 h-3.5 text-[#E11D48]" />
                </div>
                <p className="text-lg font-bold text-[#14131B] tabular-nums">
                  {snapshot.heartRateBpm}
                  <span className="text-[11px] font-medium text-[#6C687D] ml-1">bpm</span>
                </p>
                <p className="text-[11px] text-[#7A758B] mt-0.5">Resting</p>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('tools')}
                className="text-left aira-glass rounded-[20px] p-3.5 hover:bg-white/90 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-[#6C687D]">Steps</span>
                  <Footprints className="w-3.5 h-3.5 text-[#2563EB]" />
                </div>
                <p className="text-lg font-bold text-[#14131B] tabular-nums">
                  {(snapshot.dailySteps / 1000).toFixed(1)}k
                </p>
                <p className="text-[11px] text-[#7A758B] mt-0.5 tabular-nums">
                  {Math.round((snapshot.dailySteps / 10000) * 100)}% goal
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('tools')}
                className="text-left aira-glass rounded-[20px] p-3.5 hover:bg-white/90 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-[#6C687D]">Sleep</span>
                  <Moon className="w-3.5 h-3.5 text-[#6D28D9]" />
                </div>
                <p className="text-lg font-bold text-[#14131B] tabular-nums">
                  {snapshot.sleepHours}
                  <span className="text-[11px] font-medium text-[#6C687D] ml-1">hrs</span>
                </p>
                <p className="text-[11px] text-[#7A758B] mt-0.5">Deep 2.1h</p>
              </button>
            </section>

            {/* Weekly Activity 7-Bar Chart */}
            <SpotlightGlassCard className="p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#14131B]">Weekly Activity</h2>
                  <p className="text-xs text-[#6B677C] mt-0.5 tabular-nums">
                    {WEEK_DAYS[selectedDayIdx]} · {weeklySteps[selectedDayIdx].toLocaleString()} steps
                  </p>
                </div>
                <span className="text-xs font-medium text-[#7C6CF6] tabular-nums">
                  Avg {Math.round(weeklySteps.reduce((a, b) => a + b, 0) / 7000 * 10) / 10}k / day
                </span>
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
                {weeklySteps.map((val, idx) => {
                  const pct = Math.max(18, Math.round((val / maxSteps) * 100));
                  const isActive = idx === selectedDayIdx;
                  return (
                    <button
                      key={WEEK_DAYS[idx]}
                      type="button"
                      onClick={() => setSelectedDayIdx(idx)}
                      aria-label={`${WEEK_DAYS[idx]} ${val} steps`}
                      className="flex flex-col items-center justify-end gap-2 h-full cursor-pointer group"
                    >
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          className={`w-full max-w-[28px] rounded-xl transition-all duration-200 ${
                            isActive
                              ? 'bg-gradient-to-t from-[#7C6CF6] to-[#B09DFB] shadow-sm'
                              : 'bg-[#E6DFF8] group-hover:bg-[#D5C9F6]'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-[11px] font-medium ${
                          isActive ? 'text-[#14131B]' : 'text-[#7B768D]'
                        }`}
                      >
                        {WEEK_DAYS[idx]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </SpotlightGlassCard>

            {/* Evening Medication Toggle Row */}
            <button
              type="button"
              onClick={handleToggleMedication}
              aria-pressed={snapshot.eveningMedTaken}
              className="w-full text-left aira-glass rounded-[20px] p-4 flex items-center justify-between gap-3 hover:bg-white/90 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-full bg-[#EFEAFE] flex items-center justify-center text-[#7C6CF6] shrink-0">
                  <Pill className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#14131B]">Evening medication</p>
                  <p className="text-xs text-[#6B677C] truncate">{snapshot.eveningMedName}</p>
                </div>
              </div>
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                  snapshot.eveningMedTaken
                    ? 'bg-[#7C6CF6] text-white'
                    : 'border border-[#D5CDE8] bg-white/80 text-transparent'
                }`}
              >
                <Check className="w-4 h-4" />
              </span>
            </button>
          </div>

          {/* RIGHT COLUMN (5 cols on Desktop) */}
          <div className="lg:col-span-5 space-y-4">
            {/* Health Assistant Plan Card with 3D Robot Mascot */}
            <SpotlightGlassCard className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="text-[11px] font-medium text-[#6B677C] flex items-center gap-1.5">
                    <span className="font-semibold text-[#7C6CF6]">
                      {user.planTier === 'pro' ? 'PRO ACTIVE' : 'PRO'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>7 features included</span>
                  </div>
                  <h2 className="text-base font-semibold text-[#14131B]">
                    Health Assistant Plan
                  </h2>
                  <p className="text-xs text-[#656178] leading-relaxed">
                    Unlock your AI Health Assistant and access all health features
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveModal('upgrade')}
                    className="inline-flex items-center h-9 px-4 rounded-full border border-[#DFD8F2] bg-white/90 hover:bg-white text-xs font-semibold text-[#14131B] transition-colors cursor-pointer"
                  >
                    {user.planTier === 'pro' ? 'Manage Health Plan' : 'Upgrade Health Plan'}
                  </button>
                </div>

                <img
                  src={MASCOT_IMAGE_URL}
                  alt="Aira Health 3D assistant mascot"
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover shrink-0 mix-blend-multiply aira-portrait-mask"
                />
              </div>
            </SpotlightGlassCard>

            {/* Aira Insight Card */}
            <SpotlightGlassCard className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#14131B]">Aira Insight</h2>
                <span className="text-xs font-medium text-[#7C6CF6] tabular-nums">89%</span>
              </div>
              <p className="text-xs text-[#59556A] leading-relaxed">
                Your sleep quality improved 12% this week. A short walk after lunch can help maintain steady afternoon energy.
              </p>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#78748B]">
                  <span>Sleep quality score</span>
                  <span className="tabular-nums">89%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#EAE4F8] overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#8675FA] to-[#B794F6] w-[89%]" />
                </div>
              </div>
            </SpotlightGlassCard>

            {/* Quick Health Access 2x2 Grid matching PNG & Video */}
            <section aria-label="Quick Health Access" className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[15px] font-semibold text-[#14131B]">Quick Health Access</h2>
                <button
                  type="button"
                  onClick={() => setActiveModal('all_access')}
                  className="text-xs font-medium text-[#6B677C] hover:text-[#14131B] transition-colors cursor-pointer py-1 px-2"
                >
                  See all
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    title: 'Symptoms',
                    subtitle: 'Tell Symptoms Voice',
                    icon: Activity,
                    onClick: onOpenVoice,
                  },
                  {
                    title: 'Reports',
                    subtitle: 'Scan Medical Report',
                    icon: FileScan,
                    onClick: () => setActiveModal('reports'),
                  },
                  {
                    title: 'Consult',
                    subtitle: 'Recent Health Consult',
                    icon: Stethoscope,
                    onClick: () => setActiveModal('consult'),
                  },
                  {
                    title: 'Tools',
                    subtitle: 'View Health Tools',
                    icon: Megaphone,
                    onClick: () => setActiveModal('tools'),
                  },
                ].map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <button
                      key={tile.title}
                      type="button"
                      onClick={tile.onClick}
                      className="text-left aira-glass rounded-[22px] p-4 min-h-[124px] flex flex-col justify-between hover:bg-white/90 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-full bg-white shadow-xs flex items-center justify-center text-[#14131B] shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="text-[14px] font-semibold text-[#14131B]">
                          {tile.title}
                        </span>
                      </div>

                      <div className="flex items-end justify-between gap-2 pt-3">
                        <span className="text-xs text-[#68647A] leading-snug">
                          {tile.subtitle}
                        </span>
                        <span className="w-8 h-8 rounded-full bg-white/90 border border-[#EAE5F5] flex items-center justify-center text-[#14131B] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0">
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Recent Activity List */}
            <SpotlightGlassCard className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[#14131B]">Recent Activity</h2>
                <button
                  type="button"
                  onClick={() => setActiveModal('tools')}
                  aria-label="Update daily vitals"
                  className="text-xs font-medium text-[#7C6CF6] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>Log vitals</span>
                </button>
              </div>

              <div className="divide-y divide-[#EFEAF8]">
                {activities.slice(0, 4).map((act) => (
                  <div key={act.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#14131B] truncate">{act.title}</p>
                      <p className="text-[11px] text-[#6E6A7D] truncate">{act.subtitle}</p>
                    </div>
                    {act.metricLabel && (
                      <span className="text-[11px] font-medium text-[#5E54D6] tabular-nums shrink-0">
                        {act.metricLabel}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </SpotlightGlassCard>
          </div>
        </main>
      </div>

      {/* Mobile Floating Bottom "Health Check" CTA (under 15% sticky height cap) */}
      <div className="lg:hidden fixed bottom-4 left-0 right-0 z-40 flex justify-center px-4 pointer-events-none">
        <button
          type="button"
          onClick={onOpenVoice}
          className="pointer-events-auto h-12 px-6 rounded-full bg-gradient-to-r from-[#8775FA] via-[#9E87FA] to-[#7C6CF6] text-white text-sm font-semibold shadow-[0_12px_30px_rgba(124,108,246,0.42)] flex items-center gap-2.5 active:scale-95 transition-transform cursor-pointer"
        >
          <span className="w-6 h-6 rounded-full bg-white/25 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-white" />
          </span>
          <span>Health Check</span>
        </button>
      </div>

      <QuickAccessModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        authToken={authToken}
        assistantName={assistant.name}
        planTier={user.planTier}
        snapshot={snapshot}
        reports={medicalReports}
        consultMessages={consultMessages}
        onRefresh={onRefresh}
        onOpenVoice={onOpenVoice}
        onSwitchModal={(m) => setActiveModal(m)}
      />
    </div>
  );
}
